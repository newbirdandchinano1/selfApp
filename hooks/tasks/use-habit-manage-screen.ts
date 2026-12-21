/**
 * useHabitManageScreen（2.G.8）：无 JSX。
 */
/**
 * 打卡管理 — 对齐设计稿 shot 22
 * 筛选切换 · 迷你热力 · 行内详情/编辑/删除 · 戒除重新开始 · 本周概览
 * 1.G.5：UI 下沉 habit-manage-*；读写经 habit-manage-entity-writes
 */
import type { HabitManageItem } from '@/components/tasks/habit-manage-row';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  cancelHabitReminder,
  computeConsecutiveGoalMetDays,
  computeTaskPeriodGoalProgress,
  deleteHabitEntity,
  formatHabitReminderClock,
  isBreakHabitSucceeded,
  isBuildHabitSucceeded,
  isHabitDayGoalMet,
  isHabitShelved,
  loadHabitCheckInPage,
  loadHabitContextsList,
  loadHabits,
  parseBreakHabitCycle,
  parseBuildHabitCycle,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
  parseHabitKind,
  parseHabitReminder,
  parseHabitSubHabitsMeta,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
  restartBreakHabitEntity,
  setHabitShelvedEntity,
  syncHabitSuccessFlags,
  type HabitRow,
} from '@/hooks/tasks/habit-manage-entity-writes';
import { buildMiniHeat, countWeekDone } from '@/hooks/tasks/habit-manage-helpers';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { addDaysToYmd } from '@/lib/date';
import { sortHabitGridSections } from '@/lib/tasks/habit-grid-sort';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ContextTab = {
  id: string;
  name: string;
  count: number;
};
const PAGE_API_KEY = 'habit-manage';

export type HabitManageScreenModel = Record<string, any>;

