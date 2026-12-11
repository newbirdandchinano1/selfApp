/**
 * 财务页 API · 账户详情专口。
 * 禁止 UI 文案/组件状态。
 */
import type {
  FinanceAccountBalanceRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import {
  apiGetFinanceAccountDetail,
  type FinanceAccountDetailPayload,
} from '@/lib/api-client';
import {
  syncAccountsWithBalance,
  syncTransactions,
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
