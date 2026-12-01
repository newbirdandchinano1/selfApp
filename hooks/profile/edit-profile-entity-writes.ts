/** 编辑资料页的数据写门面。页面只通过此处访问用户与体重记录仓库。 */
import {
  listWeightLogsLastNDays,
  localYmdFromDate,
  upsertWeightLog,
  type WeightLogRow,
} from '@/lib/repositories/health/weight-log';
import { getDefaultUser, updateDefaultUser } from '@/lib/repositories/users/user';

export { localYmdFromDate };
export type { WeightLogRow };

export function loadEditProfileUser() {
  return getDefaultUser();
}

export function updateEditProfileUser(...args: Parameters<typeof updateDefaultUser>) {
  return updateDefaultUser(...args);
}

export function loadEditProfileWeightLogs(days: number) {
  return listWeightLogsLastNDays(days);
}

export function recordEditProfileWeight(...args: Parameters<typeof upsertWeightLog>) {
  return upsertWeightLog(...args);
}
