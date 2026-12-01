/**
 * 财务页实体写操作门面（记账保存 / 转账 / 删除）。
 * Screen 经此调用，不再直连 repository；第 2 步 Hook 可继续收口业务规则。
 */
import {
  createFinanceTransaction,
  createFinanceTransferTransactions,
  deleteFinanceTransaction,
  financeSignedAmountForSave,
  validateFinanceTransactionBeforeSave,
} from '@/lib/repositories/finance/finance';

export async function writeFinanceTransaction(
  ...args: Parameters<typeof createFinanceTransaction>
): Promise<Awaited<ReturnType<typeof createFinanceTransaction>>> {
  return createFinanceTransaction(...args);
}

export async function writeFinanceTransferTransactions(
  ...args: Parameters<typeof createFinanceTransferTransactions>
): Promise<Awaited<ReturnType<typeof createFinanceTransferTransactions>>> {
  return createFinanceTransferTransactions(...args);
}

export async function writeFinanceTransactionDelete(
  id: string,
): Promise<Awaited<ReturnType<typeof deleteFinanceTransaction>>> {
  return deleteFinanceTransaction(id);
}

export async function validateFinanceTxnBeforeSave(
  ...args: Parameters<typeof validateFinanceTransactionBeforeSave>
): Promise<Awaited<ReturnType<typeof validateFinanceTransactionBeforeSave>>> {
  return validateFinanceTransactionBeforeSave(...args);
}

export function signedAmountForFinanceSave(
  ...args: Parameters<typeof financeSignedAmountForSave>
): ReturnType<typeof financeSignedAmountForSave> {
  return financeSignedAmountForSave(...args);
}
