/**
 * 任务页小习惯用例：打卡/撤销/保持戒除、子习惯弹层、跳过今日、计数副作用、养成/戒除成功。
 * 主 Hook（use-tasks-screen）只接线本 Hook 导出的 handlers / 态。
 */
import {
  isHabitGridItemCompletedToday,
  patchHabitSectionsCount,
  type HabitGridItem,
  type HabitSection,
} from '@/hooks/tasks/habit-grid-helpers';
import { HABIT_CARD_PRESS_DEBOUNCE_MS } from '@/hooks/tasks/tasks-screen-helpers';
import {
  applyHabitSkipToSections,
  computeUnabandonDisplayCompleted,
  isTaskHabitNeedingVisibilityRefresh,
  mapHabitSectionsItem,
  patchGridItemAfterSubConfirmClean,
  patchGridItemAfterSubToggle,
  syncPointsAfterSubHabitToggle,
  tryCompleteBreakHabitCycle,
  tryCompleteBuildHabitCycle,
  writeAbandonHabitToday,
  writeUnabandonHabitToday,
} from '@/hooks/tasks/tasks-habit-side-effects';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { resyncHabitReminder } from '@/lib/services/habit-reminder';
import { playHabitCheckInDing } from '@/lib/tasks/play-habit-check-in-ding';
import { getHabitById } from '@/lib/repositories/habits/habit';
import {
  confirmBreakHabitDayClean,
  decrementTodayHabitCheckIn,
  incrementTodayHabitCheckIn,
} from '@/lib/repositories/habits/habit-check-in';
import { parseHabitKind, type HabitKind } from '@/lib/repositories/habits/habit-kind';
import {
  areAllSubHabitsCompletedForYmd,
  getSubHabitDoneMapForYmd,
  hasActiveSubHabits,
  parseHabitSubHabitsMeta,
  toggleSubHabitCheckIn,
  type HabitSubItem,
} from '@/lib/repositories/habits/habit-sub';
import { notifyFrogScheduleChanged } from '@/lib/tasks/schedule-events';
import { syncScheduleSlotReminderNotifications } from '@/lib/tasks/schedule-slot-reminder-notifications';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import React from 'react';
import { LayoutAnimation } from 'react-native';

export function optimisticHabitCountDelta(
  item: HabitGridItem,
  delta: 1 | -1,
): { nextCount: number; periodDelta: number; hasTodayRecord?: boolean } | null {
  const cur = item.todayCount;
  if (delta > 0) {
    if (item.incrementCap != null && cur >= item.incrementCap) return null;
    return {
      nextCount: cur + 1,
      periodDelta: item.kind === 'task' ? 1 : 0,
      hasTodayRecord: item.kind === 'break' ? true : undefined,
    };
  }
  if (item.kind === 'break') {
    if (!item.hasTodayRecord && cur <= 0) return null;
    if (cur <= 0) {
      return { nextCount: 0, periodDelta: 0, hasTodayRecord: false };
    }
    const nextCount = cur - 1;
    return {
      nextCount,
      periodDelta: 0,
      hasTodayRecord: nextCount > 0,
    };
  }
  if (cur <= 0) return null;
  return { nextCount: cur - 1, periodDelta: item.kind === 'task' ? -1 : 0 };
}

export type SubHabitModalState = {
  habitId: string;
  name: string;
  icon: string;
  kind: HabitKind;
  subHabits: HabitSubItem[];
  doneMap: Record<string, boolean>;
};

