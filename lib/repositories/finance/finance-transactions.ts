/**
 * 财务流水 CRUD / 转账 / 余额校正（3.C.1）
 * 写路径：服务器优先（`/api/app/pages/finance/transactions` + hydrate）。
 * 对外仍经 `@/lib/repositories/finance/finance` 再导出。
 */

import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  ensureLocalRowForWrite,
  readLocalRowForWrite,
} from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch, readApiRecord } from '@/lib/api-read';
import { ymdFromDatetime } from '@/lib/api-read-helpers';
import { formatFinanceHappenedAt } from '@/lib/api-mysql-datetime';
import { applyFinanceAccountBalanceDelta } from '@/lib/finance/finance-account-balance-cache';
import { isFinanceLiabilityAccount } from '@/lib/finance/finance-net-worth';
import { rememberFinanceLastUsedAccount } from '@/lib/finance/finance-last-used-account';
import { getDatabase } from '../../database.native';
import {
  buildFinanceTransferFeeTxnExtra,
  buildFinanceTransferTxnExtra,
  FINANCE_TXN_EXTRA_BALANCE_CORRECTION_REASON,
  FINANCE_TXN_EXTRA_EXCLUDE_FROM_BUDGET,
} from './finance-transaction-extra';
import type {
  CreateFinanceTransactionInput,
  CreateFinanceTransferInput,
  FinanceTransactionRow,
  UpdateFinanceTransactionInput,
} from './finance.types';
import {
  assertFinanceBalanceWithinSignRule,
  assertTransactionAmountSign,
  computeTransactionLedgerEffect,
  countFinanceAccountLedgerTransactions,
  financeSignedAmountForSave,
  getFinanceAccountComputedBalance,
  normalizeFinanceSignRule,
  resolveFinanceAccountLedgerBalance,
} from './finance-ledger';
import {
  getFinanceAccountById,
  loadFinanceTransactionsForActiveAccounts,
} from './finance-local';

async function postFinanceTransactionServerFirst(
  input: CreateFinanceTransactionInput,
  opts?: { skipBalanceCheck?: boolean },
): Promise<Record<string, unknown>> {
  const {
    ensureApiLoggedIn,
  } = await import('@/lib/api-client');
  const { appDomainCreateRecord } = await import('@/lib/api-app-domain');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id: input.id,
    name: input.name,
    happened_at: input.happened_at,
    account_id: input.account_id,
    ai_comment: input.ai_comment ?? null,
    transaction_type: input.transaction_type ?? 'expense',
    flow_category_id: input.flow_category_id ?? null,
    amount: input.amount,
    note: input.note ?? null,
    extra_data: input.extra_data ?? null,
    ...(opts?.skipBalanceCheck ? { skip_balance_check: true } : {}),
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    const serverRow = await appDomainCreateRecord<Record<string, unknown>>(
      'finance_transactions',
      payload,
    );
    assertCrudRowPersisted(serverRow, '财务流水');
    await hydrateLocalFromServerRow('finance_transactions', serverRow);
    return serverRow;
  } catch (e) {
    throw formatServerFirstWriteError('财务流水', e);
  }
}

export async function createFinanceTransaction(
  input: CreateFinanceTransactionInput,
  opts?: {
    skipBalanceRecheck?: boolean;
  },
) {
  await assertTransactionAmountSign(input.account_id, input.amount);
  if (!opts?.skipBalanceRecheck) {
    const account = await getFinanceAccountById(input.account_id);
    if (!account) {
      throw new Error('账户不存在，请返回列表刷新后重试');
    }
    const signRule = normalizeFinanceSignRule(account.sign_rule, account.account_type);
    const [curBalance, txnCount] = await Promise.all([
      resolveFinanceAccountLedgerBalance(input.account_id),
      countFinanceAccountLedgerTransactions(input.account_id),
    ]);
    const delta = computeTransactionLedgerEffect(
      input.transaction_type ?? 'expense',
      input.amount,
      input.extra_data ?? null,
    );
    assertFinanceBalanceWithinSignRule(signRule, curBalance + delta, {
      accountName: account.name,
      delta,
      ledgerBalance: curBalance,
      txnCount,
    });
  }

  await postFinanceTransactionServerFirst(input);
  invalidateInflightApiTableFetch('finance_transactions');
  applyFinanceAccountBalanceDelta(
    input.account_id,
    computeTransactionLedgerEffect(
      input.transaction_type ?? 'expense',
      input.amount,
      input.extra_data ?? null,
    ),
  );

  const txnType = input.transaction_type ?? 'expense';
  if (txnType === 'expense' || txnType === 'income') {
    let skipRemember = false;
    if (input.extra_data) {
      try {
        const extra = JSON.parse(input.extra_data) as unknown;
        if (extra && typeof extra === 'object' && (extra as { reason?: unknown }).reason === 'initial_balance') {
          skipRemember = true;
        }
      } catch {
        /* ignore */
      }
    }
    if (!skipRemember) {
      void rememberFinanceLastUsedAccount(input.account_id);
    }
  }
}

