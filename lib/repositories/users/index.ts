/**
 * users 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/users'`；域内禁止经本 index 互引。
 */

export type { UserRow, UpdateDefaultUserInput } from './user.types';

export {
  deriveRestDaysFromWorkoutDays,
  computeAgeFromBirthdayIso,
  subscribeDefaultUserUpdates,
  getDefaultUser,
  updateDefaultUser,
} from './user';
