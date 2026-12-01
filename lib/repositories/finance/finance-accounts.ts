/**
 * 财务账户 / 账户类型 CRUD + 余额列表 / 账户详情（3.C.1）
 * 对外仍经 `@/lib/repositories/finance/finance` 再导出。
 */

import { makeTimestampEntityId } from '@/lib/entity-id';
import { ensureLocalRowForWrite } from '@/lib/api-local-row';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { getRememberedFinanceAccountBalance } from '@/lib/finance/finance-account-balance-cache';
import {
  financeUiHintsSayAsset,
  isFinanceLiabilityAccount,
} from '@/lib/finance/finance-net-worth';
import {
  isFinanceAccountExcludedFromAggregates,
  mergeFinanceAccountExcludeFromTotalAssets,
} from '@/lib/repositories/finance/finance-account-extra';
import { getDatabase } from '../../database.native';
import type {
  CreateFinanceAccountInput,
  FinanceAccountTypeRow,
  FinanceAccountBalanceRow,
  FinanceAccountRow,
  FinanceTransactionRow,
  UpsertFinanceAccountTypeInput,
  UpdateFinanceAccountInput,
} from './finance.types';
import {
  computeLedgerBalanceFromTransactions,
  normalizeFinanceSignRule,
  resolveFinanceAccountDisplayBalance,
} from './finance-ledger';
import {
  ensureFinanceTablesSyncedFromApi,
  loadFinanceAccounts,
  readFinanceAccountsLocalVisible,
  readFinanceTransactionsLocalVisible,
  sortFinanceTransactionsDesc,
} from './finance-local';

export async function createFinanceAccount(input: CreateFinanceAccountInput) {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO finance_accounts (
      id, name, account_no, account_type, sign_rule, note,
      created_at, updated_at, sync_status, extra_data
    ) VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), 'pending_create', ?)`,
    [
      input.id,
      input.name,
      input.account_no ?? null,
      input.account_type ?? 'asset',
      input.sign_rule ?? 1,
      input.note ?? null,
      input.extra_data ?? null,
    ]
  );
  try {
    const { markApiTableDirty } = await import('@/lib/api-incremental-sync');
    markApiTableDirty('finance_accounts');
  } catch {
    // ignore
  }
}

export async function getFinanceAccounts() {
  return loadFinanceAccounts();
}

export async function getFinanceAccountsWithBalance(_opts?: { cacheOnly?: boolean }) {
  await ensureFinanceTablesSyncedFromApi({ cacheOnly: true });
  const [accounts, transactions] = await Promise.all([
    readFinanceAccountsLocalVisible(),
    readFinanceTransactionsLocalVisible(),
  ]);

  const db = await getDatabase();
  const result: FinanceAccountBalanceRow[] = [];
  for (const a of accounts) {
    const liability = isFinanceLiabilityAccount({
      sign_rule: a.sign_rule,
      account_type: a.account_type,
      extra_data: a.extra_data,
    });
    // UI 资产优先：即使 DB 被误写成 liability/-1，展示与后续规范化仍按资产
    const sign_rule: -1 | 1 = liability ? -1 : 1;
    const account_type = liability ? 'liability' : a.account_type === 'liability' ? 'asset' : a.account_type;

    const remembered = getRememberedFinanceAccountBalance(a.id);
    const ledger = computeLedgerBalanceFromTransactions(a.id, transactions);
    const balance = resolveFinanceAccountDisplayBalance({
      remembered,
      ledger,
      sign_rule,
      account_type,
      extra_data: a.extra_data,
    });
    // 负余额只在汇总层按负债口径计入（countsAsLiabilityInAggregates），禁止据此改写账户类型。
    // 本地流水常不完整，短暂负余额会把资产永久 heal 成负债，刷新后再把正余额翻成负数。

    let extraData = a.extra_data;
    // 负债上的「不计入总资产」会导致总负债漏计；清除该标记
    if (liability && isFinanceAccountExcludedFromAggregates(extraData)) {
      extraData = mergeFinanceAccountExcludeFromTotalAssets(extraData, false);
    }

    // 列一致性：已判定为负债则补齐 liability/-1；UI 明确为资产则从误标负债回滚
    const needsLiabilityHeal =
      liability &&
      (a.account_type !== 'liability' ||
        normalizeFinanceSignRule(a.sign_rule, a.account_type) !== -1 ||
        extraData !== a.extra_data);
    const needsAssetHeal =
      !liability &&
      financeUiHintsSayAsset(a.extra_data) &&
      (a.account_type === 'liability' || Number(a.sign_rule) < 0);

    if (db && (needsLiabilityHeal || needsAssetHeal)) {
      try {
        if (needsAssetHeal) {
          await db.runAsync(
            `UPDATE finance_accounts
             SET account_type = 'asset',
                 sign_rule = 1,
                 extra_data = ?,
                 updated_at = datetime('now'),
                 sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
             WHERE id = ?`,
            [extraData, a.id],
          );
        } else {
          await db.runAsync(
            `UPDATE finance_accounts
             SET account_type = 'liability',
                 sign_rule = -1,
                 extra_data = ?,
                 updated_at = datetime('now'),
                 sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
             WHERE id = ?`,
            [extraData, a.id],
          );
        }
      } catch (e) {
        if (__DEV__) console.warn('[finance] heal account type columns failed', a.id, e);
      }
    }

    result.push({
      ...a,
      account_type,
      sign_rule,
      extra_data: extraData,
      balance,
    });
  }
  return result;
}

export async function getFinanceAccountTypes(_opts?: { cacheOnly?: boolean }) {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<FinanceAccountTypeRow>(
    `SELECT * FROM finance_account_types WHERE sync_status != 'pending_delete'`,
  );
  return sortBySortOrderAsc(rows ?? []);
}

export async function upsertFinanceAccountType(input: UpsertFinanceAccountTypeInput) {
  const db = await getDatabase();
  const name = input.name.trim();
  if (!name) {
    throw new Error('finance account type name is required');
  }

  const existing = await db.getFirstAsync<FinanceAccountTypeRow>(
    `SELECT * FROM finance_account_types
     WHERE name = ?
     ORDER BY datetime(updated_at) DESC
     LIMIT 1`,
    [name]
  );

  if (existing) {
    await db.runAsync(
      `UPDATE finance_account_types
       SET is_liability = ?, updated_at = datetime('now'),
           sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
       WHERE id = ?`,
      [input.is_liability ? 1 : 0, existing.id]
    );
    return existing.id;
  }

  const id = makeTimestampEntityId('fat_', 8);
  const sortRow = await db.getFirstAsync<{ max_sort: number | null }>(
    `SELECT MAX(sort_order) AS max_sort FROM finance_account_types`
  );
  const nextSort = (sortRow?.max_sort ?? 0) + 1;
  await db.runAsync(
    `INSERT INTO finance_account_types (
      id, name, is_liability, icon_key, sort_order,
      created_at, updated_at, sync_status, extra_data
    ) VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'), 'pending_create', NULL)`,
    [id, name, input.is_liability ? 1 : 0, input.icon_key || 'savings', nextSort]
  );
  return id;
}

