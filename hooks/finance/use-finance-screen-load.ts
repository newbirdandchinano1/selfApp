/**
 * 财务 Tab 加载与账本态（2.B.1）。
 * 账户/流水 reload、历史按日加载更多、滚动派生；主 Hook 只接线。
 */
import {
  loadFinanceAccountsWithBalance,
  loadFinanceFlowCategoryRows,
  loadFinanceTransactionRows,
} from '@/hooks/finance/finance-account-aggregation';
import {
  INITIAL_HISTORY_DAY_SLICES,
  LOAD_MORE_HISTORY_DAY_STEP,
  collectSortedDayKeys,
  computeHasMoreHistoryDays,
  filterHistoryDayKeys,
  filterTransactionsForDay,
  mergeFinanceTransactionsById,
  nextVisibleDayCount,
  shouldTriggerHistoryLoadMore,
  sliceVisibleDayKeySet,
  sortFinanceTransactionsDesc,
  type MainScrollNativeEvent,
} from '@/hooks/finance/finance-ledger-reload';
import { useLocalQuery } from '@/hooks/use-local-query';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import { loadFinanceLastUsedAccountId } from '@/lib/finance/finance-last-used-account';
import {
  DEFAULT_BUDGET_REFRESH_DAY,
  loadBudgetRefreshDay,
  loadMonthBudgetSettings,
  type MonthBudgetSetting,
} from '@/lib/finance/finance-monthly-budget';
import { fetchFinanceHome, fetchFinanceRecentDays } from '@/lib/finance-page-api';
import { loadFinanceSavingsGoal } from '@/lib/finance/finance-savings-goal';
import {
  loadScheduledFinanceExpenses,
  type ScheduledFinanceExpense,
} from '@/lib/finance/finance-scheduled-expense';
import type {
  FinanceAccountBalanceRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import { getLogicalLocalYmd, type TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import { reportTabBarScroll } from '@/lib/tab-bar-auto-hide';
import { LOCAL_TABLES, PAGE_API_KEY } from '@/hooks/finance/finance-screen-helpers';
import { markTabHomeUiLoadEnd, markTabHomeUiLoadStart } from '@/lib/page-api-ui-load-timing';
import React from 'react';

export type UseFinanceScreenLoadDeps = {
  calendarTodayYmd: string;
  financeDayBoundary: TasksDayBoundary;
};

export function useFinanceScreenLoad(deps: UseFinanceScreenLoadDeps) {
  const { calendarTodayYmd, financeDayBoundary } = deps;

  const { wrapLoad, resetSync } = usePageApiSync(PAGE_API_KEY);
  /** 用户在本页做过写操作后调用，下次聚焦时再从后端全量拉取 */
  const markPageDirty = resetSync;

  /** 首次数据未就绪前展示骨架屏，避免显示全 0 假数据 */
  const [initialFinanceLoadPending, setInitialFinanceLoadPending] = React.useState(true);
  const [financeTransactions, setFinanceTransactions] = React.useState<FinanceTransactionRow[]>([]);
  /** 服务端 home.monthly；有值时优先于本地 aggregateTransactions */
  const [serverMonthly, setServerMonthly] = React.useState<{ income: number; expense: number } | null>(
    null,
  );
  const [financeAccounts, setFinanceAccounts] = React.useState<FinanceAccountBalanceRow[]>([]);
  const financeTransactionsRef = React.useRef<FinanceTransactionRow[]>([]);
  const flowCategoryNamesRef = React.useRef<Record<string, string>>({});
  const financeAccountsRef = React.useRef<FinanceAccountBalanceRow[]>([]);
  /** 作废进行中的 reload，避免慢 home 覆盖刚记账后的本地列表 */
  const financeReloadGenerationRef = React.useRef(0);

  React.useLayoutEffect(() => {
    financeTransactionsRef.current = financeTransactions;
  }, [financeTransactions]);

  const [monthBudgetSettings, setMonthBudgetSettings] = React.useState<
    Record<string, MonthBudgetSetting>
  >({});
  /** 预算周期刷新日（每月几日起算新一周期），默认 1 日。 */
  const [budgetRefreshDay, setBudgetRefreshDay] = React.useState(DEFAULT_BUDGET_REFRESH_DAY);
  const [scheduledExpenses, setScheduledExpenses] = React.useState<ScheduledFinanceExpense[]>([]);
  const [savingsGoalTargetDate, setSavingsGoalTargetDate] = React.useState<string | null>(null);

  const [historyHasMoreRemote, setHistoryHasMoreRemote] = React.useState(false);
  const [visibleDayCount, setVisibleDayCount] = React.useState(INITIAL_HISTORY_DAY_SLICES);
  const [isLoadingMoreDays, setIsLoadingMoreDays] = React.useState(false);

  const invalidateFinanceReload = React.useCallback(() => {
    financeReloadGenerationRef.current += 1;
  }, []);

  const loadFinanceTransactions = React.useCallback(async (forceRefresh = false) => {
    const generation = financeReloadGenerationRef.current;
    try {
      const [rows, categories] = await Promise.all([
        loadFinanceTransactionRows({ forceRefresh, cacheOnly: true }),
        loadFinanceFlowCategoryRows({ cacheOnly: true }),
      ]);
      // 写后 invalidate 会抬 generation；避免慢读把新流水盖回旧列表
      if (generation !== financeReloadGenerationRef.current) return;
      flowCategoryNamesRef.current = Object.fromEntries(categories.map((c) => [c.id, c.name]));
      financeTransactionsRef.current = rows;
      setFinanceTransactions(rows);
    } catch (error) {
      if (generation !== financeReloadGenerationRef.current) return;
      console.warn('Failed to load finance transactions:', error);
      flowCategoryNamesRef.current = {};
      financeTransactionsRef.current = [];
      setFinanceTransactions([]);
    }
  }, []);

  /**
   * 写后立刻刷列表：只读本地 SQLite，不经 wrapLoad。
   * markPageDirty 会清会话；若再走 wrapLoad 会误触发 page REST，且可能复用 stale inflight，
   * 导致新记账偶发不出现在列表（网络慢/失败时更明显）。
   * 聚焦 / 下拉仍走 reloadPage（wrapLoad）。
   */
  const reloadFinanceTransactions = React.useCallback(
    async (_forceRefresh = false) => {
      await loadFinanceTransactions(false);
    },
    [loadFinanceTransactions],
  );

  const loadFinanceAccounts = React.useCallback(async () => {
    const generation = financeReloadGenerationRef.current;
    try {
      const rows = await loadFinanceAccountsWithBalance();
      if (generation !== financeReloadGenerationRef.current) return;
      financeAccountsRef.current = rows;
      setFinanceAccounts(rows);
    } catch (error) {
      if (generation !== financeReloadGenerationRef.current) return;
      console.warn('Failed to load finance accounts:', error);
      financeAccountsRef.current = [];
      setFinanceAccounts([]);
    }
  }, []);

  const reloadFinanceAccounts = React.useCallback(
    async (_forceRefresh = false) => {
      await loadFinanceAccounts();
    },
    [loadFinanceAccounts],
  );

  const getDayKey = React.useCallback(
    (value: Date) => getLogicalLocalYmd(value, financeDayBoundary),
    [financeDayBoundary],
  );

  const sortedTransactions = React.useMemo(
    () => sortFinanceTransactionsDesc(financeTransactions),
    [financeTransactions],
  );

  const todayDayKey = calendarTodayYmd;
  const sortedDayKeys = React.useMemo(
    () => collectSortedDayKeys(sortedTransactions, getDayKey, calendarTodayYmd),
    [getDayKey, calendarTodayYmd, sortedTransactions],
  );
  const historyDayKeys = React.useMemo(
    () => filterHistoryDayKeys(sortedDayKeys, todayDayKey),
    [sortedDayKeys, todayDayKey],
  );
  const hasMoreHistoryDays = computeHasMoreHistoryDays(
    visibleDayCount,
    historyDayKeys.length,
    historyHasMoreRemote,
  );
  const visibleDayKeySet = React.useMemo(
    () => sliceVisibleDayKeySet(historyDayKeys, visibleDayCount),
    [historyDayKeys, visibleDayCount],
  );

  const todayTxns = React.useMemo(
    () => filterTransactionsForDay(financeTransactions, calendarTodayYmd, getDayKey),
    [calendarTodayYmd, financeTransactions, getDayKey],
  );

  React.useEffect(() => {
    setVisibleDayCount(INITIAL_HISTORY_DAY_SLICES);
    setIsLoadingMoreDays(false);
  }, [todayDayKey, financeTransactions.length]);

  const loadMoreHistoryDays = React.useCallback(() => {
    if (!hasMoreHistoryDays || isLoadingMoreDays) {
      return;
    }
    setIsLoadingMoreDays(true);
    if (visibleDayCount < historyDayKeys.length) {
      setVisibleDayCount((prev) =>
        nextVisibleDayCount(prev, LOAD_MORE_HISTORY_DAY_STEP, historyDayKeys.length),
      );
      setIsLoadingMoreDays(false);
      return;
    }
    const oldest = historyDayKeys[historyDayKeys.length - 1] ?? todayDayKey;
    void (async () => {
      try {
        const more = await fetchFinanceRecentDays({
          before: oldest,
          days: LOAD_MORE_HISTORY_DAY_STEP,
          // 未勾选财务日界时为 0:00；勾选后与侧边栏日界一致
          dayBoundaryHour: financeDayBoundary.hour,
          dayBoundaryMinute: financeDayBoundary.minute,
          serverFallback: true,
        });
        if (more.transactions.length > 0) {
          const merged = mergeFinanceTransactionsById(
            financeTransactionsRef.current,
            more.transactions,
          );
          financeTransactionsRef.current = merged;
          setFinanceTransactions(merged);
        }
        setHistoryHasMoreRemote(more.historyHasMore);
        setVisibleDayCount((prev) => prev + LOAD_MORE_HISTORY_DAY_STEP);
      } catch (e) {
        console.warn('Failed to load more finance history days:', e);
        setHistoryHasMoreRemote(false);
      } finally {
        setIsLoadingMoreDays(false);
      }
    })();
  }, [
    financeDayBoundary.hour,
    financeDayBoundary.minute,
    hasMoreHistoryDays,
    historyDayKeys,
    isLoadingMoreDays,
    todayDayKey,
    visibleDayCount,
  ]);

  const handleMainScroll = React.useCallback(
    (event: { nativeEvent: MainScrollNativeEvent }) => {
      const native = event.nativeEvent;
      reportTabBarScroll(native.contentOffset.y);
      if (!hasMoreHistoryDays || isLoadingMoreDays) {
        return;
      }
      if (shouldTriggerHistoryLoadMore(native)) {
        loadMoreHistoryDays();
      }
    },
    [hasMoreHistoryDays, isLoadingMoreDays, loadMoreHistoryDays],
  );

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      // 只快照、不自增：自增会误伤写后立刻触发的本地 reloadFinance*
      // 作废慢 home 仅靠 invalidateFinanceReload（记账前/写后会抬 generation）
      const generation = financeReloadGenerationRef.current;
      const isStale = () => generation !== financeReloadGenerationRef.current;

      return wrapLoad(async () => {
        try {
          // 设置读取失败不阻断首页；避免与 home 争用冷启动登录/队列
          let rd = 1;
          try {
            const settings = await loadMonthBudgetSettings();
            if (isStale()) return;
            setMonthBudgetSettings(settings);
          } catch (e) {
            console.warn('[finance] loadMonthBudgetSettings failed', e);
          }
          try {
            rd = await loadBudgetRefreshDay();
            if (isStale()) return;
            setBudgetRefreshDay(rd);
          } catch (e) {
            console.warn('[finance] loadBudgetRefreshDay failed', e);
          }
          try {
            await loadFinanceLastUsedAccountId();
          } catch (e) {
            console.warn('[finance] loadFinanceLastUsedAccountId failed', e);
          }
          if (isStale()) return;

          // 未同步或强制刷新：走后端 home；已有列表时本地重读（含刚记账的 pending）
          if (forceRefresh || !financeTransactionsRef.current.length) {
            const home = await fetchFinanceHome({
              logicalToday: calendarTodayYmd,
              dayBoundaryHour: financeDayBoundary.hour,
              dayBoundaryMinute: financeDayBoundary.minute,
              historyDays: INITIAL_HISTORY_DAY_SLICES,
              daysBack: 90,
              budgetRefreshDay: rd,
              serverFallback: true,
              forceRefresh,
            });
            if (isStale()) return;
            flowCategoryNamesRef.current = Object.fromEntries(
              home.categories.map((c) => [c.id, c.name]),
            );
            financeTransactionsRef.current = home.transactions;
            setFinanceTransactions(home.transactions);
            setServerMonthly(home.fromApi && home.monthly ? home.monthly : null);
            // 首页账户一律再走本地规范化（负债类型/余额），避免直接使用 API 原始行漏计总负债
            const normalizedAccounts = await loadFinanceAccountsWithBalance({ cacheOnly: true });
            if (isStale()) return;
            financeAccountsRef.current = normalizedAccounts;
            setFinanceAccounts(normalizedAccounts);
            setHistoryHasMoreRemote(home.historyHasMore);
            setVisibleDayCount(INITIAL_HISTORY_DAY_SLICES);
          } else {
            setServerMonthly(null);
            await Promise.all([loadFinanceTransactions(), loadFinanceAccounts()]);
            if (isStale()) return;
          }

          const [scheduled, savingsGoal] = await Promise.all([
            loadScheduledFinanceExpenses(),
            loadFinanceSavingsGoal(),
          ]);
          if (isStale()) return;
          setScheduledExpenses(scheduled);
          setSavingsGoalTargetDate(savingsGoal?.targetDate ?? null);
        } catch (e) {
          console.warn('Finance tab refresh failed:', e);
          throw e;
        }
      }, forceRefresh);
    },
    [
      calendarTodayYmd,
      financeDayBoundary.hour,
      financeDayBoundary.minute,
      loadFinanceAccounts,
      loadFinanceTransactions,
      wrapLoad,
    ],
  );

  const reloadPage = React.useCallback(
    async (forceRefresh = false) => {
      markTabHomeUiLoadStart(PAGE_API_KEY, { forceRefresh });
      try {
        const result = await reload(forceRefresh);
        if (!result.ok || result.restFailed) {
          setInitialFinanceLoadPending(false);
          markTabHomeUiLoadEnd(PAGE_API_KEY);
          return;
        }
        setInitialFinanceLoadPending(false);
        markTabHomeUiLoadEnd(PAGE_API_KEY);
      } catch {
        setInitialFinanceLoadPending(false);
        markTabHomeUiLoadEnd(PAGE_API_KEY);
      }
    },
    [reload],
  );

  usePageFocusReload(PAGE_API_KEY, reloadPage, { observeLocal: false });
  useLocalQuery(LOCAL_TABLES, () => {
    void reloadPage(false);
  });

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reloadPage);

  return {
    PAGE_API_KEY,
    markPageDirty,
    wrapLoad,
    initialFinanceLoadPending,
    setInitialFinanceLoadPending,
    financeTransactions,
    setFinanceTransactions,
    financeTransactionsRef,
    serverMonthly,
    setServerMonthly,
    financeAccounts,
    setFinanceAccounts,
    financeAccountsRef,
    flowCategoryNamesRef,
    financeReloadGenerationRef,
    invalidateFinanceReload,
    monthBudgetSettings,
    setMonthBudgetSettings,
    budgetRefreshDay,
    setBudgetRefreshDay,
    scheduledExpenses,
    setScheduledExpenses,
    savingsGoalTargetDate,
    setSavingsGoalTargetDate,
    historyHasMoreRemote,
    visibleDayCount,
    isLoadingMoreDays,
    hasMoreHistoryDays,
    visibleDayKeySet,
    historyDayKeys,
    sortedDayKeys,
    sortedTransactions,
    todayDayKey,
    todayTxns,
    getDayKey,
    loadFinanceTransactions,
    reloadFinanceTransactions,
    loadFinanceAccounts,
    reloadFinanceAccounts,
    loadMoreHistoryDays,
    handleMainScroll,
    reload,
    reloadPage,
    refreshControl,
  };
}

export type FinanceScreenLoadModel = ReturnType<typeof useFinanceScreenLoad>;
