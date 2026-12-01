/**
 * scheduled-expenses 页数据门面（1.G.6）。
 * Screen 经此读目录/流水/inbox 与定时支出 extra 工具，不再直连 repository / finance-page-api。
 */
import { fetchFinanceCatalog } from '@/lib/finance-page-api';
import { getFinanceTransactions } from '@/lib/repositories/finance/finance';
import {
  FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_AUTO,
  getScheduledExpenseIdFromTxnExtra,
} from '@/lib/repositories/finance/finance-transaction-extra';
import { acknowledgeInboxSources } from '@/lib/repositories/notifications/notification-inbox';

export { FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_AUTO };

export async function loadFinanceCatalogForScheduledExpenses(
  ...args: Parameters<typeof fetchFinanceCatalog>
) {
  return fetchFinanceCatalog(...args);
}

export async function loadFinanceTransactionsForScheduledExpenses(
  ...args: Parameters<typeof getFinanceTransactions>
) {
  return getFinanceTransactions(...args);
}

export async function acknowledgeScheduledExpenseInbox(
  ...args: Parameters<typeof acknowledgeInboxSources>
) {
  return acknowledgeInboxSources(...args);
}

export function scheduledExpenseIdFromTxnExtra(
  ...args: Parameters<typeof getScheduledExpenseIdFromTxnExtra>
) {
  return getScheduledExpenseIdFromTxnExtra(...args);
}