export async function deleteFinanceAccountTypeByName(name: string) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE finance_account_types
     SET updated_at = datetime('now'),
         sync_status = 'pending_delete'
     WHERE name = ?`,
    [name.trim()]
  );
}

export async function updateFinanceAccount(id: string, input: UpdateFinanceAccountInput) {
  const db = await getDatabase();
  const current = await ensureLocalRowForWrite<FinanceAccountRow>('finance_accounts', id);
  if (!current) return;

  await db.runAsync(
    `UPDATE finance_accounts
     SET name = ?, account_no = ?, account_type = ?, sign_rule = ?, note = ?, extra_data = ?,
         updated_at = datetime('now'),
         sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
     WHERE id = ?`,
    [
      input.name ?? current.name,
      input.account_no !== undefined ? input.account_no : current.account_no,
      input.account_type ?? current.account_type,
      input.sign_rule ?? current.sign_rule,
      input.note !== undefined ? input.note : current.note,
      input.extra_data ?? current.extra_data,
      id,
    ]
  );
  try {
    const { markApiTableDirty } = await import('@/lib/api-incremental-sync');
    markApiTableDirty('finance_accounts');
  } catch {
    // ignore
  }
}

export async function deleteFinanceAccount(id: string) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE finance_transactions
     SET updated_at = datetime('now'),
         sync_status = 'pending_delete'
     WHERE account_id = ?`,
    [id]
  );
  await db.runAsync(
    `UPDATE finance_accounts
     SET updated_at = datetime('now'), sync_status = 'pending_delete'
     WHERE id = ?`,
    [id]
  );
}

export async function loadFinanceAccountDetail(input: {
  accountId?: string;
  accountName?: string;
  forceRefresh?: boolean;
  cacheOnly?: boolean;
}): Promise<{ account: FinanceAccountBalanceRow | null; transactions: FinanceTransactionRow[] }> {
  await ensureFinanceTablesSyncedFromApi({ forceRefresh: input.forceRefresh, cacheOnly: true });

  const accounts = await readFinanceAccountsLocalVisible();
  const allTransactions = await readFinanceTransactionsLocalVisible();
  const accountName = input.accountName?.trim() ?? '';

  const target =
    (input.accountId ? accounts.find((item) => item.id === input.accountId) : null) ??
    (accountName ? accounts.find((item) => item.name === accountName) : null) ??
    null;

  if (!target) {
    return { account: null, transactions: [] };
  }

  const liability = isFinanceLiabilityAccount({
    sign_rule: target.sign_rule,
    account_type: target.account_type,
    extra_data: target.extra_data,
  });
  const sign_rule: -1 | 1 = liability ? -1 : 1;
  const account_type = liability ? 'liability' : target.account_type === 'liability' ? 'asset' : target.account_type;
  const remembered = getRememberedFinanceAccountBalance(target.id);
  const ledger = computeLedgerBalanceFromTransactions(target.id, allTransactions);
  const account: FinanceAccountBalanceRow = {
    ...target,
    account_type,
    sign_rule,
    balance: resolveFinanceAccountDisplayBalance({
      remembered,
      ledger,
      sign_rule,
      account_type,
      extra_data: target.extra_data,
    }),
  };

  const transactions = sortFinanceTransactionsDesc(
    allTransactions.filter((t) => t.account_id === target.id),
  );

  return { account, transactions };
}
