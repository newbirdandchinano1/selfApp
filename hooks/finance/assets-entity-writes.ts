/**
 * assets 页数据门面（1.G.6）。
 * Screen 经此读目录/流水与账户聚合判断，不再直连 repository / finance-page-api。
 */
import { fetchFinanceCatalog } from '@/lib/finance-page-api';
import { getFinanceTransactions } from '@/lib/repositories/finance/finance';
import { isFinanceAccountExcludedFromAggregates } from '@/lib/repositories/finance/finance-account-extra';

export async function loadFinanceCatalogForAssets(
  ...args: Parameters<typeof fetchFinanceCatalog>
) {
  return fetchFinanceCatalog(...args);
}

export async function loadFinanceTransactionsForAssets(
  ...args: Parameters<typeof getFinanceTransactions>
) {
  return getFinanceTransactions(...args);
}

export function isAssetsAccountExcludedFromAggregates(
  ...args: Parameters<typeof isFinanceAccountExcludedFromAggregates>
) {
  return isFinanceAccountExcludedFromAggregates(...args);
}
