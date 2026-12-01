/**
 * 财务页 API · catalog（账户/类型/分类 + 定期支出灌库）。
 * 禁止 UI 文案/组件状态。
 */
import { shouldSkipPageNetwork } from '@/lib/page-api-fetch';
import type { PageApiFetchOpts } from '@/lib/page-api-types';
import { apiGetFinanceCatalog, type FinanceCatalogPayload } from '@/lib/api-client';
import type {
  FinanceAccountBalanceRow,
  FinanceAccountTypeRow,
  FinanceFlowCategoryRow,
} from '@/lib/repositories/finance/finance.types';
import {
  syncAccountsWithBalance,
  syncAccountTypes,
  syncCategories,
  syncScheduledExpenses,
} from '@/lib/finance/finance-page-api-sync';

export type FinanceCatalogData = {
  accounts: FinanceAccountBalanceRow[];
  accountTypes: FinanceAccountTypeRow[];
  categories: FinanceFlowCategoryRow[];
  fromApi: boolean;
};

export async function fetchFinanceCatalog(
  opts?: PageApiFetchOpts,
): Promise<FinanceCatalogData> {
  const readLocal = async (): Promise<FinanceCatalogData> => {
    const { getFinanceAccountsWithBalance, getFinanceAccountTypes, getFinanceFlowCategories } =
      await import('@/lib/repositories/finance/finance');
    const [accounts, accountTypes, categories] = await Promise.all([
      getFinanceAccountsWithBalance({ cacheOnly: true }),
      getFinanceAccountTypes({ cacheOnly: true }),
      getFinanceFlowCategories({ cacheOnly: true }),
    ]);
    return { accounts, accountTypes, categories, fromApi: false };
  };

  if (shouldSkipPageNetwork({ forceLocal: opts?.forceLocal, forceRefresh: opts?.forceRefresh })) {
    return readLocal();
  }

  try {
    const payload: FinanceCatalogPayload = await apiGetFinanceCatalog({ signal: opts?.signal });
    const [accounts, accountTypes, categories] = await Promise.all([
      syncAccountsWithBalance(payload.accounts),
      syncAccountTypes(payload.accountTypes),
      syncCategories(payload.categories),
    ]);
    await syncScheduledExpenses(payload.scheduledExpenses);
    return { accounts, accountTypes, categories, fromApi: true };
  } catch (e) {
    if (opts?.serverFallback === false) throw e;
    console.warn('[finance-page-api] catalog 失败，回退本地', e);
    return readLocal();
  }
}