function buildFinanceTransferLegNames(input: {
  fromAccountName: string;
  toAccountName: string;
  fromIsLiability: boolean;
  toIsLiability: boolean;
}): { outName: string; inName: string } {
  // 资产 → 负债：还款（扣款账户减少资产，负债欠款减少）
  if (!input.fromIsLiability && input.toIsLiability) {
    return {
      outName: `还款至「${input.toAccountName}」`,
      inName: `还款自「${input.fromAccountName}」`,
    };
  }
  // 负债 → 资产：从负债取用/透支转入资产
  if (input.fromIsLiability && !input.toIsLiability) {
    return {
      outName: `取款至「${input.toAccountName}」`,
      inName: `取自「${input.fromAccountName}」`,
    };
  }
  return {
    outName: `转至「${input.toAccountName}」`,
    inName: `转自「${input.fromAccountName}」`,
  };
}

/**
 * 原子创建转账双流水（转出 leg=out + 转入 leg=in）。
 * 支持资产↔资产、资产→负债（还款）、负债→资产（取款/透支）。
 * 可选手续费从转账金额中扣除：双腿记净额，手续费另记扣款账户支出。
 * 例：转 2、手续费 1 → 扣款 -2（转出 1 + 支出 1），入账 +1。
 * 入库 amount 按账户符号规则：资产为正、负债为负；账本效应仍由 transfer_leg 决定。
 */
