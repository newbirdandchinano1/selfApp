/**
 * 记一笔保存纯逻辑（无 React）：金额键盘、手动流水/转账校验与写入。
 * 经 finance-entity-writes 落库；句式写入亦收口于此，供 composer 编排。
 * 新建支出/收入成功后主动生成 AI 评价并经 update 写回（含服务端持久化）；失败不阻断记账。
 */
import {
  signedAmountForFinanceSave,
  validateFinanceTxnBeforeSave,
  writeFinanceTransaction,
  writeFinanceTransferTransactions,
} from '@/hooks/finance/finance-entity-writes';
import { tryPersistFinanceTxnAiComment } from '@/hooks/bridges/repositories/finance/finance-txn-ai-comment';
import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  budgetExtraPatchForTransaction,
  buildFinanceTransferTxnExtra,
} from '@/lib/repositories/finance/finance-transaction-extra';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import type { SheetCategory } from '@/hooks/finance/finance-screen-helpers';

export type FinanceTxnSaveOk = { ok: true; txnId?: string };
export type FinanceTxnSaveFail = { ok: false; message: string };
export type FinanceTxnSaveResult = FinanceTxnSaveOk | FinanceTxnSaveFail;

/** 新建流水后生成 AI 评价并 server-first 写回；失败静默，不阻断主流程。 */
export async function persistAiCommentAfterCreate(
  txnId: string,
  input: Parameters<typeof tryPersistFinanceTxnAiComment>[1],
): Promise<void> {
  try {
    await tryPersistFinanceTxnAiComment(txnId, input);
  } catch (error) {
    if (__DEV__) console.warn('[finance-ai-comment] persist after create failed', error);
  }
}

/** 金额键盘按键应用到当前金额字符串（最多两位小数，上限 99999999.99） */
export function applyAmountKeyToValue(prev: string, key: string): string {
  if (key === 'backspace') return prev.slice(0, -1);
  if (key === 'done' || key === 'check') return prev;
  if (key === '+' || key === '-') return prev;
  if (key === '.') return prev.includes('.') ? prev : `${prev || '0'}.`;
  const next = `${prev}${key}`;
  const normalized = next.replace(/^0+(?=\d)/, '');
  const [, decimals = ''] = normalized.split('.');
  if (decimals.length > 2) return prev;
  if (Number(normalized) > 99999999.99) return prev;
  return normalized;
}

export type SaveFinanceTransferInput = {
  fromAccount: FinanceAccountBalanceRow;
  toAccount: FinanceAccountBalanceRow;
  amount: number;
  feeAmountRaw: string;
  feeAmountNumber: number;
  happenedAtIso: string;
  note: string | null;
};

/** 校验并写入转账（含可选手续费） */
export async function saveFinanceTransferTxn(
  input: SaveFinanceTransferInput,
): Promise<FinanceTxnSaveResult> {
  const { fromAccount, toAccount, amount, feeAmountRaw, feeAmountNumber, happenedAtIso, note } = input;
  if (fromAccount.id === toAccount.id) {
    return { ok: false, message: '扣款与入账账户不能是同一个。' };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: '转账金额需要大于 0。' };
  }
  const feeAbs =
    feeAmountRaw.trim() === ''
      ? 0
      : Number.isFinite(feeAmountNumber) && feeAmountNumber > 0
        ? feeAmountNumber
        : 0;
  if (feeAmountRaw.trim() !== '' && (!Number.isFinite(feeAmountNumber) || feeAmountNumber < 0)) {
    return { ok: false, message: '手续费需为大于等于 0 的数字，留空表示无手续费。' };
  }
  if (feeAbs >= amount) {
    return { ok: false, message: '手续费必须小于转账金额（从转账金额中扣除）。' };
  }

  const ts = Date.now();
  const rnd = Math.random().toString(16).slice(2);
  const groupId = `tg_${ts}_${rnd}`;
  const idOut = `ft_${ts}_out_${rnd}`;
  const idIn = `ft_${ts}_in_${rnd}`;
  const netAmount = amount - feeAbs;
  const fromName = fromAccount.name;
  const toName = toAccount.name;

  const extraOut = buildFinanceTransferTxnExtra({
    groupId,
    leg: 'out',
    counterpartyAccountId: toAccount.id,
    counterpartyAccountName: toName,
  });
  const extraIn = buildFinanceTransferTxnExtra({
    groupId,
    leg: 'in',
    counterpartyAccountId: fromAccount.id,
    counterpartyAccountName: fromName,
  });

  const errFrom = await validateFinanceTxnBeforeSave({
    accountId: fromAccount.id,
    transactionType: 'transfer',
    amount: netAmount,
    extraData: extraOut,
    accountName: fromAccount.name,
    uiLedgerBalance: fromAccount.balance,
  });
  const errTo = await validateFinanceTxnBeforeSave({
    accountId: toAccount.id,
    transactionType: 'transfer',
    amount: netAmount,
    extraData: extraIn,
    accountName: toAccount.name,
    uiLedgerBalance: toAccount.balance,
  });
  let errFee: string | null = null;
  if (feeAbs > 0) {
    errFee = await validateFinanceTxnBeforeSave({
      accountId: fromAccount.id,
      transactionType: 'expense',
      amount: feeAbs,
      accountName: fromAccount.name,
      uiLedgerBalance: fromAccount.balance - netAmount,
    });
  }
  if (errFrom || errTo || errFee) {
    return {
      ok: false,
      message: errFrom ?? errTo ?? errFee ?? '转出或转入后账户余额不符合类型约束。',
    };
  }

  try {
    await writeFinanceTransferTransactions({
      idOut,
      idIn,
      ...(feeAbs > 0 ? { idFee: `ft_${ts}_fee_${rnd}`, feeAmount: feeAbs } : {}),
      groupId,
      fromAccountId: fromAccount.id,
      toAccountId: toAccount.id,
      fromAccountName: fromName,
      toAccountName: toName,
      amount,
      happenedAt: happenedAtIso,
      note,
    });
    return { ok: true };
  } catch (error) {
    console.warn('Failed to create transfer transactions:', error);
    throw error;
  }
}

