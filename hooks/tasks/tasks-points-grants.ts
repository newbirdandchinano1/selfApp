/**
 * 兼容再导出：实现已下沉 lib/services/points-grant（2.H.2）。
 * 新代码请直接 import '@/lib/services/points-grant'。
 */
export {
  applyBreakHabitRewardSafe,
  grantHabitCheckInPointsSafe,
  grantProjectCompletionPointsSafe,
  grantTaskCompletionPointsSafe,
  syncBreakHabitPenaltyPointsSafe,
  syncBuildHabitDayPointsSafe,
  syncTaskHabitPeriodPointsSafe,
} from '@/lib/services/points-grant';
