/**
 * 财务页账户余额 / 流水聚合门面。
 * Screen 经此读取账户与月度聚合，不再直连 repository / finance-aggregate。
 */
import {
  aggregateTransactions,
  type AggregateTransactionsOpts,
  type AggregateTransactionsResult,
} from '@/lib/finance/finance-aggregate';
import {
  getFinanceAccountsWithBalance,
  getFinanceFlowCategories,
  getFinanceTransactions,
} from '@/lib/repositories/finance/finance';
import { getTransferLegFromTxnExtra } from '@/lib/repositories/finance/finance-transaction-extra';
import type { FinanceAccountBalanceRow, FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';

export async function loadFinanceAccountsWithBalance(
  opts?: { cacheOnly?: boolean },
): Promise<FinanceAccountBalanceRow[]> {
  return getFinanceAccountsWithBalance(opts);
}

export async function loadFinanceTransactionRows(
  opts?: { forceRefresh?: boolean; cacheOnly?: boolean },
): Promise<FinanceTransactionRow[]> {
  return getFinanceTransactions(opts);
}

export async function loadFinanceFlowCategoryRows(
  opts?: { cacheOnly?: boolean },
): Promise<Awaited<ReturnType<typeof getFinanceFlowCategories>>> {
  return getFinanceFlowCategories(opts);
}

export function aggregateFinanceTransactions(
  transactions: Parameters<typeof aggregateTransactions>[0],
  opts?: AggregateTransactionsOpts,
): AggregateTransactionsResult {
  return aggregateTransactions(transactions, opts);
}

/** 与账户余额汇总规则一致：收入 +、支出 -、转账按转出/转入计入。 */
export function getTxnNetWorthTotalDelta(txn: FinanceTransactionRow): number {
  if (txn.transaction_type === 'income') return Math.abs(txn.amount);
  if (txn.transaction_type === 'expense') return -Math.abs(txn.amount);
  if (txn.transaction_type === 'transfer') {
    const leg = getTransferLegFromTxnExtra(txn.extra_data);
    const absAmount = Math.abs(txn.amount);
    if (leg === 'out') return -absAmount;
    if (leg === 'in') return absAmount;
  }
  return 0;
}

export { getTransferLegFromTxnExtra as readTransferLeg };
