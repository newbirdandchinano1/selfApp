/**
 * habit-detail 页实体读/写门面。
 * Screen 经此调用，不再直连 repository / habit-detail-api / habit-reminder / inbox。
 */
import { syncHabitDetailDataFromApi } from '@/lib/tasks/habit-detail-api';
import { getHabitById } from '@/lib/repositories/habits/habit';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import {
  isBreakHabitSucceeded,
  parseBreakHabitCycle,
  resolveBreakCycleStartYmd,
  syncBreakHabitCompletions,
  tryMarkBreakHabitCompleted,
} from '@/lib/repositories/habits/habit-break-success';
import {
  isBuildHabitSucceeded,
  syncBuildHabitCompletions,
  tryMarkBuildHabitCompleted,
} from '@/lib/repositories/habits/habit-build-success';
import {
  decrementHabitCheckInForDay,
  getCheckInsMapByHabitId,
  hasHabitCheckInRecordForDay,
  incrementHabitCheckInForDay,
  listHabitCheckInMetaByHabitId,
  type HabitCheckInMetaRow,
} from '@/lib/repositories/habits/habit-check-in';
import {
  computeBuildExpectedGoalProgress,
  computeConsecutiveGoalMetDays,
  formatBuildExpectedGoalProgressUnit,
  formatBuildExpectedGoalShort,
  isHabitDayGoalMet,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
  parseHabitIncrementCap,
} from '@/lib/repositories/habits/habit-goal';
import { habitKindLabel, parseHabitKind, type HabitKind } from '@/lib/repositories/habits/habit-kind';
import { formatHabitReminderClock, parseHabitReminder } from '@/lib/repositories/habits/habit-reminder-meta';
import { parseHabitRewardPoints } from '@/lib/repositories/habits/habit-reward-points';
import { hasActiveSubHabits, habitSubItemsLabel } from '@/lib/repositories/habits/habit-sub';
import { resyncHabitReminder } from '@/lib/services/habit-reminder';
import {
  applyBreakHabitReward,
  syncBreakHabitPenaltyPointsReward,
  syncBuildHabitDayPointsReward,
  syncTaskHabitPeriodPointsReward,
} from '@/lib/services/points-grant';
import {
  computeTaskPeriodGoalProgress,
  isTaskHabitPeriodGoalMet,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
} from '@/lib/repositories/habits/habit-task-period';
import { acknowledgeInboxSources } from '@/lib/repositories/notifications/notification-inbox';
import { getProjectById } from '@/lib/repositories/projects/project';
import {
  formatProjectProgressHabitsFullMessage,
  notifyProjectsProgressHabitsAfterCheckIn,
} from '@/lib/repositories/projects/project-progress-habits';
import { getTasks } from '@/lib/repositories/tasks/task';
import { taskHasBoundHabit } from '@/lib/repositories/tasks/task-habit-binding';
import { isTaskTerminalStatus } from '@/lib/repositories/tasks/task.types';

export type { HabitCheckInMetaRow, HabitKind, HabitRow };

export {
  applyBreakHabitReward,
  computeBuildExpectedGoalProgress,
  computeConsecutiveGoalMetDays,
  computeTaskPeriodGoalProgress,
  formatBuildExpectedGoalProgressUnit,
  formatBuildExpectedGoalShort,
  formatHabitReminderClock,
  formatProjectProgressHabitsFullMessage,
  habitKindLabel,
  habitSubItemsLabel,
  hasActiveSubHabits,
  isBreakHabitSucceeded,
  isBuildHabitSucceeded,
  isHabitDayGoalMet,
  isTaskHabitPeriodGoalMet,
  isTaskTerminalStatus,
  parseBreakHabitCycle,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
  parseHabitIncrementCap,
  parseHabitKind,
  parseHabitReminder,
  parseHabitRewardPoints,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
  resolveBreakCycleStartYmd,
};

export async function loadHabitById(habitId: string) {
  return getHabitById(habitId);
}

export async function loadCheckInsMapByHabitId(habitId: string) {
  return getCheckInsMapByHabitId(habitId);
}

export async function loadHabitCheckInMeta(habitId: string) {
  return listHabitCheckInMetaByHabitId(habitId);
}

export async function hasCheckInRecordForDay(habitId: string, ymd: string) {
  return hasHabitCheckInRecordForDay(habitId, ymd);
}

export async function incrementCheckInForDay(
  ...args: Parameters<typeof incrementHabitCheckInForDay>
) {
  return incrementHabitCheckInForDay(...args);
}

export async function decrementCheckInForDay(
  ...args: Parameters<typeof decrementHabitCheckInForDay>
) {
  return decrementHabitCheckInForDay(...args);
}

export async function syncBreakCompletions() {
  return syncBreakHabitCompletions();
}

export async function syncBuildCompletions() {
  return syncBuildHabitCompletions();
}

export async function tryMarkBreakCompleted(
  ...args: Parameters<typeof tryMarkBreakHabitCompleted>
) {
  return tryMarkBreakHabitCompleted(...args);
}

export async function tryMarkBuildCompleted(
  ...args: Parameters<typeof tryMarkBuildHabitCompleted>
) {
  return tryMarkBuildHabitCompleted(...args);
}

export async function syncBreakPenaltyPoints(
  ...args: Parameters<typeof syncBreakHabitPenaltyPointsReward>
) {
  return syncBreakHabitPenaltyPointsReward(...args);
}

export async function syncBuildDayPoints(
  ...args: Parameters<typeof syncBuildHabitDayPointsReward>
) {
  return syncBuildHabitDayPointsReward(...args);
}

export async function syncTaskPeriodPoints(
  ...args: Parameters<typeof syncTaskHabitPeriodPointsReward>
) {
  return syncTaskHabitPeriodPointsReward(...args);
}

export async function loadProjectById(projectId: string) {
  return getProjectById(projectId);
}

export async function loadTasks() {
  return getTasks();
}

export function habitBoundToTask(task: Parameters<typeof taskHasBoundHabit>[0], habitId: string) {
  return taskHasBoundHabit(task, habitId);
}

export async function notifyProgressHabitsAfterCheckIn(
  ...args: Parameters<typeof notifyProjectsProgressHabitsAfterCheckIn>
) {
  return notifyProjectsProgressHabitsAfterCheckIn(...args);
}

export async function syncHabitDetailFromApi(...args: Parameters<typeof syncHabitDetailDataFromApi>) {
  return syncHabitDetailDataFromApi(...args);
}

export { resyncHabitReminder };

export async function acknowledgeHabitInbox(
  ...args: Parameters<typeof acknowledgeInboxSources>
) {
  return acknowledgeInboxSources(...args);
}
