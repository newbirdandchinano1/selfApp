/**
 * 跨页积分授予 Service（2.H.2）。
 * Hook / entity-writes 经此调用；禁止再散落直连各域 *-points-grant。
 * 本文件不 import hooks / components / screens。
 * 边界：IMPORT_RULES.md
 */
import {
  applyBreakHabitReward,
  applyHabitCheckInPointsReward,
  applyProjectCompletionPointsReward,
  applyTaskCompletionPointsReward,
  parseBreakHabitReward,
  syncBreakHabitPenaltyPointsReward,
  syncBuildHabitDayPointsReward,
  syncTaskHabitPeriodPointsReward,
} from '@/lib/repositories/habits/habit-points-grant';
import { syncHealthMetricPointsForDay } from '@/lib/repositories/health/health-metric-points-grant';
import { syncDailyReviewPointsForYmd } from '@/lib/repositories/insights/review-points-grant';

export {
  applyBreakHabitReward,
  applyHabitCheckInPointsReward,
  applyProjectCompletionPointsReward,
  applyTaskCompletionPointsReward,
  parseBreakHabitReward,
  syncBreakHabitPenaltyPointsReward,
  syncBuildHabitDayPointsReward,
  syncDailyReviewPointsForYmd,
  syncHealthMetricPointsForDay,
  syncTaskHabitPeriodPointsReward,
};

export async function grantHabitCheckInPointsSafe(
  habitId: string,
  direction: 'earn' | 'undo',
  opts?: { forceUndo?: boolean },
): Promise<void> {
  try {
    await applyHabitCheckInPointsReward(habitId, direction, opts);
  } catch (e) {
    if (__DEV__) console.warn('[habit-points]', e);
  }
}

export async function syncBuildHabitDayPointsSafe(params: {
  habitId: string;
  prevCount: number;
  nextCount: number;
  dailyGoal: number | null;
  extraData?: string | null;
}): Promise<void> {
  try {
    await syncBuildHabitDayPointsReward(params);
  } catch (e) {
    if (__DEV__) console.warn('[habit-day-points]', e);
  }
}

export async function syncTaskHabitPeriodPointsSafe(params: {
  habitId: string;
  extraData: string | null;
  logicalYmd: string;
  wasPeriodMet: boolean;
}): Promise<void> {
  try {
    await syncTaskHabitPeriodPointsReward(params);
  } catch (e) {
    if (__DEV__) console.warn('[habit-task-period-points]', e);
  }
}

export async function grantTaskCompletionPointsSafe(
  taskId: string,
  direction: 'earn' | 'undo',
  extraData?: string | null,
): Promise<number> {
  try {
    return await applyTaskCompletionPointsReward(taskId, direction, extraData);
  } catch (e) {
    if (__DEV__) console.warn('[task-points]', e);
    return 0;
  }
}

/** 任务完成积分（非 safe；落库路径需要抛错时用） */
export async function grantTaskCompletionPoints(
  taskId: string,
  direction: 'earn' | 'undo',
  extraData?: string | null,
): Promise<number> {
  return applyTaskCompletionPointsReward(taskId, direction, extraData);
}

export async function grantProjectCompletionPointsSafe(
  projectId: string,
  direction: 'earn' | 'undo',
  extraData?: string | null,
): Promise<number> {
  try {
    return await applyProjectCompletionPointsReward(projectId, direction, extraData);
  } catch (e) {
    if (__DEV__) console.warn('[project-points]', e);
    return 0;
  }
}

export async function applyBreakHabitRewardSafe(
  habitId: string,
  field: 'penalty' | 'clean' | 'goal',
  direction: 'earn' | 'undo' = 'earn',
  opts?: { forceUndo?: boolean; extraData?: string | null },
): Promise<number> {
  try {
    return await applyBreakHabitReward(habitId, field, direction, opts);
  } catch (e) {
    if (__DEV__) console.warn(`[habit-break-${field}]`, e);
    return 0;
  }
}

export async function syncBreakHabitPenaltyPointsSafe(params: {
  habitId: string;
  prevCount: number;
  nextCount: number;
  dailyGoal?: number | null;
  extraData?: string | null;
}): Promise<number> {
  try {
    return await syncBreakHabitPenaltyPointsReward(params);
  } catch (e) {
    if (__DEV__) console.warn('[habit-break-penalty]', e);
    return 0;
  }
}
