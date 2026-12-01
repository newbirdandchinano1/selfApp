import {
  applyBreakHabitRewardSafe,
  grantHabitCheckInPointsSafe,
  grantProjectCompletionPointsSafe,
  grantTaskCompletionPointsSafe,
  syncBreakHabitPenaltyPointsSafe,
  syncBuildHabitDayPointsSafe,
  syncTaskHabitPeriodPointsSafe,
} from '@/hooks/tasks/tasks-points-grants';
import React from 'react';

/**
 * 任务页积分发奖稳定回调：主 Hook / 子 Hook 只经此消费，
 * 底层统一走 tasks-points-grants（勿再直连 habit-points-grant）。
 */
export function useTasksPointsGrants() {
  const grantHabitCheckInPointsWithToast = React.useCallback(
    async (habitId: string, direction: 'earn' | 'undo', opts?: { forceUndo?: boolean }) => {
      await grantHabitCheckInPointsSafe(habitId, direction, opts);
    },
    [],
  );

  const syncBuildHabitDayPointsWithToast = React.useCallback(
    async (params: {
      habitId: string;
      prevCount: number;
      nextCount: number;
      dailyGoal: number | null;
      extraData?: string | null;
    }) => {
      await syncBuildHabitDayPointsSafe(params);
    },
    [],
  );

  const syncTaskHabitPeriodPointsWithToast = React.useCallback(
    async (
      item: { id: string; extraData: string | null },
      wasPeriodMet: boolean,
      logicalYmd: string,
    ) => {
      await syncTaskHabitPeriodPointsSafe({
        habitId: item.id,
        extraData: item.extraData,
        logicalYmd,
        wasPeriodMet,
      });
    },
    [],
  );

  const grantTaskPointsWithToast = React.useCallback(
    async (taskId: string, direction: 'earn' | 'undo', extraData?: string | null) => {
      return grantTaskCompletionPointsSafe(taskId, direction, extraData);
    },
    [],
  );

  const grantProjectPointsWithToast = React.useCallback(
    async (projectId: string, direction: 'earn' | 'undo', extraData?: string | null) => {
      return grantProjectCompletionPointsSafe(projectId, direction, extraData);
    },
    [],
  );

  const applyBreakHabitRewardWithToast = React.useCallback(
    async (
      habitId: string,
      field: 'penalty' | 'clean' | 'goal',
      direction: 'earn' | 'undo' = 'earn',
      opts?: { forceUndo?: boolean; extraData?: string | null },
    ) => {
      return applyBreakHabitRewardSafe(habitId, field, direction, opts);
    },
    [],
  );

  const syncBreakHabitPenaltyPointsWithToast = React.useCallback(
    async (params: {
      habitId: string;
      prevCount: number;
      nextCount: number;
      dailyGoal?: number | null;
      extraData?: string | null;
    }) => {
      return syncBreakHabitPenaltyPointsSafe(params);
    },
    [],
  );

  return {
    grantHabitCheckInPointsWithToast,
    syncBuildHabitDayPointsWithToast,
    syncTaskHabitPeriodPointsWithToast,
    grantTaskPointsWithToast,
    grantProjectPointsWithToast,
    applyBreakHabitRewardWithToast,
    syncBreakHabitPenaltyPointsWithToast,
  };
}