export async function createFinanceTransferTransactions(input: CreateFinanceTransferInput): Promise<void> {
  const absAmount = Math.abs(input.amount);
  if (!Number.isFinite(absAmount) || absAmount <= 0) {
    throw new Error('finance transfer amount must be greater than 0');
  }

  const feeRaw = input.feeAmount ?? 0;
  const absFee = Number.isFinite(feeRaw) ? Math.abs(feeRaw) : 0;
  const hasFee = absFee > 0;
  if (hasFee && !input.idFee) {
    throw new Error('finance transfer fee id is required when feeAmount > 0');
  }
  if (hasFee && absFee >= absAmount) {
    throw new Error('finance transfer fee must be less than transfer amount');
  }
  const netAmount = absAmount - absFee;

  const fromAccount = await getFinanceAccountById(input.fromAccountId);
  const toAccount = await getFinanceAccountById(input.toAccountId);
  if (!fromAccount || !toAccount) {
    throw new Error('账户不存在，请返回列表刷新后重试');
  }

  const fromIsLiability = isFinanceLiabilityAccount(fromAccount);
  const toIsLiability = isFinanceLiabilityAccount(toAccount);
  const signedNetFrom = financeSignedAmountForSave(
    fromAccount.sign_rule,
    fromAccount.account_type,
    netAmount,
  );
  const signedNetTo = financeSignedAmountForSave(toAccount.sign_rule, toAccount.account_type, netAmount);
  const signedFee = hasFee
    ? financeSignedAmountForSave(fromAccount.sign_rule, fromAccount.account_type, absFee)
    : 0;
  const { outName, inName } = buildFinanceTransferLegNames({
    fromAccountName: input.fromAccountName,
    toAccountName: input.toAccountName,
    fromIsLiability,
    toIsLiability,
  });

  const extraOut = buildFinanceTransferTxnExtra({
    groupId: input.groupId,
    leg: 'out',
    counterpartyAccountId: input.toAccountId,
    counterpartyAccountName: input.toAccountName,
  });
  const extraIn = buildFinanceTransferTxnExtra({
    groupId: input.groupId,
    leg: 'in',
    counterpartyAccountId: input.fromAccountId,
    counterpartyAccountName: input.fromAccountName,
  });
  const extraFee = hasFee
    ? buildFinanceTransferFeeTxnExtra({
        groupId: input.groupId,
        counterpartyAccountId: input.toAccountId,
        counterpartyAccountName: input.toAccountName,
      })
    : null;

  await assertTransactionAmountSign(input.fromAccountId, signedNetFrom);
  await assertTransactionAmountSign(input.toAccountId, signedNetTo);
  if (hasFee) {
    await assertTransactionAmountSign(input.fromAccountId, signedFee);
  }

  const note = input.note ?? null;
  const createdIds: string[] = [];
  const { appDomainDeleteRecord } = await import('@/lib/api-app-domain');
  const { ApiRequestError } = await import('@/lib/api-client');

  const rollbackCreated = async () => {
    for (const createdId of [...createdIds].reverse()) {
      try {
        await appDomainDeleteRecord('finance_transactions', createdId);
      } catch (e) {
        if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
        if (__DEV__) console.warn('[finance] 转账回滚删除失败', createdId, e);
      }
    }
  };

  try {
    await postFinanceTransactionServerFirst({
      id: input.idOut,
      name: outName,
      happened_at: input.happenedAt,
      account_id: input.fromAccountId,
      transaction_type: 'transfer',
      amount: signedNetFrom,
      note,
      extra_data: extraOut,
    });
    createdIds.push(input.idOut);

    await postFinanceTransactionServerFirst({
      id: input.idIn,
      name: inName,
      happened_at: input.happenedAt,
      account_id: input.toAccountId,
      transaction_type: 'transfer',
      amount: signedNetTo,
      note,
      extra_data: extraIn,
    });
    createdIds.push(input.idIn);

    if (hasFee && input.idFee && extraFee) {
      await postFinanceTransactionServerFirst({
        id: input.idFee,
        name: '转账手续费',
        happened_at: input.happenedAt,
        account_id: input.fromAccountId,
        transaction_type: 'expense',
        amount: signedFee,
        note,
        extra_data: extraFee,
      });
      createdIds.push(input.idFee);
    }
  } catch (e) {
    await rollbackCreated();
    throw e;
  }

  invalidateInflightApiTableFetch('finance_transactions');
  // 扣款合计减少 absAmount（净转出 + 手续费）；入账仅增加净额（负债入账即减少欠款）
  applyFinanceAccountBalanceDelta(input.fromAccountId, -absAmount);
  applyFinanceAccountBalanceDelta(input.toAccountId, netAmount);
}

const FINANCE_BALANCE_ADJUST_EPS = 1e-4;

/** @param transactionType 流水类型，支出默认写入不计入预算标记 */
function buildBalanceCorrectionExtra(transactionType: 'income' | 'expense'): string {
  return JSON.stringify({
    reason: FINANCE_TXN_EXTRA_BALANCE_CORRECTION_REASON,
    ...(transactionType === 'expense' ? { [FINANCE_TXN_EXTRA_EXCLUDE_FROM_BUDGET]: true } : {}),
  });
}

/**
 * 纯函数：按账本符号规则把目标差额编成「余额校正」流水入参。
 * `|delta|` 过小时返回 null（无需校正）。
 */
export function buildFinanceBalanceCorrectionTxnInput(input: {
  id: string;
  accountId: string;
  signRule: number;
  delta: number;
  happenedAt: string;
  note?: string | null;
}): CreateFinanceTransactionInput | null {
  const delta = input.delta;
  if (!Number.isFinite(delta) || Math.abs(delta) < FINANCE_BALANCE_ADJUST_EPS) return null;

  const note = input.note ?? null;
  const base = {
    id: input.id,
    name: '余额校正' as const,
    happened_at: input.happenedAt,
    account_id: input.accountId,
    note,
  };

  if (input.signRule > 0) {
    return delta > 0
      ? {
          ...base,
          transaction_type: 'income',
          amount: delta,
          extra_data: buildBalanceCorrectionExtra('income'),
        }
      : {
          ...base,
          transaction_type: 'expense',
          amount: -delta,
          extra_data: buildBalanceCorrectionExtra('expense'),
        };
  }

  return delta > 0
    ? {
        ...base,
        transaction_type: 'income',
        amount: -delta,
        extra_data: buildBalanceCorrectionExtra('income'),
      }
    : {
        ...base,
        transaction_type: 'expense',
        amount: delta,
        extra_data: buildBalanceCorrectionExtra('expense'),
      };
}

