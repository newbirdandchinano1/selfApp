/**
 * 小习惯用例副作用（无 React）：
 * 跳过日写入、戒除/养成成功检测、子习惯网格 patch、积分边界协调。
 */
import type { HabitGridItem, HabitSection } from '@/hooks/tasks/habit-grid-helpers';
import {
  applyBreakHabitRewardSafe,
  syncBreakHabitPenaltyPointsSafe,
} from '@/hooks/tasks/tasks-points-grants';
import { getHabitById, updateHabit } from '@/lib/repositories/habits/habit';
import {
  isBreakHabitSucceeded,
  tryMarkBreakHabitCompleted,
} from '@/lib/repositories/habits/habit-break-success';
import {
  isBuildHabitSucceeded,
  tryMarkBuildHabitCompleted,
} from '@/lib/repositories/habits/habit-build-success';
import { isHabitDayDisplayCompleted } from '@/lib/repositories/habits/habit-goal';
import { parseHabitKind, type HabitKind } from '@/lib/repositories/habits/habit-kind';
import {
  isHabitSkippedOn,
  mergeHabitSkippedOn,
  removeHabitSkippedOn,
} from '@/lib/repositories/habits/habit-skip';
import type { HabitSubItem } from '@/lib/repositories/habits/habit-sub';
import { getLogicalLocalYmd, type TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';

export type HabitSkipWriteResult = {
  nextExtra: string | null;
};

/** 写入「跳过今日」；已跳过则返回 null */
export async function writeAbandonHabitToday(
  habitId: string,
  assignYmd: string,
): Promise<HabitSkipWriteResult | null> {
  const habit = await getHabitById(habitId);
  if (!habit) throw new Error('习惯不存在');
  if (isHabitSkippedOn(habit.extra_data, assignYmd)) return null;
  const nextExtra = mergeHabitSkippedOn(habit.extra_data, assignYmd);
  await updateHabit(habitId, { extra_data: nextExtra });
  return { nextExtra };
}

/** 撤销跳过；未跳过则返回 null */
export async function writeUnabandonHabitToday(
  habitId: string,
  assignYmd: string,
): Promise<HabitSkipWriteResult | null> {
  const habit = await getHabitById(habitId);
  if (!habit) throw new Error('习惯不存在');
  if (!isHabitSkippedOn(habit.extra_data, assignYmd)) return null;
  const nextExtra = removeHabitSkippedOn(habit.extra_data, assignYmd);
  await updateHabit(habitId, { extra_data: nextExtra });
  return { nextExtra };
}

export function applyHabitSkipToSections(
  sections: HabitSection[],
  habitId: string,
  nextExtra: string | null,
  displayCompleted: boolean,
): HabitSection[] {
  return sections.map((sec) => ({
    ...sec,
    items: sec.items.map((it) =>
      it.id === habitId ? { ...it, extraData: nextExtra, displayCompleted } : it,
    ),
  }));
}

export function computeUnabandonDisplayCompleted(
  item: HabitGridItem,
  assignYmd: string,
  logicalTodayYmd: string,
): boolean {
  return isHabitDayDisplayCompleted({
    kind: item.kind,
    todayCount: item.todayCount,
    dailyGoal: item.dailyGoal,
    hasDayRecord: item.kind === 'break' ? item.hasTodayRecord : undefined,
    ymd: assignYmd,
    logicalTodayYmd,
  });
}

/** 检测并标记戒除习惯周期成功；返回是否新标记 */
export async function tryCompleteBreakHabitCycle(
  habitId: string,
  dayBoundary: TasksDayBoundary,
): Promise<boolean> {
  const habit = await getHabitById(habitId);
  if (!habit || parseHabitKind(habit.extra_data) !== 'break') return false;
  if (isBreakHabitSucceeded(habit.extra_data)) return false;
  const todayYmd = getLogicalLocalYmd(new Date(), dayBoundary);
  return tryMarkBreakHabitCompleted(habit, todayYmd);
}

/** 检测并标记养成习惯预期目标成功；返回是否新标记 */
export async function tryCompleteBuildHabitCycle(
  habitId: string,
  dayBoundary: TasksDayBoundary,
): Promise<boolean> {
  const habit = await getHabitById(habitId);
  if (!habit || parseHabitKind(habit.extra_data) !== 'build') return false;
  if (isBuildHabitSucceeded(habit.extra_data)) return false;
  const todayYmd = getLogicalLocalYmd(new Date(), dayBoundary);
  return tryMarkBuildHabitCompleted(habit, todayYmd);
}

/** 周期配额习惯是否可能影响可见性（需触发 habits reload） */
export async function isTaskHabitNeedingVisibilityRefresh(habitId: string): Promise<boolean> {
  const habit = await getHabitById(habitId);
  return Boolean(habit && parseHabitKind(habit.extra_data) === 'task');
}

export function patchGridItemAfterSubToggle(params: {
  item: HabitGridItem;
  habitKind: HabitKind;
  completedCount: number;
  total: number;
  allDone: boolean;
  extraData: string;
  subHabits: HabitSubItem[];
}): HabitGridItem {
  const { item, habitKind, completedCount, total, allDone, extraData, subHabits } = params;
  if (habitKind === 'break') {
    return {
      ...item,
      todayCount: completedCount,
      // 子项破戒或确认保持都算已确认当日状态
      displayCompleted: true,
      hasTodayRecord: true,
      hasSubHabits: true,
      subHabits,
      subHabitCompletedCount: completedCount,
      extraData,
    };
  }
  return {
    ...item,
    todayCount: completedCount,
    dailyGoal: total,
    displayCompleted: allDone,
    hasSubHabits: true,
    subHabits,
    subHabitCompletedCount: completedCount,
    extraData,
    incrementCap: total,
  };
}

export function patchGridItemAfterSubConfirmClean(
  item: HabitGridItem,
  subHabits: HabitSubItem[],
): HabitGridItem {
  return {
    ...item,
    todayCount: 0,
    displayCompleted: true,
    hasTodayRecord: true,
    hasSubHabits: true,
    subHabits,
    subHabitCompletedCount: 0,
  };
}

export function mapHabitSectionsItem(
  sections: HabitSection[],
  habitId: string,
  mapItem: (item: HabitGridItem) => HabitGridItem,
): HabitSection[] {
  return sections.map((sec) => ({
    ...sec,
    items: sec.items.map((it) => (it.id === habitId ? mapItem(it) : it)),
  }));
}

/** 子习惯切换后的积分副作用（养成整包 / 任务周期 / 戒除破戒） */
export async function syncPointsAfterSubHabitToggle(params: {
  habitId: string;
  habitKind: HabitKind;
  nextDone: boolean;
  prevAllDone: boolean;
  resultAllDone: boolean;
  prevCompleted: number;
  resultCompletedCount: number;
  anyBroken: boolean;
  extraData: string;
  gridItem: HabitGridItem | undefined;
  wasTaskPeriodMet: boolean;
  logicalTodayYmd: string;
  grantHabitCheckInPointsWithToast: (
    habitId: string,
    direction: 'earn' | 'undo',
    opts?: { forceUndo?: boolean },
  ) => Promise<unknown>;
  syncTaskHabitPeriodPointsWithToast: (
    item: HabitGridItem,
    wasPeriodMet: boolean,
    logicalYmd: string,
  ) => Promise<unknown>;
}): Promise<void> {
  const {
    habitId,
    habitKind,
    nextDone,
    prevAllDone,
    resultAllDone,
    prevCompleted,
    resultCompletedCount,
    anyBroken,
    extraData,
    gridItem,
    wasTaskPeriodMet,
    logicalTodayYmd,
    grantHabitCheckInPointsWithToast,
    syncTaskHabitPeriodPointsWithToast,
  } = params;

  if (habitKind === 'build') {
    if (nextDone && resultAllDone && !prevAllDone) {
      await grantHabitCheckInPointsWithToast(habitId, 'earn');
    } else if (!nextDone && prevAllDone && !resultAllDone) {
      await grantHabitCheckInPointsWithToast(habitId, 'undo', { forceUndo: true });
    }
    return;
  }

  if (habitKind === 'task' && gridItem) {
    await syncTaskHabitPeriodPointsWithToast(
      { ...gridItem, extraData: extraData ?? gridItem.extraData },
      wasTaskPeriodMet,
      logicalTodayYmd,
    );
    return;
  }

  if (habitKind === 'break') {
    const prevBroken = prevCompleted > 0;
    const nextBroken = resultCompletedCount > 0 || anyBroken;
    // Safe 门面已吞错；此处不再套一层 try/catch，避免重复 grant 包装
    await syncBreakHabitPenaltyPointsSafe({
      habitId,
      prevCount: prevCompleted,
      nextCount: resultCompletedCount,
      dailyGoal: gridItem?.dailyGoal ?? null,
      extraData,
    });
    if (prevBroken && !nextBroken) {
      await applyBreakHabitRewardSafe(habitId, 'clean', 'earn');
    }
  }
}