export type SaveFinanceManualTxnInput = {
  account: FinanceAccountBalanceRow;
  transactionType: 'expense' | 'income';
  amount: number;
  happenedAtIso: string;
  note: string | null;
  category: SheetCategory | undefined;
  imageUris: string[];
  includeInBudget: boolean;
};

/** 校验并写入手动支出/收入流水 */
export async function saveFinanceManualTxn(
  input: SaveFinanceManualTxnInput,
): Promise<FinanceTxnSaveResult> {
  const {
    account,
    transactionType,
    amount,
    happenedAtIso,
    note,
    category,
    imageUris,
    includeInBudget,
  } = input;
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: '记账金额需要大于 0。' };
  }
  const signedAmount = signedAmountForFinanceSave(
    account.sign_rule,
    account.account_type,
    amount,
  );
  const boundsErr = await validateFinanceTxnBeforeSave({
    accountId: account.id,
    transactionType,
    amount: signedAmount,
    extraData: null,
    accountName: account.name,
    uiLedgerBalance: account.balance,
  });
  if (boundsErr) {
    return { ok: false, message: boundsErr };
  }

  const fallbackName = transactionType === 'income' ? '收入' : '支出';
  const title = (note ?? '').trim() || category?.label || fallbackName;
  const noteTrim = (note ?? '').trim() || null;

  try {
    const txnId = makeTimestampEntityId('ft_', 8);
    await writeFinanceTransaction(
      {
        id: txnId,
        name: title,
        happened_at: happenedAtIso,
        account_id: account.id,
        transaction_type: transactionType,
        amount: signedAmount,
        note: noteTrim,
        extra_data: JSON.stringify({
          manual: true,
          category_key: category?.key ?? null,
          category_label: category?.label ?? null,
          attachments: imageUris.length
            ? imageUris.map((uri) => ({ type: 'image', uri }))
            : null,
          ...budgetExtraPatchForTransaction(transactionType, includeInBudget),
        }),
      },
      { skipBalanceRecheck: true },
    );
    await persistAiCommentAfterCreate(txnId, {
      name: title,
      happened_at: happenedAtIso,
      transaction_type: transactionType,
      amount: signedAmount,
      note: noteTrim,
      accountLabel: account.name,
      categoryLabel: category?.label ?? '未分类',
    });
    return { ok: true, txnId };
  } catch (error) {
    console.warn('Failed to create finance transaction:', error);
    throw error;
  }
}

export type SaveFinanceSentenceTxnInput = {
  account: FinanceAccountBalanceRow;
  transactionType: 'expense' | 'income';
  amount: number;
  name: string;
  happenedAtIso: string;
  noteLine: string;
  category: SheetCategory;
  parseSource: 'ai' | 'local';
  includeInBudget: boolean;
  aiSuggestedAccount: FinanceAccountBalanceRow | null;
};

/** 校验并写入一句话记账流水 */
export async function saveFinanceSentenceTxn(
  input: SaveFinanceSentenceTxnInput,
): Promise<FinanceTxnSaveResult> {
  const {
    account,
    transactionType,
    amount,
    name,
    happenedAtIso,
    noteLine,
    category,
    parseSource,
    includeInBudget,
    aiSuggestedAccount,
  } = input;
  const signedAmount = signedAmountForFinanceSave(
    account.sign_rule,
    account.account_type,
    amount,
  );
  const boundsErr = await validateFinanceTxnBeforeSave({
    accountId: account.id,
    transactionType,
    amount: signedAmount,
    extraData: null,
    accountName: account.name,
    uiLedgerBalance: account.balance,
  });
  if (boundsErr) {
    return { ok: false, message: boundsErr };
  }

  try {
    const txnId = makeTimestampEntityId('ft_', 8);
    await writeFinanceTransaction(
      {
        id: txnId,
        name,
        happened_at: happenedAtIso,
        account_id: account.id,
        transaction_type: transactionType,
        amount: signedAmount,
        note: noteLine,
        extra_data: JSON.stringify({
          manual: true,
          sentence: true,
          parse_source: parseSource,
          category_key: category.key,
          category_label: category.label,
          attachments: null,
          ...(aiSuggestedAccount && aiSuggestedAccount.id !== account.id
            ? {
                ai_suggested_account_id: aiSuggestedAccount.id,
                ai_suggested_account_name: aiSuggestedAccount.name,
              }
            : {}),
          ...budgetExtraPatchForTransaction(transactionType, includeInBudget),
        }),
      },
      { skipBalanceRecheck: true },
    );
    await persistAiCommentAfterCreate(txnId, {
      name,
      happened_at: happenedAtIso,
      transaction_type: transactionType,
      amount: signedAmount,
      note: noteLine,
      accountLabel: account.name,
      categoryLabel: category.label,
    });
    return { ok: true, txnId };
  } catch (error) {
    console.warn('Sentence ledger pipeline failed:', error);
    throw error;
  }
}