/**
 * 服务端已创建成功后，尽力把校正流水镜像到本地（账户本地缺失时跳过，不阻断）。
 */
async function mirrorBalanceCorrectionTxnLocally(
  txnInput: CreateFinanceTransactionInput,
  ledgerEffect: number,
): Promise<void> {
  applyFinanceAccountBalanceDelta(txnInput.account_id, ledgerEffect);
  invalidateInflightApiTableFetch('finance_transactions');

  const db = await getDatabase();
  if (!db) return;

  const localAccount = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM finance_accounts WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [txnInput.account_id],
  );
  if (!localAccount) return;

  const existing = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM finance_transactions WHERE id = ? LIMIT 1`,
    [txnInput.id],
  );
  if (existing) {
    await db.runAsync(
      `UPDATE finance_transactions
       SET sync_status = 'synced', updated_at = datetime('now')
       WHERE id = ?`,
      [txnInput.id],
    );
    return;
  }

  await db.runAsync(
    `INSERT INTO finance_transactions (
      id, name, happened_at, account_id, ai_comment, transaction_type, flow_category_id, amount, note,
      created_at, updated_at, sync_status, extra_data
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), 'synced', ?)`,
    [
      txnInput.id,
      txnInput.name,
      txnInput.happened_at,
      txnInput.account_id,
      txnInput.ai_comment ?? null,
      txnInput.transaction_type ?? 'expense',
      txnInput.flow_category_id ?? null,
      txnInput.amount,
      txnInput.note ?? null,
      txnInput.extra_data ?? null,
    ],
  );
}

/**
 * 通过一笔「余额校正」流水把账户账本余额对齐到目标值（不改变账户元数据）。
 * 支出类校正默认写入 `exclude_from_budget`，不计入月度/今日预算。
 *
 * 写路径：直接 POST `/api/app/pages/finance/transactions`，不依赖本地账户行 / 增量同步预传。
 * 调用方若已持有账户符号与当前账本余额，请传入以避免再读本地 SQLite。
 */
export async function applyFinanceAccountBalanceCorrection(input: {
  accountId: string;
  targetLedgerBalance: number;
  note?: string | null;
  /** 调用方已知的符号规则；缺省才回退读账户 */
  signRule?: number;
  accountType?: string | null;
  /** 调用方已知的当前账本余额；缺省才回退缓存/本地汇总 */
  currentLedgerBalance?: number;
}): Promise<void> {
  let signRule: -1 | 1;
  if (input.signRule != null && Number.isFinite(Number(input.signRule))) {
    signRule = normalizeFinanceSignRule(input.signRule, input.accountType);
  } else {
    const account = await getFinanceAccountById(input.accountId);
    if (!account) {
      throw new Error('账户不存在，请返回列表刷新后重试');
    }
    signRule = normalizeFinanceSignRule(account.sign_rule, account.account_type);
  }

  let target = input.targetLedgerBalance;
  if (signRule > 0 && target < 0) target = 0;
  if (signRule < 0 && target > 0) target = 0;

  const current =
    input.currentLedgerBalance != null && Number.isFinite(input.currentLedgerBalance)
      ? input.currentLedgerBalance
      : await getFinanceAccountComputedBalance(input.accountId);
  const delta = target - current;
  const id = makeTimestampEntityId('ft_badj_', 6);
  const txnInput = buildFinanceBalanceCorrectionTxnInput({
    id,
    accountId: input.accountId,
    signRule,
    delta,
    happenedAt: formatFinanceHappenedAt(new Date()),
    note: input.note ?? null,
  });
  if (!txnInput) return;

  const ledgerEffect = computeTransactionLedgerEffect(
    txnInput.transaction_type ?? 'expense',
    txnInput.amount,
    txnInput.extra_data ?? null,
  );

  try {
    const { appDomainCreateRecord } = await import('@/lib/api-app-domain');
    await appDomainCreateRecord('finance_transactions', {
      id: txnInput.id,
      name: txnInput.name,
      happened_at: txnInput.happened_at,
      account_id: txnInput.account_id,
      transaction_type: txnInput.transaction_type,
      amount: txnInput.amount,
      note: txnInput.note,
      extra_data: txnInput.extra_data,
    });
  } catch (e) {
    const detail = e instanceof Error && e.message.trim() ? e.message : '未知错误';
    throw new Error(`调整余额失败：${detail}\n请检查网络或 API 登录状态后重试。`);
  }

  try {
    await mirrorBalanceCorrectionTxnLocally(txnInput, ledgerEffect);
  } catch (e) {
    if (__DEV__) {
      console.warn('[finance] 余额校正已写入服务端，本地镜像失败（可忽略，下拉刷新即可）', e);
    }
  }
}

export async function getFinanceTransactionById(id: string) {
  const db = await getDatabase();
  if (db && id.trim()) {
    const local = await db.getFirstAsync<FinanceTransactionRow>(
      `SELECT * FROM finance_transactions WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
      [id],
    );
    if (local) return local;
  }
  return readApiRecord<FinanceTransactionRow>('finance_transactions', id, { serverFallback: true });
}

