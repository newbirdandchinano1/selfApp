/**
 * 健康记录域数据门面（1.G.8）。
 * health-analysis / intake-history / intake-record-detail 经此读写，
 * 不再直连 health / weight-log / users repository。
 */
import {
  deleteHealthRecord,
  getHealthRecordById,
  getHealthRecordsByUserId,
  getHealthRecordsForUserOnDate,
  getHealthRecordsLast7Days,
  updateHealthRecord,
} from '@/lib/repositories/health/health';
import { listWeightLogsLastNDays } from '@/lib/repositories/health/weight-log';
import { getDefaultUser } from '@/lib/repositories/users/user';

export {
  deleteHealthRecord,
  getDefaultUser,
  getHealthRecordById,
  getHealthRecordsByUserId,
  getHealthRecordsForUserOnDate,
  getHealthRecordsLast7Days,
  listWeightLogsLastNDays,
  updateHealthRecord,
};
