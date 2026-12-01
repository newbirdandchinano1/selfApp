/**
 * health 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/health'`；域内禁止经本 index 互引。
 */

export type {
  HealthRecordRow,
  CreateHealthRecordInput,
  UpdateHealthRecordInput,
  HealthIntakeDayTotals,
} from './health.types';

export type { HomeHealthSlice } from './health';
export {
  createHealthRecord,
  getHealthRecordById,
  getHealthRecordsByUserId,
  getHealthRecordsLast7Days,
  getLatestHealthRecordForUserOnDate,
  getHealthRecordsForUserOnDate,
  getHealthDayMetricsForUser,
  getHealthIntakeTotalsForUserOnDate,
  fetchUserHomeHealthSlice,
  buildUserHealthCalendarSnapshot,
  updateHealthRecord,
  deleteHealthRecord,
} from './health';

export type { WeightLogRow } from './weight-log';
export {
  localYmdFromDate,
  ensureWeightLogsTable,
  upsertWeightLog,
  listWeightLogsBetween,
  listWeightLogsLastNDays,
  getLatestWeightLog,
} from './weight-log';

export type { HealthMetricPercents } from './health-metric-points-grant';
export { syncHealthMetricPointsForDay } from './health-metric-points-grant';
