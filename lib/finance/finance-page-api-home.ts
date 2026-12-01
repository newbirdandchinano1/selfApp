/**
 * 财务页 API · home + recent-days（首页窗口与历史续拉）。
 * 禁止 UI 文案/组件状态。
 */
import { shouldSkipPageNetwork } from '@/lib/page-api-fetch';
import { overlayServerRowsPassthrough } from '@/lib/api-read-local-sync';
import { markPageLoadRestFailed } from '@/lib/page-api-session';
import { rememberFinanceNetWorth } from '@/lib/finance/finance-account-balance-cache';
import type { PageApiFetchOpts } from '@/lib/page-api-types';
import {
  apiGetFinanceHome,
  apiGetFinanceRecentDays,
  type FinanceHomePayload,
  type FinanceRecentDaysPayload,
} from '@/lib/api-client';
import type {
  FinanceAccountBalanceRow,
  FinanceFlowCategoryRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import {
  syncAccountsWithBalance,
  syncCategories,
  syncScheduledExpenses,
  syncTransactions,
} from '@/lib/finance/finance-page-api-sync';

export type FinanceHomeData = {
  accounts: FinanceAccountBalanceRow[];
  categories: FinanceFlowCategoryRow[];
  transactions: FinanceTransactionRow[];
  historyHasMore: boolean;
  netWorth: number | null;
  monthly: { income: number; expense: number } | null;
  fromApi: boolean;
};

export async function fetchFinanceHome(opts?: PageApiFetchOpts & {
  logicalToday?: string;
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  historyDays?: number;
  daysBack?: number;
  budgetRefreshDay?: number;
}): Promise<FinanceHomeData> {
  const readLocal = async (): Promise<FinanceHomeData> => {
    const { getFinanceAccountsWithBalance, getFinanceFlowCategories, getFinanceTransactions } =
      await import('@/lib/repositories/finance/finance');
    const [accounts, categories, transactions] = await Promise.all([
      getFinanceAccountsWithBalance({ cacheOnly: true }),
      getFinanceFlowCategories({ cacheOnly: true }),
      getFinanceTransactions({ cacheOnly: true }),
    ]);
    return {
      accounts,
      categories,
      transactions,
      historyHasMore: false,
      netWorth: null,
      monthly: null,
      fromApi: false,
    };
  };

  if (shouldSkipPageNetwork({ forceLocal: opts?.forceLocal, forceRefresh: opts?.forceRefresh })) {
    return readLocal();
  }

  const fetchAndApply = async (): Promise<FinanceHomeData> => {
    const payload: FinanceHomePayload = await apiGetFinanceHome({
      logicalToday: opts?.logicalToday,
      dayBoundaryHour: opts?.dayBoundaryHour,
      dayBoundaryMinute: opts?.dayBoundaryMinute,
      historyDays: opts?.historyDays ?? 2,
      daysBack: opts?.daysBack ?? 90,
      budgetRefreshDay: opts?.budgetRefreshDay,
      signal: opts?.signal,
    });
    const [accounts, categories, apiTransactions] = await Promise.all([
      syncAccountsWithBalance(payload.accounts),
      syncCategories(payload.categories),
      syncTransactions(payload.transactions),
    ]);
    await syncScheduledExpenses(payload.scheduledExpenses);
    if (typeof payload.netWorth === 'number') {
      rememberFinanceNetWorth(payload.netWorth);
    }
    // 叠本地 pending，避免慢 home 响应盖掉刚记账、尚未推上云的流水
    const withPending = (await overlayServerRowsPassthrough(
      'finance_transactions',
      apiTransactions as Record<string, unknown>[],
    )) as FinanceTransactionRow[];
    return {
      accounts,
      categories,
      transactions: mergeFinanceHomeTransactions(apiTransactions, withPending),
      historyHasMore: payload.historyHasMore === true,
      netWorth: typeof payload.netWorth === 'number' ? payload.netWorth : null,
      monthly: payload.monthly ?? null,
      fromApi: true,
    };
  };

  try {
    return await fetchAndApply();
  } catch (e) {
    if (opts?.serverFallback === false) throw e;
    // 冷启动/排队争用时首次 home 常瞬时失败，静默再试一次再回退本地
    try {
      if (opts?.signal?.aborted) throw e;
      await new Promise<void>((resolve) => setTimeout(resolve, 400));
      if (opts?.signal?.aborted) throw e;
      return await fetchAndApply();
    } catch (e2) {
      markPageLoadRestFailed();
      console.warn('[finance-page-api] home 失败，回退本地', e2);
      return readLocal();
    }
  }
}

/**
 * 合并 home API 窗口与本地 pending：同 id 以 pending/本地为准，并并入仅本地存在的新流水。
 * 纯函数，便于单测。
 */
export function mergeFinanceHomeTransactions(
  apiWindow: FinanceTransactionRow[],
  withPending: FinanceTransactionRow[],
): FinanceTransactionRow[] {
  const byId = new Map<string, FinanceTransactionRow>();
  for (const row of apiWindow) {
    const id = String(row?.id ?? '').trim();
    if (id) byId.set(id, row);
  }
  for (const row of withPending) {
    const id = String(row?.id ?? '').trim();
    if (!id) continue;
    byId.set(id, row);
  }
  return [...byId.values()];
}

export type FinanceRecentDaysData = {
  transactions: FinanceTransactionRow[];
  historyHasMore: boolean;
  fromApi: boolean;
};

export async function fetchFinanceRecentDays(opts: {
  before: string;
  days?: number;
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  signal?: AbortSignal;
  serverFallback?: boolean;
}): Promise<FinanceRecentDaysData> {
  try {
    const payload: FinanceRecentDaysPayload = await apiGetFinanceRecentDays({
      before: opts.before,
      days: opts.days ?? 3,
      dayBoundaryHour: opts.dayBoundaryHour,
      dayBoundaryMinute: opts.dayBoundaryMinute,
      signal: opts.signal,
    });
    const transactions = await syncTransactions(payload.transactions);
    return {
      transactions,
      historyHasMore: payload.historyHasMore === true,
      fromApi: true,
    };
  } catch (e) {
    if (opts.serverFallback === false) throw e;
    console.warn('[finance-page-api] recent-days 失败', e);
    return { transactions: [], historyHasMore: false, fromApi: false };
  }
}
