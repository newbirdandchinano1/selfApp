/**
 * 积分流水页数据门面（1.G.7）。
 * Screen 经此拉流水与删除回退，不再直连 repository / api-app-domain。
 */
import {
  appPointsListLedger,
  type AppPointsLedgerItem,
} from '@/lib/api-app-domain';
import { deletePointsLedgerRecord } from '@/lib/repositories/points/points';

export type { AppPointsLedgerItem };

export async function loadPointsLedgerPage(
  ...args: Parameters<typeof appPointsListLedger>
) {
  return appPointsListLedger(...args);
}

export async function deletePointsLedgerEntry(
  ...args: Parameters<typeof deletePointsLedgerRecord>
) {
  return deletePointsLedgerRecord(...args);
}
