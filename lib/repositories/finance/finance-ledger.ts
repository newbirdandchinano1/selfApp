/**
 * 财务账本余额 / 符号规则 / 保存前校验（3.C.1）
 * 对外仍经 `@/lib/repositories/finance/finance` 再导出。
 */

import { getRememberedFinanceAccountBalance } from '@/lib/finance/finance-account-balance-cache';
import {
  isFinanceLiabilityAccount,
  normalizeFinanceAccountLedgerBalance,
} from '@/lib/finance/finance-net-worth';
import type { FinanceTransactionRow } from './finance.types';
import {
  ensureFinanceTablesSyncedFromApi,
  getFinanceAccountById,
  isFinanceTransactionVisible,
  readFinanceAccountsLocalVisible,
  readFinanceTransactionsLocalVisible,
} from './finance-local';

export function computeLedgerBalanceFromTransactions(
  accountId: string,
  transactions: FinanceTransactionRow[],
): number {
  let balance = 0;
  for (const t of transactions) {
    if (t.account_id !== accountId || !isFinanceTransactionVisible(t)) continue;
    balance += computeTransactionLedgerEffect(t.transaction_type, t.amount, t.extra_data);
  }
  return balance;
}

function countLedgerTransactionsFromList(
  accountId: string,
  transactions: FinanceTransactionRow[],
): number {
  return transactions.filter(t => t.account_id === accountId && isFinanceTransactionVisible(t)).length;
}

export async function assertTransactionAmountSign(accountId: string, amount: number) {
  const account = await getFinanceAccountById(accountId);
  if (!account) {
    throw new Error('账户不存在，请返回列表刷新后重试');
  }
  const signRule = normalizeFinanceSignRule(account.sign_rule, account.account_type);
  if (amount === 0) {
    throw new Error('finance transaction amount must not be 0');
  }
  if (signRule > 0 && amount < 0) {
    throw new Error('asset-like account only supports positive amount');
  }
  if (signRule < 0 && amount > 0) {
    throw new Error('liability-like account only supports negative amount');
  }
}

/** 与 `getFinanceAccountsWithBalance` 中按账户汇总 balance 的规则一致（收入 +、支出 -、转账按 leg）。 */
export function computeTransactionLedgerEffect(
  transactionType: string,
  amount: number,
  extraData: string | null | undefined
): number {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  if (transactionType === 'income') return Math.abs(n);
  if (transactionType === 'expense') return -Math.abs(n);
  if (transactionType === 'transfer') {
    let leg: string | undefined;
    try {
      if (extraData) {
        const raw = JSON.parse(extraData) as unknown;
        if (raw && typeof raw === 'object') {
          const v = (raw as Record<string, unknown>).transfer_leg;
          leg = typeof v === 'string' ? v : undefined;
        }
      }
    } catch {
      // ignore
    }
    if (leg === 'out') return -Math.abs(n);
    if (leg === 'in') return Math.abs(n);
    return 0;
  }
  return -Math.abs(n);
}

const FINANCE_BALANCE_EPS = 1e-4;

/**
 * 首页卡片与账户详情共用的余额合并规则。
 * 有服务端余额缓存时优先用缓存（page API 本地流水常不完整，禁止用局部流水覆盖）；
 * 无缓存时才用本地流水汇总。资产误记负余额时回退流水或取绝对值。
 */
export function resolveFinanceAccountDisplayBalance(input: {
  remembered: number | undefined;
  ledger: number;
  sign_rule: -1 | 1;
  account_type: string;
  extra_data?: string | null;
}): number {
  const meta = {
    sign_rule: input.sign_rule,
    account_type: input.account_type,
    extra_data: input.extra_data,
  };
  const liability = isFinanceLiabilityAccount(meta);
  let rawBalance = input.ledger;
  if (input.remembered != null && Number.isFinite(input.remembered)) {
    rawBalance = input.remembered;
    if (!liability && rawBalance < -FINANCE_BALANCE_EPS) {
      // 旧逻辑曾把资产余额翻成负数写入缓存：优先用本地流水，否则取绝对值恢复
      rawBalance = Math.abs(input.ledger) > FINANCE_BALANCE_EPS ? input.ledger : Math.abs(rawBalance);
    }
  }
  return normalizeFinanceAccountLedgerBalance(meta, rawBalance);
}

