/**
 * 项目进度燃料 ↔ 小习惯。
 * 存于 projects.extra_data.progress_habit_bindings（项目侧唯一的小习惯进度绑定）。
 *
 * 口径（按习惯类别，不再清一色「累计达标日 / 手填天数」）：
 * 双轨：
 * - 轨 A（有自身目标）：养成跟 expectedGoal；戒除跟 consecutiveTargetDays
 * - 轨 B（无自身目标）：用 binding.target_days + 日历达标天数（一天计 1）
 * 周期配额不纳入。习惯已删时回退 binding.target_days。
 *
 * 计入窗口：仅 since_ymd（含）之后的打卡；缺省回退项目 created_at 的本地日。
 * 零进度也出评价（ratio=0），列表应立刻显示进度条。
 *
 * 项目级 ratio = 各 binding ratio 的简单平均（天/次混绑时可比较）；full = 全部达标。
 * 满进度只通知，不自动归档。
 *
 * 3.C.4：实现拆至 *-bindings / *-evaluate / *-notify；本文件为兼容门面。
 */

export {
  PROGRESS_HABIT_BINDINGS_KEY,
  PROGRESS_HABIT_TARGET_DAYS_MIN,
  PROGRESS_HABIT_TARGET_DAYS_MAX,
  clampTargetDays,
  parseSinceYmd,
  stampProgressHabitBindingsSinceYmd,
  filterCheckInsSinceYmd,
  resolveBindingSinceYmd,
  parseProgressHabitBindings,
  projectHasProgressHabit,
  mergeProgressHabitBindingsIntoExtraData,
  mergeProgressHabitBindingsIntoExtraDataString,
  type ProjectProgressHabitBinding,
  type ProgressFuelMode,
  type ProjectProgressHabitBindingCheck,
  type ProjectProgressHabitsEvaluation,
  type ProjectProgressHabitsNotifyUpdate,
  type ProjectProgressHabitsNotifyResult,
} from './project-progress-habits-bindings';

export {
  isHabitDayCountedForProjectProgress,
  countHabitProgressGoalMetDays,
  resolveHabitNativeProgressFuel,
  snapshotProgressTargetDaysForHabit,
  resolveHabitProgressTitle,
  enrichProgressHabitsEvaluationTitles,
  buildProgressHabitsPlaceholderEvaluation,
  evaluateProjectProgressHabits,
  evaluateProjectsProgressHabitsMap,
  type HabitNativeProgressFuel,
  type HabitProgressTitleLookup,
} from './project-progress-habits-evaluate';

export {
  formatProjectProgressHabitsFullMessage,
  notifyProjectsProgressHabitsAfterCheckIn,
  clearProjectProgressHabitsFullCache,
  isHabitEligibleForProjectProgress,
  filterHabitsForProjectProgressPicker,
  validateProgressHabitBindingsForSave,
  formatProjectProgressHabitsRemainMessage,
  type ProgressHabitBindingsSaveValidation,
} from './project-progress-habits-notify';

