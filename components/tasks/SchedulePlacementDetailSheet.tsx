/**
 * 格内详情 · 完成确认 — 实现已拆到 ./schedule-placement-detail-sheet/；对外路径不变。
 */
export type {
  ScheduleSubjectInfo,
  ScheduleDetailSurface,
  ScheduleVirtualSlot,
  SchedulePlacementDetailSheetProps,
} from './schedule-placement-detail-sheet/types';
export { buildAcceptance } from './schedule-placement-detail-sheet/helpers';
export { SchedulePlacementDetailSheet } from './schedule-placement-detail-sheet/SchedulePlacementDetailSheet';
