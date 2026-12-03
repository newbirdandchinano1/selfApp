/**
 * 财务账户 / 账户类型 CRUD + 余额列表 / 账户详情（3.C.1）
 * 写路径：服务器优先（通用 `/api/app/data/*` + hydrate）。
 * 对外仍经 `@/lib/repositories/finance/finance` 再导出。
 */

import { makeTimestampEntityId } from '@/lib/entity-id';
import { readLocalRowForWrite, requireLocalRowForWrite } from '@/lib/api-local-row';
import { formatWallClockDatetimeLocal } from '@/lib/api-mysql-datetime';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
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

function sqlLocalNow(): string {
  return formatWallClockDatetimeLocal();
}

export async function createFinanceAccount(input: CreateFinanceAccountInput) {
  const existing = await readLocalRowForWrite<FinanceAccountRow>('finance_accounts', input.id);
  if (existing) return;

  const nowLocal = sqlLocalNow();
  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id: input.id,
    name: input.name,
    account_no: input.account_no ?? null,
    account_type: input.account_type ?? 'asset',
    sign_rule: input.sign_rule ?? 1,
    note: input.note ?? null,
    extra_data: input.extra_data ?? null,
    created_at: nowLocal,
    updated_at: nowLocal,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('finance_accounts', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('finance_accounts', input.id, payload);
    }
    assertCrudRowPersisted(serverRow, '财务账户');
    await hydrateLocalFromServerRow('finance_accounts', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('财务账户', e);
  }
  invalidateInflightApiTableFetch('finance_accounts');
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
        // 读路径本地纠偏：不翻 pending，避免打开财务页就造 Outbox 债
        if (needsAssetHeal) {
          await db.runAsync(
            `UPDATE finance_accounts
             SET account_type = 'asset',
                 sign_rule = 1,
                 extra_data = ?,
                 updated_at = datetime('now')
             WHERE id = ?`,
            [extraData, a.id],
          );
        } else {
          await db.runAsync(
            `UPDATE finance_accounts
             SET account_type = 'liability',
                 sign_rule = -1,
                 extra_data = ?,
                 updated_at = datetime('now')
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
  if (!db) throw new Error('本地数据库不可用，无法保存账户类型');
  const name = input.name.trim();
  if (!name) {
    throw new Error('finance account type name is required');
  }

  const existing = await db.getFirstAsync<FinanceAccountTypeRow>(
    `SELECT * FROM finance_account_types
     WHERE name = ?
     ORDER BY datetime(updated_at) DESC
     LIMIT 1`,
    [name],
  );

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const nowLocal = sqlLocalNow();
  const isLiability = input.is_liability ? 1 : 0;

  try {
    await ensureApiLoggedIn();
    if (existing) {
      const payload = attachPushOccFields({
        id: existing.id,
        name: existing.name,
        is_liability: isLiability,
        icon_key: input.icon_key || existing.icon_key || 'savings',
        sort_order: existing.sort_order,
        created_at: existing.created_at,
        updated_at: nowLocal,
        expected_rev: Number((existing as { server_rev?: number | null }).server_rev ?? 0) || 0,
      });
      delete payload.sync_status;
      let serverRow: Record<string, unknown>;
      const neverSynced = existing.sync_status === 'pending_create';
      if (neverSynced) {
        try {
          serverRow = await apiCreateRecord<Record<string, unknown>>('finance_account_types', payload);
        } catch (createErr) {
          if (!isDuplicateRecordApiError(createErr)) throw createErr;
          serverRow = await apiUpdateRecord<Record<string, unknown>>(
            'finance_account_types',
            existing.id,
            payload,
          );
        }
      } else {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'finance_account_types',
          existing.id,
          payload,
        );
      }
      assertCrudRowPersisted(serverRow, '账户类型');
      await hydrateLocalFromServerRow('finance_account_types', serverRow);
      invalidateInflightApiTableFetch('finance_account_types');
      return existing.id;
    }

    const id = makeTimestampEntityId('fat_', 8);
    const sortRow = await db.getFirstAsync<{ max_sort: number | null }>(
      `SELECT MAX(sort_order) AS max_sort FROM finance_account_types`,
    );
    const nextSort = (sortRow?.max_sort ?? 0) + 1;
    const payload = attachPushOccFields({
      id,
      name,
      is_liability: isLiability,
      icon_key: input.icon_key || 'savings',
      sort_order: nextSort,
      created_at: nowLocal,
      updated_at: nowLocal,
      extra_data: null,
    });
    delete payload.sync_status;
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('finance_account_types', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('finance_account_types', id, payload);
    }
    assertCrudRowPersisted(serverRow, '账户类型');
    await hydrateLocalFromServerRow('finance_account_types', serverRow);
    invalidateInflightApiTableFetch('finance_account_types');
    return id;
  } catch (e) {
    throw formatServerFirstWriteError('账户类型', e);
  }
}

export async function deleteFinanceAccountTypeByName(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库不可用，无法删除账户类型');
  const rows =
    (await db.getAllAsync<{ id: string; sync_status: string | null }>(
      `SELECT id, sync_status FROM finance_account_types WHERE name = ?`,
      [trimmed],
    )) ?? [];
  if (rows.length === 0) return;

  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
  try {
    await ensureApiLoggedIn();
    for (const row of rows) {
      if (row.sync_status === 'pending_create') continue;
      try {
        await apiDeleteRecord('finance_account_types', row.id);
      } catch (e) {
        if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
        throw e;
      }
    }
  } catch (e) {
    throw formatServerFirstWriteError('账户类型删除', e);
  }
  await db.runAsync(`DELETE FROM finance_account_types WHERE name = ?`, [trimmed]);
  invalidateInflightApiTableFetch('finance_account_types');
}

export async function updateFinanceAccount(id: string, input: UpdateFinanceAccountInput) {
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库不可用，无法保存账户');
  const current = await requireLocalRowForWrite<FinanceAccountRow>('finance_accounts', id, '财务账户');
  const nowLocal = sqlLocalNow();
  const next = {
    name: input.name ?? current.name,
    account_no: input.account_no !== undefined ? input.account_no : current.account_no,
    account_type: input.account_type ?? current.account_type,
    sign_rule: input.sign_rule ?? current.sign_rule,
    note: input.note !== undefined ? input.note : current.note,
    extra_data: input.extra_data !== undefined ? input.extra_data : current.extra_data,
  };

  const {
    ensureApiLoggedIn,
    apiUpdateRecord,
    apiCreateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM finance_accounts WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    ...next,
    created_at: current.created_at,
    updated_at: nowLocal,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('finance_accounts', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('finance_accounts', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('finance_accounts', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('finance_accounts', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '财务账户');
    await hydrateLocalFromServerRow('finance_accounts', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('财务账户', e);
  }
  invalidateInflightApiTableFetch('finance_accounts');
}

export async function deleteFinanceAccount(id: string) {
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库不可用，无法删除账户');
  const current = await readLocalRowForWrite<FinanceAccountRow>('finance_accounts', id);
  if (!current) return;

  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
  const { appDomainDeleteRecord } = await import('@/lib/api-app-domain');

  try {
    await ensureApiLoggedIn();

    // 无级联：先删该账户流水（pages 专用写）与定时支出，再删账户
    const txns =
      (await db.getAllAsync<{ id: string; sync_status: string | null }>(
        `SELECT id, sync_status FROM finance_transactions WHERE account_id = ?`,
        [id],
      )) ?? [];
    for (const row of txns) {
      if (row.sync_status === 'pending_create') continue;
      try {
        await appDomainDeleteRecord('finance_transactions', row.id);
      } catch (e) {
        if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
        throw e;
      }
    }

    let scheduled: { id: string; sync_status: string | null }[] = [];
    try {
      scheduled =
        (await db.getAllAsync<{ id: string; sync_status: string | null }>(
          `SELECT id, sync_status FROM finance_scheduled_expenses WHERE account_id = ?`,
          [id],
        )) ?? [];
    } catch {
      /* 旧库可能无表 */
    }
    for (const row of scheduled) {
      if (row.sync_status === 'pending_create') continue;
      try {
        await apiDeleteRecord('finance_scheduled_expenses', row.id);
      } catch (e) {
        if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
        throw e;
      }
    }

    if (current.sync_status !== 'pending_create') {
      try {
        await apiDeleteRecord('finance_accounts', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    }
  } catch (e) {
    throw formatServerFirstWriteError('财务账户删除', e);
  }

  try {
    await db.runAsync(`DELETE FROM finance_scheduled_expenses WHERE account_id = ?`, [id]);
  } catch {
    /* ignore */
  }
  await db.runAsync(`DELETE FROM finance_transactions WHERE account_id = ?`, [id]);
  await db.runAsync(`DELETE FROM finance_accounts WHERE id = ?`, [id]);
  invalidateInflightApiTableFetch('finance_accounts');
  invalidateInflightApiTableFetch('finance_transactions');
  invalidateInflightApiTableFetch('finance_scheduled_expenses');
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
