/**
 * points 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/points'`；域内禁止经本 index 互引。
 */

export type { PointsWalletRow, PointsLedgerRow } from './points.types';

export {
  POINTS_WALLET_ID,
  createPointsLedgerId,
  getPointsBalance,
  getLocalPointsBalance,
  adjustPointsBalance,
  grantPoints,
  adjustPoints,
  resetPointsBalance,
  deletePointsLedgerRecord,
  listLocalPointsLedger,
  getPointsEarnedAndSpentBetween,
  getPointsEarnedThisMonth,
} from './points';
export type { LocalPointsLedgerListResult } from './points';

export type { PointsRewardRefType } from './completion-points-grant';
export {
  applyEntityPointsReward,
  applyCompletionPointsReward,
} from './completion-points-grant';
