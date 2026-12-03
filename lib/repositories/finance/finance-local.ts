/**
 * 财务仓库本地读与推送（同目录内部 + 门面再导出）（3.C.1）
 * 对外仍经 `@/lib/repositories/finance/finance` 再导出。
 */

import { ensureLocalRowForWrite, readLocalRowForWrite } from '@/lib/api-local-row';
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import { dedupeRowsByPrimaryKey } from '@/lib/sqlite-primary-key-dedupe';
import { getDatabase } from '../../database.native';
import type { FinanceAccountRow, FinanceTransactionRow } from './finance.types';

/** 云端已确认不存在的账户 id；同会话内不再重复 GET */
const missingFinanceAccountIds = new Set<string>();

export async function getFinanceAccountById(id: string) {
  const pk = id.trim();
  if (!pk) return null;

  const local = await readLocalRowForWrite<FinanceAccountRow>('finance_accounts', pk);
  if (local) {
    missingFinanceAccountIds.delete(pk);
    return local;
  }
  if (missingFinanceAccountIds.has(pk)) return null;

  // 本地无行时再探云端并 seed；404 记负缓存并清悬空「最近使用」
  const ensured = await ensureLocalRowForWrite<FinanceAccountRow>('finance_accounts', pk);
  if (ensured) {
    missingFinanceAccountIds.delete(pk);
    return ensured;
  }
  missingFinanceAccountIds.add(pk);
  void import('@/lib/finance/finance-last-used-account')
    .then((m) => m.clearFinanceLastUsedAccountIfDeleted(pk))
    .catch(() => {});
  return null;
}

/**
 * 读路径已改走 `/api/pages/finance/*`；仓库层只读 SQLite。
 * 禁止再 `readApiTable` 全表 List。
 */
export async function ensureFinanceTablesSyncedFromApi(_opts?: {
  forceRefresh?: boolean;
  cacheOnly?: boolean;
}): Promise<void> {
  /* no-op：专用 page API 负责 REST → 本地 */
}

/** 读本地可见账户（排除 pending_delete） */
export async function readFinanceAccountsLocalVisible(): Promise<FinanceAccountRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<FinanceAccountRow>(
    `SELECT * FROM finance_accounts WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

/** 读本地可见流水（排除 pending_delete） */
export async function readFinanceTransactionsLocalVisible(): Promise<FinanceTransactionRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<FinanceTransactionRow>(
    `SELECT * FROM finance_transactions WHERE sync_status != 'pending_delete'`,
  );
  if (!rows || rows.length <= 1) return rows ?? [];
  return dedupeRowsByPrimaryKey(rows as Record<string, unknown>[], ['id']) as FinanceTransactionRow[];
}

export function sortFinanceTransactionsDesc(rows: FinanceTransactionRow[]): FinanceTransactionRow[] {
  return [...rows].sort((a, b) => {
    const u = compareDatetimeDesc(a.updated_at, b.updated_at);
    if (u !== 0) return u;
    return compareDatetimeDesc(a.happened_at, b.happened_at);
  });
}

export function isFinanceTransactionVisible(t: FinanceTransactionRow): boolean {
  const syncStatus = (t as FinanceTransactionRow & { sync_status?: string }).sync_status;
  return syncStatus !== 'pending_delete';
}

/** @deprecated P4.3：财务主写已 API-first；脏表推送退役，此 helper 为 no-op */
export async function pushFinanceChangesToApi(_opts?: {
  awaitSync?: boolean;
  /** @deprecated */
  wrapLocalSavedSyncError?: boolean;
}): Promise<void> {
  // no-op
}

export async function loadFinanceAccounts(): Promise<FinanceAccountRow[]> {
  const rows = await readFinanceAccountsLocalVisible();
  return [...rows].sort((a, b) => {
    const c = compareDatetimeDesc(a.created_at, b.created_at) * -1;
    if (c !== 0) return c;
    return compareDatetimeDesc(a.updated_at, b.updated_at);
  });
}

export async function loadFinanceTransactionsForActiveAccounts(_opts?: {
  forceRefresh?: boolean;
  cacheOnly?: boolean;
}): Promise<FinanceTransactionRow[]> {
  await ensureFinanceTablesSyncedFromApi(_opts);
  const [accounts, transactions] = await Promise.all([
    readFinanceAccountsLocalVisible(),
    readFinanceTransactionsLocalVisible(),
  ]);
  const accountIds = new Set(accounts.map(a => a.id));
  return sortFinanceTransactionsDesc(transactions.filter(t => accountIds.has(t.account_id)));
}

