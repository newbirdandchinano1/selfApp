/**
 * 财务页 API · 账户详情 + 现金流专口。
 * 禁止 UI 文案/组件状态。
 */
import { asRecordArray } from '@/lib/page-api-fetch';
import type { PageApiFetchOpts } from '@/lib/page-api-types';
import {
  apiGetFinanceAccountDetail,
  apiGetFinanceCashFlow,
  type FinanceAccountDetailPayload,
  type FinanceCashFlowPayload,
} from '@/lib/api-client';
import type {
  FinanceAccountBalanceRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import type {
  CashFlowExpenseLineRow,
  CashFlowHoldingRow,
  CashFlowIncomeRow,
  CashFlowProfileRow,
} from '@/lib/repositories/cash-flow/cash-flow.types';
import {
  syncAccountsWithBalance,
  syncTransactions,
  upsertFinanceRows,
} from '@/lib/finance/finance-page-api-sync';

export type FinanceAccountDetailData = {
  account: FinanceAccountBalanceRow | null;
  transactions: FinanceTransactionRow[];
  fromApi: boolean;
};

export async function fetchFinanceAccountDetail(opts: {
  accountId?: string;
  accountName?: string;
  signal?: AbortSignal;
  serverFallback?: boolean;
}): Promise<FinanceAccountDetailData> {
  try {
    const payload: FinanceAccountDetailPayload = await apiGetFinanceAccountDetail({
      accountId: opts.accountId,
      accountName: opts.accountName,
      signal: opts.signal,
    });
    let account: FinanceAccountBalanceRow | null = null;
    if (payload.account && typeof payload.account === 'object') {
      await syncAccountsWithBalance([payload.account]);
    }
    const transactions = await syncTransactions(payload.transactions);
    // 以本地行展示：pending_update 时 upsert 会保留本地 extra_data，但 API 返回体仍是旧值
    const { loadFinanceAccountDetail } = await import('@/lib/repositories/finance/finance');
    const local = await loadFinanceAccountDetail({
      accountId: opts.accountId,
      accountName: opts.accountName,
      cacheOnly: true,
    });
    account = local.account;
    return {
      account,
      transactions: local.account ? local.transactions : transactions,
      fromApi: true,
    };
  } catch (e) {
    if (opts.serverFallback === false) throw e;
    console.warn('[finance-page-api] account-detail 失败，回退本地', e);
    const { loadFinanceAccountDetail } = await import('@/lib/repositories/finance/finance');
    const local = await loadFinanceAccountDetail({
      accountId: opts.accountId,
      accountName: opts.accountName,
      cacheOnly: true,
    });
    return { ...local, fromApi: false };
  }
}

export type FinanceCashFlowData = {
  profile: CashFlowProfileRow | null;
  incomes: CashFlowIncomeRow[];
  holdings: CashFlowHoldingRow[];
  expenseLines: CashFlowExpenseLineRow[];
  fromApi: boolean;
};

export async function fetchFinanceCashFlow(
  opts?: Pick<PageApiFetchOpts, 'signal' | 'serverFallback'>,
): Promise<FinanceCashFlowData> {
  try {
    const payload: FinanceCashFlowPayload = await apiGetFinanceCashFlow({ signal: opts?.signal });
    const profile = payload.profile && typeof payload.profile === 'object'
      ? (payload.profile as CashFlowProfileRow)
      : null;
    const incomes = asRecordArray(payload.incomes) as CashFlowIncomeRow[];
    const holdings = asRecordArray(payload.holdings) as CashFlowHoldingRow[];
    const expenseLines = asRecordArray(payload.expenseLines) as CashFlowExpenseLineRow[];
    await Promise.all([
      profile ? upsertFinanceRows('cash_flow_profile', [profile as Record<string, unknown>]) : Promise.resolve(),
      upsertFinanceRows('cash_flow_incomes', incomes as Record<string, unknown>[]),
      upsertFinanceRows('cash_flow_holdings', holdings as Record<string, unknown>[]),
      upsertFinanceRows('cash_flow_expense_lines', expenseLines as Record<string, unknown>[]),
    ]);
    return { profile, incomes, holdings, expenseLines, fromApi: true };
  } catch (e) {
    if (opts?.serverFallback === false) throw e;
    console.warn('[finance-page-api] cash-flow 失败，回退本地', e);
    return {
      profile: null,
      incomes: [],
      holdings: [],
      expenseLines: [],
      fromApi: false,
    };
  }
}
