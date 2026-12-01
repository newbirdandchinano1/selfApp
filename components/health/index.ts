/**
 * health / intake UI public 出口（6.B.3 / 6.C.1，归属 home 认知域）。
 * 跨域优先经 hooks/health 或 health repo；本 barrel 仅暴露可复用 Sheet/趋势块。
 */

export { RecordIntakeSheet } from './record-intake-sheet';
export type {
  ManualIntakeType,
  RecordIntakeTargets,
  RecordIntakeConfirmPayload,
  PhotoIntakeParsedPayload,
} from './record-intake-sheet';
export { IntakeAssistantSheet } from './intake-assistant-sheet';
export type { IntakeAssistantSheetProps } from './intake-assistant-sheet';
export { AdjustIntakeSheet } from './adjust-intake-sheet';
export type { AdjustIntakeSheetProps, AdjustIntakeSource } from './adjust-intake-sheet';
export { DailyWrapupSheet } from './daily-wrapup-sheet';
export type { DailyWrapupSheetProps, DailyWrapupGapContext } from './daily-wrapup-sheet';
export { HealthIntakeTrendSection } from './health-intake-trend-section';
export type { HealthIntakeTrendSectionProps } from './health-intake-trend-section';
export { HealthIntakeDeleteConfirmSheet } from './health-intake-delete-confirm-sheet';
export type { HealthIntakeDeletePreview } from './health-intake-delete-confirm-sheet';
export { HealthMetricPointsSettingsSheet } from './health-metric-points-settings-sheet';
export type {
  HealthMetricPointsSettingsSheetProps,
  HealthMetricDaySnapshot,
} from './health-metric-points-settings-sheet';
export { SuggestNextMealSheet } from './suggest-next-meal-sheet';
export type { SuggestNextMealSheetProps, SuggestNextMealGapContext } from './suggest-next-meal-sheet';
export { WeightCommentSheet } from './weight-comment-sheet';
export type { WeightCommentSheetProps, WeightCommentContext } from './weight-comment-sheet';