export type UseTasksHabitCheckInParams = {
  logicalTodayYmd: string;
  dayBoundary: TasksDayBoundary;
  habitSections: HabitSection[];
  setHabitSections: React.Dispatch<React.SetStateAction<HabitSection[]>>;
  habitLoadGenerationRef: React.MutableRefObject<number>;
  markPageDirty: () => void;
  loadHabits: (opts?: { signal?: AbortSignal }) => Promise<unknown>;
  loadProjects: () => Promise<ProjectRow[]>;
  loadProjectTasks: (
    rows: ProjectRow[],
    opts?: {
      forceRefresh?: boolean;
      generation?: number;
      preloadedTasks?: import('@/lib/repositories/tasks/task.types').TaskRow[];
    },
  ) => Promise<unknown>;
  cancelScheduledHabitsReload: () => void;
  scheduleHabitsReload: () => void;
  refreshHabitSectionsFromLocalCheckIns: () => Promise<unknown> | void;
  syncHabitBoundTasksForHabit: (habitId: string, todayCount?: number) => Promise<void>;
  syncProjectProgressHabitsForHabit: (
    habitId: string,
    opts?: { silent?: boolean },
  ) => Promise<unknown> | void;
  grantHabitCheckInPointsWithToast: (
    habitId: string,
    direction: 'earn' | 'undo',
    opts?: { forceUndo?: boolean },
  ) => Promise<unknown>;
  syncBuildHabitDayPointsWithToast: (params: {
    habitId: string;
    prevCount: number;
    nextCount: number;
    dailyGoal: number | null;
    extraData?: string | null;
  }) => Promise<unknown>;
  syncTaskHabitPeriodPointsWithToast: (
    item: HabitGridItem,
    wasPeriodMet: boolean,
    logicalYmd: string,
  ) => Promise<unknown>;
  applyBreakHabitRewardWithToast: (
    habitId: string,
    field: 'penalty' | 'clean' | 'goal',
    direction?: 'earn' | 'undo',
    opts?: { forceUndo?: boolean; extraData?: string | null },
  ) => Promise<unknown>;
  syncBreakHabitPenaltyPointsWithToast: (params: {
    habitId: string;
    prevCount: number;
    nextCount: number;
    dailyGoal?: number | null;
    extraData?: string | null;
  }) => Promise<unknown>;
};

/** @deprecated 兼容旧 deps 形状；新代码用 UseTasksHabitCheckInParams */
export type TasksHabitCheckInDeps = UseTasksHabitCheckInParams;

