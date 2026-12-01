/**
 * add-scheduled-expense 页数据门面（1.G.6）。
 * Screen 经此读目录，不再直连 finance-page-api。
 */
import { fetchFinanceCatalog } from '@/lib/finance-page-api';

export async function loadFinanceCatalogForAddScheduledExpense(
  ...args: Parameters<typeof fetchFinanceCatalog>
) {
  return fetchFinanceCatalog(...args);
}