export function useHabitManageScreen(): HabitManageScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  tf,
  fonts,
  isDark
} = useTaskFoldTheme();
const {
  animate: foldAnimate
} = useFoldMotionGate();
const {
  wrapLoad,
  notifyAncestorsDataChanged
} = usePageApiSync(PAGE_API_KEY);
const {
  logicalTodayYmd
} = usePageDayBoundary('tasks');
const [items, setItems] = React.useState<HabitManageItem[]>([]);
const [contextTabs, setContextTabs] = React.useState<ContextTab[]>([]);
const [selectedContext, setSelectedContext] = React.useState<string | null>(null);
const [loading, setLoading] = React.useState(true);
const [restartingId, setRestartingId] = React.useState<string | null>(null);
const [weekOverview, setWeekOverview] = React.useState({
  checkIns: 0,
  streaks: 0,
  pendingToday: 0,
  rangeLabel: ''
});
const reload = React.useCallback(async (forceRefresh = false) => {
  await wrapLoad(async () => {
    try {
      await syncHabitSuccessFlags();
      const [rows, pageData] = await Promise.all([loadHabits(), loadHabitCheckInPage()]);
      const today = logicalTodayYmd;
      const weekStart = addDaysToYmd(today, -6);
      const nextItems: HabitManageItem[] = [];
      let weekCheckIns = 0;
      let streakOk = 0;
      let pendingToday = 0;
      for (const r of rows as HabitRow[]) {
        const kind = parseHabitKind(r.extra_data);
        const shelved = isHabitShelved(r.extra_data);
        const dailyGoal = parseHabitDailyGoal(r.extra_data, kind);
        const checkIns = pageData.checkInsMaps.get(r.id) ?? {};
        const st = pageData.checkStats.get(r.id);
        const todayCount = st?.todayCount ?? checkIns[today] ?? 0;
        const hasToday = Object.prototype.hasOwnProperty.call(checkIns, today);
        const todayDone = isHabitDayGoalMet({
          kind,
          todayCount,
          dailyGoal,
          hasDayRecord: kind === 'break' ? hasToday : undefined,
          ymd: today,
          logicalTodayYmd: today
        });
        const cycle = parseBreakHabitCycle(r.extra_data);
        const buildCycle = parseBuildHabitCycle(r.extra_data);
        const breakSucceeded = kind === 'break' && isBreakHabitSucceeded(r.extra_data);
        const buildSucceeded = kind === 'build' && isBuildHabitSucceeded(r.extra_data);
        const rem = parseHabitReminder(r.extra_data);
        const subMeta = parseHabitSubHabitsMeta(r.extra_data);
        const taskGoal = kind === 'task' ? parseTaskHabitExpectedGoal(r.extra_data) : null;
        const taskPeriod = kind === 'task' ? parseTaskRepeatPeriod(r.extra_data) : '每月';
        let taskProgress: {
          current: number;
          target: number;
        } | null = null;
        if (kind === 'task' && taskGoal) {
          const current = computeTaskPeriodGoalProgress({
            expectedGoal: taskGoal,
            checkIns,
            dailyGoal,
            logicalYmd: today,
            period: taskPeriod
          });
          taskProgress = {
            current,
            target: taskGoal.value
          };
        }
        const streak = computeConsecutiveGoalMetDays({
          checkIns,
          endYmd: today,
          kind,
          dailyGoal,
          logicalTodayYmd: today
        });
        const weekDone = countWeekDone(checkIns, today, kind, dailyGoal);
        for (let i = 0; i < 7; i += 1) {
          const ymd = addDaysToYmd(today, -i);
          const c = checkIns[ymd] ?? 0;
          if (kind === 'break') {
            if (Object.prototype.hasOwnProperty.call(checkIns, ymd) && c === 0) weekCheckIns += 1;else if (c > 0) {
              /* broken day — skip */
            } else if (Object.prototype.hasOwnProperty.call(checkIns, ymd)) weekCheckIns += 1;
          } else if (c > 0) {
            weekCheckIns += c;
          }
        }
        if (!shelved && streak >= 3) streakOk += 1;
        if (!shelved && !todayDone && !breakSucceeded && !buildSucceeded) {
          if (kind === 'task' && taskProgress && taskProgress.current >= taskProgress.target) {
            /* period done */
          } else {
            pendingToday += 1;
          }
        }
        let statusLine = todayDone ? '今日已打卡' : '今天未打卡';
        if (shelved) {
          statusLine = '已搁置 · 不在主页显示';
        } else if (breakSucceeded) {
          statusLine = '连续目标已达成 · 可继续累计';
        } else if (buildSucceeded) {
          statusLine = `已达成预期目标${buildCycle.completedAt ? ` · ${buildCycle.completedAt}` : ''}`;
        } else if (kind === 'task' && taskProgress) {
          statusLine = taskProgress.current >= taskProgress.target ? '本周期已达标' : `${taskPeriod} · ${taskProgress.current} / ${taskProgress.target}`;
        } else if (kind === 'break' && !todayDone) {
          statusLine = hasToday ? todayCount > 0 ? `今日破戒 ${todayCount} 次` : '未破戒 · 已确认' : '今日待确认';
        }
        nextItems.push({
          id: r.id,
          name: r.name,
          context: r.context,
          tag: r.tag ?? null,
          icon: r.icon,
          kind,
          shelved,
          streak,
          todayCount,
          weekDone,
          weekTotal: 7,
          todayDone,
          miniHeat: buildMiniHeat(checkIns, today, kind, dailyGoal),
          reminderClock: formatHabitReminderClock(rem),
          subCount: subMeta.enabled ? subMeta.items.length : 0,
          breakSucceeded,
          breakCompletedStreak: cycle.completedStreak,
          consecutiveTargetDays: kind === 'break' ? parseHabitConsecutiveTargetDays(r.extra_data) : null,
          buildSucceeded,
          buildCompletedAt: buildCycle.completedAt,
          buildExpectedGoal: kind === 'build' ? parseBuildHabitExpectedGoal(r.extra_data) : null,
          taskExpectedGoal: taskGoal,
          taskRepeatPeriod: taskPeriod,
          taskProgress,
          statusLine
        });
      }
      const contextRows = await loadHabitContextsList();
      const orderedContexts = contextRows.map(c => c.name);
      const known = new Set(orderedContexts);
      const byCtx = new Map<string, HabitManageItem[]>();
      for (const it of nextItems) {
        const list = byCtx.get(it.context) ?? [];
        list.push(it);
        byCtx.set(it.context, list);
      }
      const legacyContexts = Array.from(byCtx.keys()).filter(ctx => !known.has(ctx)).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
      const allContexts = [...orderedContexts, ...legacyContexts];
      const contextSortOrderById = new Map<string, number>();
      const contextIdByName = new Map<string, string>();
      for (const c of contextRows) {
        contextSortOrderById.set(c.id, Number(c.sort_order ?? 1000));
        contextIdByName.set(c.name, c.id);
      }
      const rawSections = allContexts.filter(ctx => (byCtx.get(ctx) ?? []).length > 0).map(ctx => ({
        id: contextIdByName.get(ctx) ?? ctx,
        title: ctx,
        items: byCtx.get(ctx) ?? []
      }));
      const sortedSections = sortHabitGridSections(rawSections, contextSortOrderById);
      const flat: HabitManageItem[] = [];
      for (const sec of sortedSections) flat.push(...sec.items);
      const tabs: ContextTab[] = [{
        id: '__all__',
        name: '全部',
        count: flat.length
      }, ...sortedSections.map(sec => ({
        id: sec.title,
        name: sec.title,
        count: sec.items.length
      }))];
      for (const ctx of allContexts) {
        if (tabs.some(t => t.id === ctx)) continue;
        tabs.push({
          id: ctx,
          name: ctx,
          count: 0
        });
      }
      const wsLabel = `${weekStart.slice(5).replace('-', '/')} – ${today.slice(5).replace('-', '/')}`;
      setItems(flat);
      setContextTabs(tabs);
      setWeekOverview({
        checkIns: weekCheckIns,
        streaks: streakOk,
        pendingToday,
        rangeLabel: wsLabel
      });
    } catch (err) {
      console.warn('加载习惯失败', err);
      setItems([]);
      setContextTabs([{
        id: '__all__',
        name: '全部',
        count: 0
      }]);
      setWeekOverview({
        checkIns: 0,
        streaks: 0,
        pendingToday: 0,
        rangeLabel: ''
      });
    } finally {
      setLoading(false);
    }
  }, forceRefresh);
}, [logicalTodayYmd, wrapLoad]);
const {
  refreshControl
} = usePagePullRefresh(PAGE_API_KEY, reload);
useFocusEffect(React.useCallback(() => {
  void reload();
}, [reload]));
const visibleItems = React.useMemo(() => {
  if (!selectedContext) return items;
  return items.filter(it => it.context === selectedContext);
}, [items, selectedContext]);
const goDetail = (item: HabitManageItem) => {
  router.push({
    pathname: '/habit-detail',
    params: {
      habitId: item.id
    }
  });
};
const goEdit = (item: HabitManageItem) => {
  router.push({
    pathname: '/add-habit',
    params: {
      mode: 'edit',
      name: item.name,
      icon: item.icon,
      context: item.context,
      habitId: item.id
    }
  });
};
const confirmRestart = (item: HabitManageItem) => {
  Alert.alert('重新开始', `重新开始「${item.name}」？连续记录将从今天重新计算。`, [{
    text: '取消',
    style: 'cancel'
  }, {
    text: '重新开始',
    onPress: () => {
      void (async () => {
        setRestartingId(item.id);
        try {
          await restartBreakHabitEntity(item.id);
          await reload();
          toast.success('已重新开始');
        } catch (err) {
          console.warn('重启戒除习惯失败', err);
          toast.error(toUserMessage(err, '重启未保存，请稍后重试'));
        } finally {
          setRestartingId(null);
        }
      })();
    }
  }]);
};
const confirmDelete = (item: HabitManageItem) => {
  Alert.alert('删除习惯', `确认删除「${item.name}」吗？`, [{
    text: '取消',
    style: 'cancel'
  }, {
    text: '删除',
    style: 'destructive',
    onPress: () => {
      void (async () => {
        try {
          await deleteHabitEntity(item.id);
          void cancelHabitReminder(item.id);
          notifyAncestorsDataChanged();
          await reload();
          toast.success('已删除');
        } catch (err) {
          console.warn('删除习惯失败', err);
          toast.error(toUserMessage(err, '删除失败，请稍后重试'));
        }
      })();
    }
  }]);
};
const confirmToggleShelve = (item: HabitManageItem) => {
  const nextShelved = !item.shelved;
  Alert.alert(
    nextShelved ? '搁置习惯' : '恢复习惯',
    nextShelved
      ? `搁置「${item.name}」后，主页打卡列表不再显示，记录仍保留，可随时恢复。`
      : `恢复「${item.name}」后，将重新出现在主页打卡列表。`,
    [
      { text: '取消', style: 'cancel' },
      {
        text: nextShelved ? '搁置' : '恢复',
        onPress: () => {
          void (async () => {
            try {
              await setHabitShelvedEntity(item.id, nextShelved);
              notifyAncestorsDataChanged();
              await reload();
              toast.success(nextShelved ? '已搁置' : '已恢复');
            } catch (err) {
              console.warn(nextShelved ? '搁置习惯失败' : '恢复习惯失败', err);
              toast.error(toUserMessage(err, nextShelved ? '搁置失败，请稍后重试' : '恢复失败，请稍后重试'));
            }
          })();
        },
      },
    ],
  );
};
const footPad = Math.max(insets.bottom, 12);
const cardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.86)';

  return {
    cardBg,
    confirmDelete,
    confirmRestart,
    confirmToggleShelve,
    contextTabs,
    foldAnimate,
    fonts,
    footPad,
    goDetail,
    goEdit,
    insets,
    isDark,
    items,
    loading,
    logicalTodayYmd,
    notifyAncestorsDataChanged,
    refreshControl,
    reload,
    restartingId,
    router,
    selectedContext,
    setContextTabs,
    setItems,
    setLoading,
    setRestartingId,
    setSelectedContext,
    setWeekOverview,
    tf,
    visibleItems,
    weekOverview,
    wrapLoad,
  };
}