/** 与 SQLite / API 读入的 sign_rule 对齐为 -1 | 1；account_type=liability 优先于错误的正 sign_rule */
export function normalizeFinanceSignRule(
  signRule: unknown,
  accountType?: string | null,
): -1 | 1 {
  if (accountType === 'liability') return -1;
  const n = typeof signRule === 'number' ? signRule : Number(signRule);
  if (n < 0) return -1;
  if (n > 0) return 1;
  return 1;
}

function formatFinanceBalanceConstraintError(
  signRule: -1 | 1,
  balanceAfter: number,
  ctx?: { accountName?: string; delta?: number; ledgerBalance?: number; txnCount?: number },
): string {
  const label = ctx?.accountName?.trim() ? `「${ctx.accountName.trim()}」` : '该账户';
  if (signRule > 0 && balanceAfter < -FINANCE_BALANCE_EPS) {
    const available = Math.max(0, ctx?.ledgerBalance ?? balanceAfter - (ctx?.delta ?? 0));
    const need = ctx?.delta != null && ctx.delta < 0 ? Math.abs(ctx.delta) : undefined;
    const ledgerHint =
      ctx?.txnCount === 0
        ? '（账本内尚无流水；若创建账户时填过余额，可能被后端同步覆盖，请到账户详情重新校正余额）'
        : ctx?.txnCount != null && ctx?.txnCount > 0 && available < FINANCE_BALANCE_EPS
          ? '（账本流水汇总为 ¥0.00，与真实支付宝余额无关；请到账户详情校正期初余额）'
          : '';
    if (need != null && Number.isFinite(available)) {
      return `${label}账本可用余额 ¥${available.toFixed(2)}，不足以支付 ¥${need.toFixed(2)}。请确认所选支付账户，或在资产页进入该账户后校正余额。${ledgerHint}`;
    }
    return `${label}余额不能为负数，请确认所选账户或在资产页校正余额。${ledgerHint}`;
  }
  if (signRule < 0 && balanceAfter > FINANCE_BALANCE_EPS) {
    return `${label}为负债类账户，余额不能为正数。`;
  }
  return '余额不符合账户类型约束。';
}

export function assertFinanceBalanceWithinSignRule(
  signRule: number,
  balance: number,
  ctx?: { accountName?: string; delta?: number; ledgerBalance?: number; txnCount?: number },
): void {
  const rule = normalizeFinanceSignRule(signRule);
  if (rule > 0 && balance < -FINANCE_BALANCE_EPS) {
    throw new Error(formatFinanceBalanceConstraintError(rule, balance, ctx));
  }
  if (rule < 0 && balance > FINANCE_BALANCE_EPS) {
    throw new Error(formatFinanceBalanceConstraintError(rule, balance, ctx));
  }
}

/** 保存后余额是否满足「资产 ≥0、负债 ≤0」；返回 `null` 表示通过，否则为中文错误说明。 */
export function validateFinanceLedgerBalanceAfterChange(
  signRule: number,
  currentBalance: number,
  transactionType: string,
  amount: number,
  extraData: string | null | undefined,
  ctx?: { accountName?: string },
): string | null {
  try {
    const delta = computeTransactionLedgerEffect(transactionType, amount, extraData);
    const rule = normalizeFinanceSignRule(signRule);
    assertFinanceBalanceWithinSignRule(rule, currentBalance + delta, {
      accountName: ctx?.accountName,
      delta,
    });
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : '余额不符合账户类型约束。';
  }
}

/** 记账入库时按账户符号规则写入 amount（资产为正、负债为负）。 */
export function financeSignedAmountForSave(
  signRule: unknown,
  accountType: string | null | undefined,
  amountAbs: number,
): number {
  const rule = normalizeFinanceSignRule(signRule, accountType);
  return rule > 0 ? amountAbs : -amountAbs;
}

