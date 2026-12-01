/**
 * 财务页 API 灌库助手（3.B.2）：余额规范化、账户/分类/类型/定期支出/流水 sync。
 * 供同目录 finance-page-api-* 内部使用；禁止 UI 文案/组件状态。
 */
import { asRecordArray, upsertPageRows } from '@/lib/page-api-fetch';
import { withApiTableSyncLock } from '@/lib/api-read';
import { syncApiReadResultToLocal } from '@/lib/api-read-local-sync';
import {
  getRememberedFinanceAccountBalance,
  rememberFinanceAccountBalances,
} from '@/lib/finance/finance-account-balance-cache';
import {
  isFinanceLiabilityAccount,
  normalizeFinanceAccountLedgerBalance,
} from '@/lib/finance/finance-net-worth';
import { normalizeFinanceSignRule } from '@/lib/repositories/finance/finance';
import { getDatabase } from '@/lib/database';
import type {
  FinanceAccountBalanceRow,
  FinanceAccountTypeRow,
  FinanceFlowCategoryRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';

export function asBalanceRows(raw: unknown): FinanceAccountBalanceRow[] {
  return asRecordArray(raw).map((row) => {
    const rawBalance = typeof row.balance === 'number' && Number.isFinite(row.balance) ? row.balance : 0;
    const base = row as FinanceAccountBalanceRow;
    const liability = isFinanceLiabilityAccount(base);
    const sign_rule: -1 | 1 = liability ? -1 : normalizeFinanceSignRule(base.sign_rule, base.account_type);
    const account_type = liability ? 'liability' : base.account_type;
    return {
      ...base,
      account_type,
      sign_rule,
      balance: normalizeFinanceAccountLedgerBalance(
        { sign_rule, account_type, extra_data: base.extra_data },
        rawBalance,
      ),
    };
  });
}

/**
 * 仅缓存 API 明确下发的 balance；缺字段时勿当成 0 写入。
 * 账户若仍有未推上云的本地流水，保留已有 remembered（含记账 delta），避免详情/home 用旧服务端余额盖掉。
 */
export async function rememberExplicitApiAccountBalances(raw: unknown): Promise<void> {
  const records = asRecordArray(raw).filter(
    (row) => typeof row.balance === 'number' && Number.isFinite(row.balance),
  );
  if (records.length === 0) return;

  const db = await getDatabase();
  const accepted: Record<string, unknown>[] = [];
  for (const row of records) {
    const id = String(row.id ?? '').trim();
    if (!id) continue;
    if (db) {
      const pending = await db.getFirstAsync<{ id: string }>(
        `SELECT id FROM finance_transactions
         WHERE account_id = ?
           AND sync_status IN ('pending_create', 'pending_update', 'pending_delete')
         LIMIT 1`,
        [id],
      );
      if (pending && getRememberedFinanceAccountBalance(id) != null) {
        continue;
      }
    }
    accepted.push(row);
  }
  if (accepted.length === 0) return;
  rememberFinanceAccountBalances(asBalanceRows(accepted));
}

export function asTxnRows(raw: unknown): FinanceTransactionRow[] {
  return asRecordArray(raw) as FinanceTransactionRow[];
}

export async function upsertFinanceRows(table: string, rows: Record<string, unknown>[]): Promise<void> {
  await upsertPageRows(table, rows);
}

export async function syncAccountsWithBalance(raw: unknown): Promise<FinanceAccountBalanceRow[]> {
  // 先写入服务端余额缓存，再灌库；最终以本地全量账户+规范化负债余额为准返回
  await rememberExplicitApiAccountBalances(raw);
  await upsertFinanceRows(
    'finance_accounts',
    asRecordArray(raw).map((row) => {
      const copy = { ...row };
      delete copy.balance;
      return copy;
    }),
  );
  const { getFinanceAccountsWithBalance } = await import('@/lib/repositories/finance/finance');
  const localAccounts = await getFinanceAccountsWithBalance({ cacheOnly: true });
  rememberFinanceAccountBalances(localAccounts);
  return localAccounts;
}

export async function syncCategories(raw: unknown): Promise<FinanceFlowCategoryRow[]> {
  const categories = asRecordArray(raw) as FinanceFlowCategoryRow[];
  await upsertFinanceRows('finance_flow_categories', categories as Record<string, unknown>[]);
  return categories;
}

export async function syncAccountTypes(raw: unknown): Promise<FinanceAccountTypeRow[]> {
  const types = asRecordArray(raw) as FinanceAccountTypeRow[];
  await upsertFinanceRows('finance_account_types', types as Record<string, unknown>[]);
  return types;
}

export async function syncScheduledExpenses(raw: unknown): Promise<void> {
  // 旧后端无该字段时跳过，避免误清空本地
  if (raw === undefined) return;
  const rows = asRecordArray(raw);
  await withApiTableSyncLock('finance_scheduled_expenses', async () => {
    await syncApiReadResultToLocal('finance_scheduled_expenses', rows, { reconcileSnapshot: true });
  });
}

export async function syncTransactions(raw: unknown): Promise<FinanceTransactionRow[]> {
  const txns = asTxnRows(raw);
  await upsertFinanceRows('finance_transactions', txns as Record<string, unknown>[]);
  return txns;
}
