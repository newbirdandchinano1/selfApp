/**
 * finance-calendar 页数据门面（1.G.6）。
 * Screen 经此拉日汇总/区间流水，不再直连 finance-page-api。
 */
import {
  fetchFinanceDailySummaries,
  fetchFinanceTransactionsRange,
} from '@/lib/finance-page-api';

export async function loadFinanceDailySummaries(
  ...args: Parameters<typeof fetchFinanceDailySummaries>
) {
  return fetchFinanceDailySummaries(...args);
}

export async function loadFinanceTransactionsRange(
  ...args: Parameters<typeof fetchFinanceTransactionsRange>
) {
  return fetchFinanceTransactionsRange(...args);
}