export async function getFinanceTransactions(opts?: { forceRefresh?: boolean; cacheOnly?: boolean }) {
  return loadFinanceTransactionsForActiveAccounts(opts);
}

export async function getFinanceTransactionsByAccountId(accountId: string) {
  const rows = await loadFinanceTransactionsForActiveAccounts({ cacheOnly: true });
  return rows.filter(t => t.account_id === accountId);
}


export async function getFinanceTransactionsByYmd(ymd: string, opts?: { cacheOnly?: boolean }) {
  const rows = await loadFinanceTransactionsForActiveAccounts({ cacheOnly: opts?.cacheOnly ?? true });
  return rows.filter(t => ymdFromDatetime(t.happened_at) === ymd);
}

export async function getFinanceDailySummariesByDateRange(
  startYmd: string,
  endYmd: string,
  opts?: { cacheOnly?: boolean },
) {
  const { aggregateTransactions } = await import('@/lib/finance/finance-aggregate');
  const rows = await loadFinanceTransactionsForActiveAccounts({ cacheOnly: opts?.cacheOnly ?? true });
  return aggregateTransactions(rows, { start: startYmd, end: endYmd }).days;
}

export async function updateFinanceTransaction(id: string, input: UpdateFinanceTransactionInput) {
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库不可用，无法更新流水');
  const current = await ensureLocalRowForWrite<FinanceTransactionRow>('finance_transactions', id);
  if (!current) return;

  const nextAccountId = input.account_id ?? current.account_id;
  const nextAmount = input.amount ?? current.amount;
  const nextType = input.transaction_type ?? current.transaction_type;
  const nextExtra = input.extra_data !== undefined ? input.extra_data : current.extra_data;
  const nextName = input.name ?? current.name;
  const nextHappenedAt = input.happened_at ?? current.happened_at;
  const nextAiComment = input.ai_comment !== undefined ? input.ai_comment : current.ai_comment;
  const nextFlowCategoryId =
    input.flow_category_id !== undefined ? input.flow_category_id : current.flow_category_id;
  const nextNote = input.note !== undefined ? input.note : current.note;
  await assertTransactionAmountSign(nextAccountId, nextAmount);

  const oldEffect = computeTransactionLedgerEffect(current.transaction_type, current.amount, current.extra_data);
  const newEffect = computeTransactionLedgerEffect(nextType, nextAmount, nextExtra);

  if (current.account_id === nextAccountId) {
    const acct = await getFinanceAccountById(nextAccountId);
    if (acct) {
      const signRule = normalizeFinanceSignRule(acct.sign_rule, acct.account_type);
      const cur = await getFinanceAccountComputedBalance(nextAccountId);
      assertFinanceBalanceWithinSignRule(signRule, cur - oldEffect + newEffect, {
        accountName: acct.name,
        delta: newEffect - oldEffect,
      });
    }
  } else {
    const oldAcct = await getFinanceAccountById(current.account_id);
    const newAcct = await getFinanceAccountById(nextAccountId);
    if (oldAcct) {
      const signRule = normalizeFinanceSignRule(oldAcct.sign_rule, oldAcct.account_type);
      const curOld = await getFinanceAccountComputedBalance(current.account_id);
      assertFinanceBalanceWithinSignRule(signRule, curOld - oldEffect, {
        accountName: oldAcct.name,
        delta: -oldEffect,
      });
    }
    if (newAcct) {
      const signRule = normalizeFinanceSignRule(newAcct.sign_rule, newAcct.account_type);
      const curNew = await getFinanceAccountComputedBalance(nextAccountId);
      assertFinanceBalanceWithinSignRule(signRule, curNew + newEffect, {
        accountName: newAcct.name,
        delta: newEffect,
      });
    }
  }

  const { ensureApiLoggedIn, ApiRequestError } = await import('@/lib/api-client');
  const { appDomainUpdateRecord, appDomainCreateRecord } = await import('@/lib/api-app-domain');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM finance_transactions WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    name: nextName,
    happened_at: nextHappenedAt,
    account_id: nextAccountId,
    ai_comment: nextAiComment,
    transaction_type: nextType,
    flow_category_id: nextFlowCategoryId,
    amount: nextAmount,
    note: nextNote,
    extra_data: nextExtra,
    created_at: current.created_at,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      serverRow = await appDomainCreateRecord<Record<string, unknown>>('finance_transactions', payload);
    } else {
      try {
        serverRow = await appDomainUpdateRecord<Record<string, unknown>>(
          'finance_transactions',
          id,
          payload,
        );
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await appDomainCreateRecord<Record<string, unknown>>(
          'finance_transactions',
          payload,
        );
      }
    }
    assertCrudRowPersisted(serverRow, '财务流水');
    await hydrateLocalFromServerRow('finance_transactions', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('财务流水', e);
  }

  invalidateInflightApiTableFetch('finance_transactions');
  if (current.account_id === nextAccountId) {
    applyFinanceAccountBalanceDelta(nextAccountId, newEffect - oldEffect);
  } else {
    applyFinanceAccountBalanceDelta(current.account_id, -oldEffect);
    applyFinanceAccountBalanceDelta(nextAccountId, newEffect);
  }
}

