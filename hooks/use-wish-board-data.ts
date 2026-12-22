import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  evaluateWishBoardRedeemEligibilitySync,
  formatWishBoardRedeemConditionsSummary,
  getPointsBalance,
  getPointsEarnedThisMonth,
  hasWishBoardRedeemConditions,
  isWishBoardItemRedeemDeferred,
  listWishBoardItems,
  listWishRedeemRecords,
  loadProfileWishBoard,
  loadWishBoardCurrentNetWorth,
  loadWishBoardHabits,
  loadWishBoardProjects,
  loadWishBoardTasks,
  parseWishBoardRedeemConditions,
  WISH_REDEEM_DEFERRED_LABEL,
} from '@/hooks/wish-board/wish-board-entity-writes';
import { subscribePointsBalanceChanged } from '@/lib/points-balance-events';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { WishBoardRedeemEligibility } from '@/lib/repositories/wish-board/wish-board-redeem-conditions';
import type { WishBoardItemRow, WishRedeemRecord } from '@/lib/repositories/wish-board/wish-board.types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

export const PAGE_KEY = 'wish-board';
/** 详情页独立 pageKey，避免与列表共用 inflight 时吞掉本页 setState */
export const DETAIL_PAGE_KEY = 'wish-board-detail';

export type WishBoardEntityLookups = {
  projectsById: Map<string, ProjectRow>;
  tasksById: Map<string, TaskRow>;
  habitsById: Map<string, HabitRow>;
};

export type WishBoardBlockedMeta = {
  eligibility: WishBoardRedeemEligibility | undefined;
  condSummary: string | null;
  blockedLabel: string;
  hintLine: string;
};

export function useWishBoardData(pageKey: string = PAGE_KEY) {
  const { wrapLoad, notifyAncestorsDataChanged } = usePageApiSync(pageKey);

  const [balance, setBalance] = useState(0);
  const [monthEarned, setMonthEarned] = useState(0);
  const [items, setItems] = useState<WishBoardItemRow[]>([]);
  const [redeemRecords, setRedeemRecords] = useState<WishRedeemRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [habits, setHabits] = useState<HabitRow[]>([]);
  const [currentNetWorth, setCurrentNetWorth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const entityLookups = useMemo<WishBoardEntityLookups>(() => {
    const projectsById = new Map(projects.map(p => [p.id, p]));
    const tasksById = new Map(tasks.map(t => [t.id, t]));
    const habitsById = new Map(habits.map(h => [h.id, h]));
    return { projectsById, tasksById, habitsById };
  }, [projects, tasks, habits]);

  const eligibilityById = useMemo(() => {
    const map = new Map<string, WishBoardRedeemEligibility>();
    for (const item of items) {
      if (item.status !== 'active') continue;
      map.set(
        item.id,
        evaluateWishBoardRedeemEligibilitySync(item, balance, {
          ...entityLookups,
          currentNetWorth,
          allTasks: tasks,
        }),
      );
    }
    return map;
  }, [items, balance, currentNetWorth, entityLookups, tasks]);

  const activeItems = useMemo(() => {
    return items
      .filter(i => i.status === 'active')
      .slice()
      .sort((a, b) => {
        const aOk = eligibilityById.get(a.id)?.ok ?? false;
        const bOk = eligibilityById.get(b.id)?.ok ?? false;
        if (aOk !== bOk) return aOk ? -1 : 1;
        if (a.wish_type !== b.wish_type) return a.wish_type === 'once' ? -1 : 1;
        return 0;
      });
  }, [items, eligibilityById]);

  const readyItems = useMemo(
    () => activeItems.filter(i => eligibilityById.get(i.id)?.ok),
    [activeItems, eligibilityById],
  );
  /** 暂不可兑：按「还差多少积分」由近到远排，最接近达成的心愿排前面 */
  const waitingItems = useMemo(() => {
    const list = activeItems.filter(i => !eligibilityById.get(i.id)?.ok);
    return list.slice().sort((a, b) => {
      const gapA = Math.max(0, a.cost_points - balance);
      const gapB = Math.max(0, b.cost_points - balance);
      return gapA - gapB || a.cost_points - b.cost_points;
    });
  }, [activeItems, eligibilityById, balance]);

  const reload = useCallback(
    async (forceRefresh = false) => {
      setLoadError(null);
      try {
        await wrapLoad(async () => {
          await loadProfileWishBoard();
          const [
            nextBalance,
            nextItems,
            nextRedeems,
            nextProjects,
            nextTasks,
            nextHabits,
            nextNetWorth,
          ] = await Promise.all([
            getPointsBalance(),
            listWishBoardItems(),
            listWishRedeemRecords(),
            loadWishBoardProjects(),
            loadWishBoardTasks(),
            loadWishBoardHabits(),
            loadWishBoardCurrentNetWorth(),
          ]);
          setBalance(nextBalance);
          setItems(nextItems);
          setRedeemRecords(nextRedeems);
          setProjects(nextProjects);
          setTasks(nextTasks);
          setHabits(nextHabits);
          setCurrentNetWorth(nextNetWorth);
          setMonthEarned(await getPointsEarnedThisMonth());
        }, forceRefresh);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : '加载失败');
      } finally {
        setLoading(false);
      }
    },
    [wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(pageKey, reload);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    return subscribePointsBalanceChanged(setBalance);
  }, []);

  const blockedMeta = useCallback(
    (item: WishBoardItemRow): WishBoardBlockedMeta => {
      const eligibility = eligibilityById.get(item.id);
      const conditions = parseWishBoardRedeemConditions(item.extra_data);
      const condSummary = hasWishBoardRedeemConditions(conditions)
        ? formatWishBoardRedeemConditionsSummary(conditions, entityLookups)
        : null;
      const deferred = isWishBoardItemRedeemDeferred(item.extra_data);
      const netWorthPendingOnly =
        Boolean(eligibility && !eligibility.conditionsOk) &&
        eligibility!.pending.length > 0 &&
        eligibility!.pending.every(p => p.kind === 'net_worth');
      const blockedLabel = deferred
        ? WISH_REDEEM_DEFERRED_LABEL
        : !eligibility?.pointsOk
          ? '积分不足'
          : netWorthPendingOnly
            ? '净资产不足'
            : eligibility && !eligibility.conditionsOk
              ? '条件未满'
              : '不可兑换';
      const condPendingHint = deferred
        ? '暂不开放兑换'
        : eligibility && !eligibility.conditionsOk
          ? netWorthPendingOnly
            ? '净资产未达标'
            : `未完成 ${eligibility.pending.length} 项`
          : null;
      const hintLine = deferred
        ? '暂不开放兑换 · 编辑可改回'
        : eligibility?.message ??
          (condPendingHint ? `${blockedLabel} · ${condPendingHint}` : blockedLabel);
      return { eligibility, condSummary, blockedLabel, hintLine };
    },
    [eligibilityById, entityLookups],
  );

  return {
    balance,
    monthEarned,
    setBalance,
    items,
    redeemRecords,
    projects,
    tasks,
    habits,
    currentNetWorth,
    loading,
    loadError,
    eligibilityById,
    readyItems,
    waitingItems,
    activeItems,
    entityLookups,
    reload,
    refreshControl,
    blockedMeta,
    notifyAncestorsDataChanged,
  };
}
