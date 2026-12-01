/**
 * schedule 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/schedule'`；域内禁止经本 index 互引。
 */

export {
  createSchedulePlacementId,
  hasLocalScheduleAxisSetting,
  getScheduleAxisSettings,
  saveScheduleAxisSettingsLocal,
  getWeekAxisSnapshot,
  upsertWeekAxisSnapshot,
  listPlacementsForWeek,
  listPlacementsForEditableWeeks,
  listOrphanedPlacements,
  getPlacementById,
  insertPlacement,
  upsertPlacementFromRemote,
  updatePlacementSlots,
  softDeletePlacement,
  markPlacementSynced,
  markPlacementDeletedRemote,
  listPendingSchedulePlacements,
  listPlacementsMissingStoredMinutes,
  applyPlacementMinutesBackfillBatch,
  softDeletePlacementsForWeek,
  countSubjectPlacementsOnDay,
  listSubjectPlacementsOnDay,
  ensureScheduleTables,
  DEFAULT_SCHEDULE_AXIS,
} from './schedule-store';