export async function deleteFinanceTransaction(id: string) {
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库不可用，无法删除流水');
  const current =
    (await readLocalRowForWrite<FinanceTransactionRow>('finance_transactions', id)) ??
    (await db.getFirstAsync<FinanceTransactionRow>(
      'SELECT * FROM finance_transactions WHERE id = ? LIMIT 1',
      [id],
    ));
  if (!current) return;

  if (current.sync_status !== 'pending_delete') {
    const acct = await getFinanceAccountById(current.account_id);
    if (acct) {
      const signRule = normalizeFinanceSignRule(acct.sign_rule, acct.account_type);
      const cur = await getFinanceAccountComputedBalance(current.account_id);
      const oldEffect = computeTransactionLedgerEffect(
        current.transaction_type,
        current.amount,
        current.extra_data,
      );
      assertFinanceBalanceWithinSignRule(signRule, cur - oldEffect, {
        accountName: acct.name,
        delta: -oldEffect,
      });
    }
  }

  if (current.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, ApiRequestError } = await import('@/lib/api-client');
    const { appDomainDeleteRecord } = await import('@/lib/api-app-domain');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      try {
        await appDomainDeleteRecord('finance_transactions', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('财务流水删除', e);
    }
  }

  await db.runAsync(`DELETE FROM finance_transactions WHERE id = ?`, [id]);
  applyFinanceAccountBalanceDelta(
    current.account_id,
    -computeTransactionLedgerEffect(current.transaction_type, current.amount, current.extra_data),
  );
  invalidateInflightApiTableFetch('finance_transactions');
}
