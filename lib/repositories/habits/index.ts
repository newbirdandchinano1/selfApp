/**
 * habits 域公共出口（3.C.3）。
 *
 * 域内实现按职责拆文件；业务层优先 `from '@/lib/repositories/habits'`。
 * 域内互引须相对路径（`./habit-*`），禁止经本 index 回环。
 * 点检：node scripts/check-repositories-habits-projects.mjs
 * 说明：HABITS.md
 */

export type { HabitRow, CreateHabitInput, UpdateHabitInput } from './habit.types';
export {
  createHabit,
  getHabitById,
  getHabits,
  getHabitsByContext,
  updateHabit,
  deleteHabit,
} from './habit';

export type { HabitContextRow } from './habit-context.types';
export {
  getHabitContexts,
  createHabitContext,
  deleteHabitContexts,
  renameHabitContext,
  updateHabitContextsSortOrder,
} from './habit-context';

export type { HabitKind } from './habit-kind';
export {
  DEFAULT_HABIT_KIND,
  parseHabitKind,
  habitKindLabel,
  habitKindBadgeLabel,
} from './habit-kind';

export type {
  BuildHabitExpectedGoalType,
  BuildHabitExpectedGoal,
  HabitQuantifyMeta,
  BreakHabitDayContext,
  BreakHabitDayUiState,
} from './habit-goal';
export {
  parseBuildHabitExpectedGoal,
  normalizeBuildHabitExpectedGoal,
  formatBuildExpectedGoalProgressUnit,
  formatBuildExpectedGoalShort,
  countBuildAchievedDays,
  computeTotalCheckInCount,
  computeBuildExpectedGoalProgress,
  parseHabitDailyGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitQuantifyMeta,
  isBreakHabitOverDailyGoal,
  isHabitDayGoalMet,
  resolveBreakHabitDayUiState,
  isBreakHabitDayCompleted,
  isHabitDayDisplayCompleted,
  getBreakHabitDayUiState,
  breakSlipBorderStrength,
  breakSlipBorderColor,
  breakSlipBadgeColor,
  buildProgressBorderStrength,
  buildProgressBorderColor,
  buildProgressBadgeColor,
  parseHabitIncrementCap,
  computeConsecutiveGoalMetDays,
  parseHabitDailyGoalMax,
} from './habit-goal';

export type {
  HabitCheckInMetaRow,
  IncrementTodayHabitCheckInResult,
  HabitCheckInListStat,
} from './habit-check-in';
export {
  habitCheckInRowId,
  pushHabitCheckInChangesToApi,
  getCheckInsMapByHabitId,
  listHabitCheckInMetaByHabitId,
  upsertHabitDayCount,
  confirmBreakHabitDayClean,
  hasHabitCheckInRecordForDay,
  getHabitDayRecordFlagsForYmd,
  incrementTodayHabitCheckIn,
  incrementHabitCheckInForDay,
  getHabitCheckInDbCountForDay,
  decrementHabitCheckInForDay,
  decrementTodayHabitCheckIn,
  loadHabitCheckInPageData,
  getTodayHabitCountsMap,
  getAllHabitCheckInsMaps,
  getHabitCheckInListStats,
  getHabitCheckInWeekMeta,
  getHabitCheckInCountsByDateRange,
} from './habit-check-in';

export type { HabitSubItem, HabitSubHabitsMeta } from './habit-sub';
export {
  parseHabitSubHabitsMeta,
  hasActiveSubHabits,
  habitSubItemsLabel,
  createHabitSubItemId,
  getSubHabitDoneMapForYmd,
  countSubHabitsCompletedForYmd,
  areAllSubHabitsCompletedForYmd,
  mergeSubHabitsIntoExtraData,
  toggleSubHabitCheckIn,
} from './habit-sub';

export type { TaskRepeatPeriod, TaskHabitTasksViewState } from './habit-task-period';
export {
  TASK_REPEAT_PERIODS,
  DEFAULT_TASK_REPEAT_PERIOD,
  parseTaskRepeatPeriod,
  getTaskPeriodRange,
  computeTaskPeriodGoalProgress,
  parseTaskHabitExpectedGoal,
  isTaskHabitPeriodGoalMet,
  hasLocalCheckInsInTaskPeriod,
  getTaskHabitTasksViewState,
  formatTaskPeriodGoalLabel,
  countTaskHabitPeriodCompletions,
  getTaskExpectedGoalTypeOptions,
  getTaskExpectedGoalMaxValue,
  normalizeTaskExpectedGoal,
  describeTaskExpectedGoalConstraints,
} from './habit-task-period';

export type { BuildNDaysTab } from './habit-build-n-days-period';
export {
  parseBuildNDaysQuota,
  getBuildNDaysPeriodRange,
  computeBuildNDaysPeriodProgress,
  isBuildNDaysPeriodHiddenOnViewDay,
} from './habit-build-n-days-period';

export type { BuildHabitCycleMeta } from './habit-build-success';
export {
  parseBuildHabitCycle,
  isBuildHabitSucceeded,
  mergeBuildHabitCycleExtra,
  tryMarkBuildHabitCompleted,
  syncBuildHabitCompletions,
  scheduleSyncBuildHabitCompletions,
  clearBuildHabitCompletion,
} from './habit-build-success';

export type { BreakHabitCycleMeta } from './habit-break-success';
export {
  parseBreakHabitCycle,
  isBreakHabitSucceeded,
  mergeBreakHabitCycleExtra,
  resolveBreakCycleStartYmd,
  ensureBreakHabitCycleExtra,
  computeActiveBreakStreak,
  tryMarkBreakHabitCompleted,
  syncBreakHabitCompletions,
  scheduleSyncBreakHabitCompletions,
  restartBreakHabit,
} from './habit-break-success';

export {
  getHabitSkippedDates,
  isHabitSkippedOn,
  mergeHabitSkippedOn,
  removeHabitSkippedOn,
} from './habit-skip';

export { isHabitShelved, mergeHabitShelved } from './habit-shelve';

export type { HabitExecutionTime, HabitExecutionTimeWrite } from './habit-execution-time';
export {
  wallHmToHabitLogicalMinutes,
  habitLogicalMinutesToWallHm,
  normalizeHabitExecutionRange,
  parseHabitExecutionTime,
  habitHasTimedExecution,
  formatHabitExecutionTimeLabel,
  formatHabitExecutionHmLabel,
  mergeHabitExecutionTimeIntoExtraData,
} from './habit-execution-time';

export type {
  HabitReminderIntensity,
  ParsedHabitReminder,
  HabitReminderWrite,
} from './habit-reminder-meta';
export {
  DEFAULT_HABIT_EVENING_WRAP_HOUR,
  DEFAULT_HABIT_EVENING_WRAP_MINUTE,
  parseHabitReminder,
  formatHabitReminderClock,
  habitReminderIntensityLabel,
  mergeHabitReminderIntoExtraData,
} from './habit-reminder-meta';

export {
  normalizeHabitRewardPoints,
  parseHabitRewardPoints,
} from './habit-reward-points';

export {
  parseBreakHabitReward,
  applyHabitCheckInPointsReward,
  syncBuildHabitDayPointsReward,
  applyHabitGoalPointsReward,
  applyBreakHabitReward,
  syncBreakHabitPenaltyPointsReward,
  syncTaskHabitPeriodPointsReward,
  applyTaskCompletionPointsReward,
  applyProjectCompletionPointsReward,
} from './habit-points-grant';