/** 保存前从 SQLite 读取最新账本余额并校验（与落库逻辑一致，避免 UI 缓存余额与库内不一致）。 */
export async function validateFinanceTransactionBeforeSave(input: {
  accountId: string;
  transactionType: string;
  amount: number;
  extraData?: string | null;
  accountName?: string;
  /** 界面展示的账本余额；若与 SQLite 汇总不一致则先刷新本地再校验 */
  uiLedgerBalance?: number;
}): Promise<string | null> {
  const account = await getFinanceAccountById(input.accountId);
  if (!account) return '未找到账户，请刷新后重试。';
  const signRule = normalizeFinanceSignRule(account.sign_rule, account.account_type);

  let currentBalance = await getFinanceAccountLedgerBalance(input.accountId);
  let txnCount = await countFinanceAccountLedgerTransactions(input.accountId);

  const uiBal = input.uiLedgerBalance;
  if (uiBal != null && Number.isFinite(uiBal)) {
    return validateFinanceLedgerBalanceAfterChange(
      signRule,
      uiBal,
      input.transactionType,
      input.amount,
      input.extraData,
      { accountName: input.accountName ?? account.name },
    );
  }

  if (
    Math.abs(currentBalance) < FINANCE_BALANCE_EPS &&
    Math.abs(uiBal ?? 0) > FINANCE_BALANCE_EPS
  ) {
    await ensureFinanceTablesSyncedFromApi();
    currentBalance = await getFinanceAccountLedgerBalance(input.accountId);
    txnCount = await countFinanceAccountLedgerTransactions(input.accountId);
  }

  const delta = computeTransactionLedgerEffect(
    input.transactionType,
    input.amount,
    input.extraData ?? null,
  );
  try {
    assertFinanceBalanceWithinSignRule(signRule, currentBalance + delta, {
      accountName: input.accountName ?? account.name,
      delta,
      ledgerBalance: currentBalance,
      txnCount,
    });
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : '余额不符合账户类型约束。';
  }
}

export async function countFinanceAccountLedgerTransactions(accountId: string): Promise<number> {
  await ensureFinanceTablesSyncedFromApi({ cacheOnly: true });
  const transactions = await readFinanceTransactionsLocalVisible();
  return countLedgerTransactionsFromList(accountId, transactions);
}

/**
 * 与资产页 / 记账弹窗展示的余额一致（`getFinanceAccountsWithBalance` 同源）。
 * 直接按 account_id 汇总 SQLite 流水，不依赖账户列表过滤。
 */
export async function resolveFinanceAccountLedgerBalance(accountId: string): Promise<number> {
  return getFinanceAccountLedgerBalance(accountId);
}

/** 与 `getFinanceAccountsWithBalance` / 账户详情一致：优先服务端余额缓存，否则本地流水汇总。 */
export async function getFinanceAccountLedgerBalance(accountId: string): Promise<number> {
  await ensureFinanceTablesSyncedFromApi({ cacheOnly: true });
  const [accounts, transactions] = await Promise.all([
    readFinanceAccountsLocalVisible(),
    readFinanceTransactionsLocalVisible(),
  ]);
  const account = accounts.find((row) => row.id === accountId);
  const ledger = computeLedgerBalanceFromTransactions(accountId, transactions);
  const remembered = getRememberedFinanceAccountBalance(accountId);
  if (!account) {
    return remembered != null && Number.isFinite(remembered) ? remembered : ledger;
  }
  const liability = isFinanceLiabilityAccount({
    sign_rule: account.sign_rule,
    account_type: account.account_type,
    extra_data: account.extra_data,
  });
  const sign_rule: -1 | 1 = liability ? -1 : 1;
  const account_type = liability ? 'liability' : account.account_type === 'liability' ? 'asset' : account.account_type;
  return resolveFinanceAccountDisplayBalance({
    remembered,
    ledger,
    sign_rule,
    account_type,
    extra_data: account.extra_data,
  });
}

export async function getFinanceAccountComputedBalance(accountId: string): Promise<number> {
  return resolveFinanceAccountLedgerBalance(accountId);
}

/**
 * 将用户在表单中输入的金额转为「账本余额」目标值（与 `getFinanceAccountsWithBalance` 一致）。
 * 负债：正数表示负债规模，对应账本 ≤0；资产：非负。
 */
export function financeTargetLedgerFromUserBalanceInput(input: {
  userNumeric: number;
  signRule: number;
  accountType: string;
}): number {
  const isLiability = input.signRule < 0 || input.accountType === 'liability';
  if (isLiability) return -Math.abs(input.userNumeric);
  return Math.max(0, input.userNumeric);
}

/** 输入框预填：负债为正数，资产为非负 */
export function financeBalanceInputTextFromLedger(ledger: number, signRule: number, accountType: string): string {
  const isLiability = signRule < 0 || accountType === 'liability';
  if (isLiability) return Math.abs(Math.min(0, ledger)).toFixed(2);
  return Math.max(0, ledger).toFixed(2);
}