export function useTasksHabitCheckIn(params: UseTasksHabitCheckInParams) {
  const {
    logicalTodayYmd,
    dayBoundary,
    habitSections,
    setHabitSections,
    habitLoadGenerationRef,
    markPageDirty,
    loadHabits,
    loadProjects,
    loadProjectTasks,
    cancelScheduledHabitsReload,
    scheduleHabitsReload,
    refreshHabitSectionsFromLocalCheckIns,
    syncHabitBoundTasksForHabit,
    syncProjectProgressHabitsForHabit,
    grantHabitCheckInPointsWithToast,
    syncBuildHabitDayPointsWithToast,
    syncTaskHabitPeriodPointsWithToast,
    applyBreakHabitRewardWithToast,
    syncBreakHabitPenaltyPointsWithToast,
  } = params;

  const habitCheckInLockRef = React.useRef<Set<string>>(new Set());
  const habitPressAtByIdRef = React.useRef(new Map<string, number>());
  const [subHabitModal, setSubHabitModal] = React.useState<SubHabitModalState | null>(null);
  const [subHabitTogglingId, setSubHabitTogglingId] = React.useState<string | null>(null);

  /** 获取打卡锁；若占用中则等待（撤销时不丢弃点击，避免同步期间点撤销无响应） */
  const acquireHabitCheckInLock = React.useCallback(async (habitId: string) => {
    const started = Date.now();
    while (habitCheckInLockRef.current.has(habitId)) {
      if (Date.now() - started > 8000) return false;
      await new Promise<void>((resolve) => setTimeout(resolve, 40));
    }
    habitCheckInLockRef.current.add(habitId);
    return true;
  }, []);

  /** 同一习惯（或子习惯）连点防抖；@returns true 表示本次点击可继续处理 */
  const consumeHabitCardPressDebounce = React.useCallback((habitId: string) => {
    const now = Date.now();
    const last = habitPressAtByIdRef.current.get(habitId) ?? 0;
    if (now - last < HABIT_CARD_PRESS_DEBOUNCE_MS) return false;
    habitPressAtByIdRef.current.set(habitId, now);
    return true;
  }, []);

  const patchHabitTodayCount = React.useCallback(
    (
      habitId: string,
      todayCount: number,
      periodDelta = 0,
      opts?: { hasTodayRecord?: boolean },
    ) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setHabitSections((prev) =>
        patchHabitSectionsCount(prev, habitId, todayCount, periodDelta, {
          hasTodayRecord: opts?.hasTodayRecord,
          logicalTodayYmd,
        }),
      );
    },
    [logicalTodayYmd, setHabitSections],
  );

  const restoreHabitGridItem = React.useCallback(
    (snapshot: HabitGridItem) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setHabitSections((prev) =>
        prev.map((sec) => ({
          ...sec,
          items: sec.items.map((it) => (it.id === snapshot.id ? snapshot : it)),
        })),
      );
    },
    [setHabitSections],
  );

  const maybeCompleteBreakHabit = React.useCallback(
    async (habitId: string) => {
      try {
        const marked = await tryCompleteBreakHabitCycle(habitId, dayBoundary);
        if (marked) {
          scheduleHabitsReload();
          await syncHabitBoundTasksForHabit(habitId);
          const rows = await loadProjects();
          await loadProjectTasks(rows);
        }
      } catch (err) {
        console.warn('检测戒除习惯完成状态失败', err);
      }
    },
    [dayBoundary, loadProjectTasks, loadProjects, scheduleHabitsReload, syncHabitBoundTasksForHabit],
  );

  const maybeCompleteBuildHabit = React.useCallback(
    async (habitId: string) => {
      try {
        const marked = await tryCompleteBuildHabitCycle(habitId, dayBoundary);
        if (marked) {
          scheduleHabitsReload();
          await syncHabitBoundTasksForHabit(habitId);
          const rows = await loadProjects();
          await loadProjectTasks(rows);
        }
      } catch (err) {
        console.warn('检测养成习惯完成状态失败', err);
      }
    },
    [dayBoundary, loadProjectTasks, loadProjects, scheduleHabitsReload, syncHabitBoundTasksForHabit],
  );

  const maybeRefreshTaskHabitVisibility = React.useCallback(
    async (habitId: string) => {
      try {
        if (await isTaskHabitNeedingVisibilityRefresh(habitId)) {
          scheduleHabitsReload();
        }
      } catch (err) {
        console.warn('检测周期配额状态失败', err);
      }
    },
    [scheduleHabitsReload],
  );

  /**
   * 打卡副作用顺序（互不吞异常，各自 try/catch）：
   * 1) 任务日绑定完成同步 → 2) 项目进度燃料重算 → 3) 结案习惯周期成功尝试
   */
  const runHabitSideEffectsAfterCountChange = React.useCallback(
    (
      habitId: string,
      nextCount: number,
      opts?: { skipHabitReload?: boolean; progressSilent?: boolean },
    ) => {
      void (async () => {
        await syncHabitBoundTasksForHabit(habitId, nextCount);
        await syncProjectProgressHabitsForHabit(habitId, { silent: opts?.progressSilent });
        await maybeCompleteBreakHabit(habitId);
        await maybeCompleteBuildHabit(habitId);
      })();
      // 先按本地打卡表回写卡片（戒除/任务都依赖，避免乐观更新被并发 loadHabits 盖掉后不再恢复）
      void refreshHabitSectionsFromLocalCheckIns();
      // 撤销 / 戒除破戒递增时跳过 habits-grid：服务端 todayCount 常滞后
      if (!opts?.skipHabitReload) {
        void maybeRefreshTaskHabitVisibility(habitId);
        scheduleHabitsReload();
      }
      void resyncHabitReminder(habitId);
      // 习惯区打卡/撤销也要刷新日程虚拟入格，避免只改卡片、格子 done 不同步
      notifyFrogScheduleChanged();
      void syncScheduleSlotReminderNotifications();
    },
    [
      maybeCompleteBreakHabit,
      maybeCompleteBuildHabit,
      maybeRefreshTaskHabitVisibility,
      refreshHabitSectionsFromLocalCheckIns,
      scheduleHabitsReload,
      syncHabitBoundTasksForHabit,
      syncProjectProgressHabitsForHabit,
    ],
  );

  const handleHabitIncrement = React.useCallback(
    async (item: HabitGridItem) => {
      if (item.kind !== 'break' && isHabitGridItemCompletedToday(item, logicalTodayYmd)) return;
      if (!consumeHabitCardPressDebounce(item.id)) return;
      if (habitCheckInLockRef.current.has(item.id)) return;
      habitCheckInLockRef.current.add(item.id);
      cancelScheduledHabitsReload();
      habitLoadGenerationRef.current += 1;
      markPageDirty();
      const wasTaskPeriodMet = item.kind === 'task' ? Boolean(item.taskShowPeriodCheck) : false;
      const breakFromClean =
        item.kind === 'break' && Boolean(item.hasTodayRecord) && item.todayCount <= 0;
      const optimistic = optimisticHabitCountDelta(item, 1);
      if (optimistic) {
        patchHabitTodayCount(item.id, optimistic.nextCount, optimistic.periodDelta, {
          hasTodayRecord: optimistic.hasTodayRecord,
        });
      }
      let nextCount = item.todayCount;
      let increased = false;
      try {
        const result = await incrementTodayHabitCheckIn(item.id, item.incrementCap);
        nextCount = result.nextCount;
        increased = result.increased;
        cancelScheduledHabitsReload();
        habitLoadGenerationRef.current += 1;
        patchHabitTodayCount(item.id, nextCount, 0, {
          hasTodayRecord: item.kind === 'break' ? true : undefined,
        });
        if (increased) void playHabitCheckInDing();
        else if (!optimistic) {
          Alert.alert(
            '已达上限',
            item.incrementCap != null
              ? `该习惯每日最多 ${item.incrementCap} 次，今日已记满。`
              : '当日次数未增加（可能已达上限）。',
          );
        }
      } catch (err) {
        console.warn('习惯打卡失败', err);
        restoreHabitGridItem(item);
        return;
      } finally {
        habitCheckInLockRef.current.delete(item.id);
      }
      if (increased && item.kind === 'build') {
        await syncBuildHabitDayPointsWithToast({
          habitId: item.id,
          prevCount: item.todayCount,
          nextCount,
          dailyGoal: item.dailyGoal,
          extraData: item.extraData,
        });
      } else if (increased && item.kind === 'task') {
        await syncTaskHabitPeriodPointsWithToast(item, wasTaskPeriodMet, logicalTodayYmd);
      } else if (increased && item.kind === 'break') {
        if (breakFromClean) {
          await applyBreakHabitRewardWithToast(item.id, 'clean', 'undo', { forceUndo: true });
        }
        await syncBreakHabitPenaltyPointsWithToast({
          habitId: item.id,
          prevCount: item.todayCount,
          nextCount,
          dailyGoal: item.dailyGoal,
          extraData: item.extraData,
        });
      }
      runHabitSideEffectsAfterCountChange(item.id, nextCount, {
        skipHabitReload: item.kind === 'break',
      });
    },
    [
      applyBreakHabitRewardWithToast,
      cancelScheduledHabitsReload,
      consumeHabitCardPressDebounce,
      habitLoadGenerationRef,
      logicalTodayYmd,
      markPageDirty,
      patchHabitTodayCount,
      restoreHabitGridItem,
      runHabitSideEffectsAfterCountChange,
      syncBreakHabitPenaltyPointsWithToast,
      syncBuildHabitDayPointsWithToast,
      syncTaskHabitPeriodPointsWithToast,
    ],
  );

  const handleBreakHabitConfirmClean = React.useCallback(
    async (item: HabitGridItem) => {
      if (!consumeHabitCardPressDebounce(item.id)) return;
      if (habitCheckInLockRef.current.has(item.id)) return;
      habitCheckInLockRef.current.add(item.id);
      cancelScheduledHabitsReload();
      habitLoadGenerationRef.current += 1;
      markPageDirty();
      patchHabitTodayCount(item.id, 0, 0, { hasTodayRecord: true });
      try {
        await confirmBreakHabitDayClean(item.id, logicalTodayYmd);
        cancelScheduledHabitsReload();
        habitLoadGenerationRef.current += 1;
        patchHabitTodayCount(item.id, 0, 0, { hasTodayRecord: true });
      } catch (err) {
        console.warn('确认保持戒除失败', err);
        restoreHabitGridItem(item);
        Alert.alert(
          '确认失败',
          err instanceof Error && err.message.trim() ? err.message : '保持戒除未能保存，请稍后重试',
        );
        return;
      } finally {
        habitCheckInLockRef.current.delete(item.id);
      }
      await applyBreakHabitRewardWithToast(item.id, 'clean', 'earn');
      runHabitSideEffectsAfterCountChange(item.id, 0, { skipHabitReload: true });
    },
    [
      applyBreakHabitRewardWithToast,
      cancelScheduledHabitsReload,
      consumeHabitCardPressDebounce,
      habitLoadGenerationRef,
      logicalTodayYmd,
      markPageDirty,
      patchHabitTodayCount,
      restoreHabitGridItem,
      runHabitSideEffectsAfterCountChange,
    ],
  );

  const handleHabitUndoOnce = React.useCallback(
    async (item: HabitGridItem) => {
      if (!(await acquireHabitCheckInLock(item.id))) return;
      cancelScheduledHabitsReload();
      habitLoadGenerationRef.current += 1;
      markPageDirty();
      const wasTaskPeriodMet = item.kind === 'task' ? Boolean(item.taskShowPeriodCheck) : false;
      const optimistic = optimisticHabitCountDelta(item, -1);
      if (optimistic) {
        patchHabitTodayCount(item.id, optimistic.nextCount, optimistic.periodDelta, {
          hasTodayRecord: optimistic.hasTodayRecord,
        });
      }
      let nextCount = item.todayCount;
      try {
        nextCount = await decrementTodayHabitCheckIn(item.id, {
          breakHabit: item.kind === 'break',
        });
        cancelScheduledHabitsReload();
        habitLoadGenerationRef.current += 1;
        patchHabitTodayCount(item.id, nextCount, 0, {
          hasTodayRecord:
            item.kind === 'break' ? (nextCount > 0 ? true : false) : undefined,
        });
      } catch (err) {
        console.warn('撤销打卡失败', err);
        restoreHabitGridItem(item);
        return;
      } finally {
        habitCheckInLockRef.current.delete(item.id);
      }
      if (item.kind === 'build' && nextCount < item.todayCount) {
        await syncBuildHabitDayPointsWithToast({
          habitId: item.id,
          prevCount: item.todayCount,
          nextCount,
          dailyGoal: item.dailyGoal,
          extraData: item.extraData,
        });
      } else if (item.kind === 'task') {
        await syncTaskHabitPeriodPointsWithToast(item, wasTaskPeriodMet, logicalTodayYmd);
      } else if (item.kind === 'break') {
        if (nextCount < item.todayCount) {
          await syncBreakHabitPenaltyPointsWithToast({
            habitId: item.id,
            prevCount: item.todayCount,
            nextCount,
            dailyGoal: item.dailyGoal,
            extraData: item.extraData,
          });
        } else if (item.hasTodayRecord && nextCount <= 0) {
          await applyBreakHabitRewardWithToast(item.id, 'clean', 'undo', { forceUndo: true });
        }
      }
      runHabitSideEffectsAfterCountChange(item.id, nextCount, {
        skipHabitReload: true,
        progressSilent: true,
      });
    },
    [
      acquireHabitCheckInLock,
      applyBreakHabitRewardWithToast,
      cancelScheduledHabitsReload,
      habitLoadGenerationRef,
      logicalTodayYmd,
      markPageDirty,
      patchHabitTodayCount,
      restoreHabitGridItem,
      runHabitSideEffectsAfterCountChange,
      syncBreakHabitPenaltyPointsWithToast,
      syncBuildHabitDayPointsWithToast,
      syncTaskHabitPeriodPointsWithToast,
    ],
  );

  const openSubHabitModal = React.useCallback(
    (item: HabitGridItem) => {
      const meta = parseHabitSubHabitsMeta(item.extraData);
      const subHabits =
        item.subHabits && item.subHabits.length > 0 ? item.subHabits : meta.items;
      if (!(item.hasSubHabits || hasActiveSubHabits(item.extraData)) || subHabits.length === 0) {
        return;
      }
      setSubHabitModal({
        habitId: item.id,
        name: item.name,
        icon: item.icon,
        kind: item.kind,
        subHabits,
        doneMap: getSubHabitDoneMapForYmd(item.extraData, logicalTodayYmd),
      });
    },
    [logicalTodayYmd],
  );

  const handleSubHabitToggle = React.useCallback(
    async (subHabitId: string) => {
      if (!subHabitModal || subHabitTogglingId) return;
      if (!consumeHabitCardPressDebounce(`${subHabitModal.habitId}:${subHabitId}`)) return;
      const prevDone = Boolean(subHabitModal.doneMap[subHabitId]);
      const nextDone = !prevDone;
      const prevCompleted = Object.values(subHabitModal.doneMap).filter(Boolean).length;
      const prevAllDoneFromModal =
        subHabitModal.subHabits.length > 0 && prevCompleted >= subHabitModal.subHabits.length;
      setSubHabitTogglingId(subHabitId);
      setSubHabitModal((prev) =>
        prev ? { ...prev, doneMap: { ...prev.doneMap, [subHabitId]: nextDone } } : prev,
      );
      markPageDirty();
      try {
        const habitBefore = await getHabitById(subHabitModal.habitId);
        const prevAllDone =
          prevAllDoneFromModal ||
          areAllSubHabitsCompletedForYmd(habitBefore?.extra_data ?? null, logicalTodayYmd);
        const habitKind =
          subHabitModal.kind ?? parseHabitKind(habitBefore?.extra_data ?? null);
        const gridItem = habitSections
          .flatMap((s) => s.items)
          .find((it) => it.id === subHabitModal.habitId);
        const wasTaskPeriodMet =
          habitKind === 'task' ? Boolean(gridItem?.taskShowPeriodCheck) : false;

        const result = await toggleSubHabitCheckIn({
          habitId: subHabitModal.habitId,
          subHabitId,
          ymd: logicalTodayYmd,
          done: nextDone,
        });
        if (nextDone) void playHabitCheckInDing();
        const completedCount = result.completedCount;
        const total = result.total;
        patchHabitTodayCount(subHabitModal.habitId, completedCount, 0, {
          hasTodayRecord: habitKind === 'break' ? true : undefined,
        });
        setHabitSections((prev) =>
          mapHabitSectionsItem(prev, subHabitModal.habitId, (it) =>
            patchGridItemAfterSubToggle({
              item: it,
              habitKind,
              completedCount,
              total,
              allDone: result.allDone,
              extraData: result.extraData,
              subHabits: subHabitModal.subHabits,
            }),
          ),
        );
        await syncPointsAfterSubHabitToggle({
          habitId: subHabitModal.habitId,
          habitKind,
          nextDone,
          prevAllDone,
          resultAllDone: result.allDone,
          prevCompleted,
          resultCompletedCount: result.completedCount,
          anyBroken: result.anyBroken,
          extraData: result.extraData,
          gridItem,
          wasTaskPeriodMet,
          logicalTodayYmd,
          grantHabitCheckInPointsWithToast,
          syncTaskHabitPeriodPointsWithToast,
        });
        runHabitSideEffectsAfterCountChange(subHabitModal.habitId, result.parentCount, {
          skipHabitReload: habitKind === 'break',
          progressSilent: !nextDone,
        });
      } catch (err) {
        console.warn('子习惯打卡失败', err);
        setSubHabitModal((prev) =>
          prev ? { ...prev, doneMap: { ...prev.doneMap, [subHabitId]: prevDone } } : prev,
        );
        Alert.alert(
          '提示',
          err instanceof Error && err.message.trim() ? err.message : '操作失败，请稍后重试',
        );
      } finally {
        setSubHabitTogglingId(null);
      }
    },
    [
      consumeHabitCardPressDebounce,
      grantHabitCheckInPointsWithToast,
      habitSections,
      logicalTodayYmd,
      markPageDirty,
      patchHabitTodayCount,
      runHabitSideEffectsAfterCountChange,
      setHabitSections,
      subHabitModal,
      subHabitTogglingId,
      syncTaskHabitPeriodPointsWithToast,
    ],
  );

  const handleSubHabitConfirmClean = React.useCallback(async () => {
    if (!subHabitModal || subHabitModal.kind !== 'break' || subHabitTogglingId) return;
    const brokenCount = Object.values(subHabitModal.doneMap).filter(Boolean).length;
    if (brokenCount > 0) return;
    if (!consumeHabitCardPressDebounce(`${subHabitModal.habitId}:confirm-clean`)) return;
    setSubHabitTogglingId('__confirm_clean__');
    markPageDirty();
    try {
      await confirmBreakHabitDayClean(subHabitModal.habitId, logicalTodayYmd);
      patchHabitTodayCount(subHabitModal.habitId, 0, 0, { hasTodayRecord: true });
      setHabitSections((prev) =>
        mapHabitSectionsItem(prev, subHabitModal.habitId, (it) =>
          patchGridItemAfterSubConfirmClean(it, subHabitModal.subHabits),
        ),
      );
      await applyBreakHabitRewardWithToast(subHabitModal.habitId, 'clean', 'earn');
      runHabitSideEffectsAfterCountChange(subHabitModal.habitId, 0, { skipHabitReload: true });
      setSubHabitModal(null);
    } catch (err) {
      console.warn('确认今日守住失败', err);
      Alert.alert(
        '确认失败',
        err instanceof Error && err.message.trim() ? err.message : '保持戒除未能保存，请稍后重试',
      );
    } finally {
      setSubHabitTogglingId(null);
    }
  }, [
    applyBreakHabitRewardWithToast,
    consumeHabitCardPressDebounce,
    logicalTodayYmd,
    markPageDirty,
    patchHabitTodayCount,
    runHabitSideEffectsAfterCountChange,
    setHabitSections,
    subHabitModal,
    subHabitTogglingId,
  ]);

  const handleHabitIconPress = React.useCallback(
    (item: HabitGridItem) => {
      // 已完成：养成/任务再点撤销；戒除已破戒再点继续记破戒（撤销请到习惯详情）。带子习惯则打开清单
      if (isHabitGridItemCompletedToday(item, logicalTodayYmd)) {
        if (item.hasSubHabits || hasActiveSubHabits(item.extraData)) {
          openSubHabitModal(item);
          return;
        }
        if (item.kind === 'break') {
          // 已破戒：继续记破戒；保持戒除：列表不再撤销（详情里撤销）
          if (item.todayCount > 0) void handleHabitIncrement(item);
          return;
        }
        void handleHabitUndoOnce(item);
        return;
      }
      if (item.hasSubHabits || hasActiveSubHabits(item.extraData)) {
        if (!consumeHabitCardPressDebounce(item.id)) return;
        openSubHabitModal(item);
        return;
      }
      if (item.kind === 'break' && !item.hasTodayRecord && item.todayCount <= 0) {
        if (!consumeHabitCardPressDebounce(`${item.id}:alert`)) return;
        Alert.alert(item.name, '请确认今日戒除状态', [
          { text: '保持戒除', onPress: () => void handleBreakHabitConfirmClean(item) },
          { text: '记录破戒', onPress: () => void handleHabitIncrement(item) },
          { text: '取消', style: 'cancel' },
        ]);
        return;
      }
      void handleHabitIncrement(item);
    },
    [
      consumeHabitCardPressDebounce,
      handleBreakHabitConfirmClean,
      handleHabitIncrement,
      handleHabitUndoOnce,
      logicalTodayYmd,
      openSubHabitModal,
    ],
  );

  const abandonHabitToday = React.useCallback(
    async (habitId: string, assignYmd: string = logicalTodayYmd) => {
      try {
        const written = await writeAbandonHabitToday(habitId, assignYmd);
        if (!written) return;
        markPageDirty();
        setHabitSections((prev) =>
          applyHabitSkipToSections(prev, habitId, written.nextExtra, true),
        );
        notifyFrogScheduleChanged();
        toast.success('已跳过今日');
      } catch (err) {
        console.warn('习惯放弃今日失败', err);
        toast.error(toUserMessage(err, '未能跳过今日，请稍后重试'));
        void loadHabits();
      }
    },
    [loadHabits, logicalTodayYmd, markPageDirty, setHabitSections],
  );

  const unabandonHabitToday = React.useCallback(
    async (habitId: string, assignYmd: string = logicalTodayYmd) => {
      try {
        const written = await writeUnabandonHabitToday(habitId, assignYmd);
        if (!written) return;
        markPageDirty();
        setHabitSections((prev) =>
          mapHabitSectionsItem(prev, habitId, (it) => ({
            ...it,
            extraData: written.nextExtra,
            displayCompleted: computeUnabandonDisplayCompleted(it, assignYmd, logicalTodayYmd),
          })),
        );
        notifyFrogScheduleChanged();
        toast.success('已撤销跳过');
      } catch (err) {
        console.warn('习惯撤销跳过失败', err);
        toast.error(toUserMessage(err, '未能撤销跳过，请稍后重试'));
        void loadHabits();
      }
    },
    [loadHabits, logicalTodayYmd, markPageDirty, setHabitSections],
  );

  const handleScheduleHabitCheckIn = React.useCallback(
    (habitId: string) => {
      const item = habitSections.flatMap((s) => s.items).find((h) => h.id === habitId);
      if (!item) return;
      if (item.hasSubHabits || hasActiveSubHabits(item.extraData)) {
        openSubHabitModal(item);
        return;
      }
      void handleHabitIncrement(item);
    },
    [habitSections, handleHabitIncrement, openSubHabitModal],
  );

  const handleScheduleHabitUndo = React.useCallback(
    (habitId: string) => {
      const item = habitSections.flatMap((s) => s.items).find((h) => h.id === habitId);
      if (!item) return;
      if (item.hasSubHabits || hasActiveSubHabits(item.extraData)) {
        openSubHabitModal(item);
        return;
      }
      void handleHabitUndoOnce(item);
    },
    [habitSections, handleHabitUndoOnce, openSubHabitModal],
  );

  return {
    subHabitModal,
    setSubHabitModal,
    subHabitTogglingId,
    openSubHabitModal,
    handleSubHabitToggle,
    handleSubHabitConfirmClean,
    handleHabitIncrement,
    handleBreakHabitConfirmClean,
    handleHabitUndoOnce,
    handleHabitIconPress,
    abandonHabitToday,
    unabandonHabitToday,
    handleScheduleHabitCheckIn,
    handleScheduleHabitUndo,
  };
}
