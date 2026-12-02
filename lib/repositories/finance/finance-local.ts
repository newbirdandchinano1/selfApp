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

let financeApiSyncChain: Promise<void> = Promise.resolve();

const FINANCE_SYNC_TABLES = [
  'finance_accounts',
  'finance_transactions',
  'finance_scheduled_expenses',
] as const;

/** 本地写入后推送到 REST；默认后台执行，不阻塞记账 UI。仅推财务表，避免其它脏表失败污染记账/余额校正。 */
export async function pushFinanceChangesToApi(opts?: {
  awaitSync?: boolean;
  /** awaitSync 失败时是否包装成「本地已保存但同步失败」（余额校正会自行回滚，应关掉） */
  wrapLocalSavedSyncError?: boolean;
}): Promise<void> {
  const run = async () => {
    const { markApiTableDirty } = await import('@/lib/api-incremental-sync');
    markApiTableDirty('finance_accounts');
    markApiTableDirty('finance_transactions');
    markApiTableDirty('finance_scheduled_expenses');
    const { requestPush } = await import('@/lib/sync-manager');
    await requestPush({
      awaitSync: true,
      rethrow: true,
      quiet: true,
      onlyTables: [...FINANCE_SYNC_TABLES],
    });
  };

  const task = financeApiSyncChain.then(run);
  financeApiSyncChain = task.catch(() => {});

  if (opts?.awaitSync) {
    try {
      await task;
    } catch (e) {
      if (opts.wrapLocalSavedSyncError === false) throw e;
      const detail = e instanceof Error && e.message.trim() ? e.message : '未知错误';
      throw new Error(`本地已保存，但同步到服务器失败：${detail}\n请检查网络或 API 登录状态后重试。`);
    }
    return;
  }

  void task.catch(e => {
    if (__DEV__) console.warn('[finance] 后台同步到服务器失败', e);
  });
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

