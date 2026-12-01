/**
 * finance-stats / finance-stats-detail 页数据门面（1.G.6）。
 * Screen 经此拉统计，不再直连 finance-page-api。
 */
import { fetchFinanceStats, type FinanceStatsData } from '@/lib/finance-page-api';

export type { FinanceStatsData };

export async function loadFinanceStats(
  ...args: Parameters<typeof fetchFinanceStats>
) {
  return fetchFinanceStats(...args);
}
