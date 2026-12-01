/**
 * cash-flow 域数据门面（1.G.6）。
 * screens/finance/cash-flow/* 经此读写现金流状态与财务洞察，不再直连 repository / finance-page-api。
 */
import {
  fetchFinanceCatalog,
  fetchFinanceInsights,
  fetchFinanceTransactionsRange,
} from '@/lib/finance-page-api';
import { getFinanceAccountsWithBalance } from '@/lib/repositories/finance/finance';
import {
  loadCashFlowState,
  newCashFlowHoldingId,
  newCashFlowIncomeId,
  newExpenseFlowLineId,
  persistCashFlowState,
} from '@/lib/repositories/cash-flow/cash-flow';
import { CASH_FLOW_EMPTY_STATE } from '@/lib/repositories/cash-flow/cash-flow.defaults';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';

export { CASH_FLOW_EMPTY_STATE };

export async function loadCashFlow(
  ...args: Parameters<typeof loadCashFlowState>
): Promise<CashFlowState> {
  return loadCashFlowState(...args);
}

export async function saveCashFlow(
  ...args: Parameters<typeof persistCashFlowState>
) {
  return persistCashFlowState(...args);
}

export function createCashFlowIncomeId() {
  return newCashFlowIncomeId();
}

export function createCashFlowHoldingId() {
  return newCashFlowHoldingId();
}

export function createExpenseFlowLineId() {
  return newExpenseFlowLineId();
}

export async function loadFinanceAccountsWithBalanceForLedger(
  ...args: Parameters<typeof getFinanceAccountsWithBalance>
) {
  return getFinanceAccountsWithBalance(...args);
}

export async function loadFinanceInsightsForCashFlow(
  ...args: Parameters<typeof fetchFinanceInsights>
) {
  return fetchFinanceInsights(...args);
}

export async function loadFinanceTransactionsRangeForCashFlow(
  ...args: Parameters<typeof fetchFinanceTransactionsRange>
) {
  return fetchFinanceTransactionsRange(...args);
}

export async function loadFinanceCatalogForCashFlow(
  ...args: Parameters<typeof fetchFinanceCatalog>
) {
  return fetchFinanceCatalog(...args);
}
