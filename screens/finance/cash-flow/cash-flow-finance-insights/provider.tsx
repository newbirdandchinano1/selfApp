import { buildCashFlowAiSummaryText, type CashFlowMetrics } from '@/hooks/bridges/cash-flow/cash-flow-metrics';
import { formatYmd } from '@/lib/date';
import { aggregateTransactions, isAggregatableFinanceTxn } from '@/hooks/bridges/finance-aggregate';
import { ymdFromDatetime } from '@/hooks/bridges/api-read-helpers';
import { buildSavingsForecastSeries, computeNetWorthTotal } from '@/hooks/bridges/finance-net-worth';
import {
  loadFinanceCatalogForCashFlow,
  loadFinanceInsightsForCashFlow,
  loadFinanceTransactionsRangeForCashFlow,
} from '@/hooks/finance/cash-flow-entity-writes';
import type { FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';
import {
  analyzeAiFinanceDashboardFromText,
  type AiFinanceDashboardPayload,
} from '@/hooks/bridges/zhipu-image-parse';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const AI_FINANCE_CACHE_KEY = 'ai_finance_dashboard_cache_v2';

type FinanceInsightsContextValue = {
  aiDashboard: AiFinanceDashboardPayload | null;
  aiLoading: boolean;
  aiError: string | null;
  analysisStale: boolean;
  displayHealthScore: number;
  fallbackHealthScore: number;
  healthSummary: string | null;
  savingsForecastSeries: number[];
  incomeForecastSeries: number[];
  surplusForecastSeries: number[];
  savingsForecastTimeline: Array<{ key: string; label: string; isForecast: boolean }>;
  incomeForecastTimeline: Array<{ key: string; label: string; isForecast: boolean }>;
  bootReady: boolean;
  runAiAnalysis: () => void;
  formatCurrency: (value: number) => string;
};

const FinanceInsightsContext = createContext<FinanceInsightsContextValue | null>(null);

export function useFinanceInsights() {
  const ctx = useContext(FinanceInsightsContext);
  if (!ctx) throw new Error('CashFlowFinanceInsightsProvider missing');
  return ctx;
}

/** 看板英雄卡健康分标签等轻量消费 */
export function useCashFlowHealthScore() {
  const { displayHealthScore, aiLoading, fallbackHealthScore } = useFinanceInsights();
  return { displayHealthScore, aiLoading, fallbackHealthScore };
}

export type ThemeProps = {
  surface: string;
  text: string;
  subtle: string;
  border: string;
  isDark: boolean;
};

export function CashFlowFinanceInsightsProvider({
  cashFlowState,
  cashFlowMetrics,
  refreshSignal,
  children,
}: {
  cashFlowState: CashFlowState;
  cashFlowMetrics: CashFlowMetrics;
  refreshSignal?: number;
  children: React.ReactNode;
}) {
  const [aiDashboard, setAiDashboard] = useState<AiFinanceDashboardPayload | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savedDigest, setSavedDigest] = useState<string | null>(null);
  const [bootReady, setBootReady] = useState(false);
  const aiReqRef = useRef(0);

  const [monthlyIncome, setMonthlyIncome] = useState(0);
  const [monthlyExpense, setMonthlyExpense] = useState(0);
  const [monthlySavingsDelta, setMonthlySavingsDelta] = useState(0);
  const [past6Net, setPast6Net] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [past6Income, setPast6Income] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [past6MonthKeys, setPast6MonthKeys] = useState<string[]>(['', '', '', '', '', '']);
  const [currentNetWorth, setCurrentNetWorth] = useState(0);
  const [financeTransactions, setFinanceTransactions] = useState<FinanceTransactionRow[]>([]);
  const [expenseBreakdownRows, setExpenseBreakdownRows] = useState<Array<{ name: string; amount: number; pct: number }>>([]);
  const [savingsForecastTimeline, setSavingsForecastTimeline] = useState<
    Array<{ key: string; label: string; isForecast: boolean }>
  >([]);
  const [incomeForecastTimeline, setIncomeForecastTimeline] = useState<
    Array<{ key: string; label: string; isForecast: boolean }>
  >([]);

  const formatCurrency = useCallback(
    (value: number) => `¥${value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`,
    [],
  );

  const cashFlowAiBlock = useMemo(
    () => buildCashFlowAiSummaryText(cashFlowState, cashFlowMetrics),
    [cashFlowState, cashFlowMetrics],
  );

  const reloadFinanceData = useCallback(async () => {
    setBootReady(false);
    try {
      const insights = await loadFinanceInsightsForCashFlow({ months: 6, serverFallback: true });
      const end = new Date();
      const start = new Date(end.getFullYear(), end.getMonth() - 6, 1);
      const [txnResult, catalog] = await Promise.all([
        loadFinanceTransactionsRangeForCashFlow({
          start: formatYmd(start),
          end: formatYmd(end),
          serverFallback: true,
        }),
        loadFinanceCatalogForCashFlow({ serverFallback: true }),
      ]);
      const transactions = txnResult.transactions;
      const categories = catalog.categories;
      const accounts = catalog.accounts;
      setFinanceTransactions(transactions);
      setCurrentNetWorth(
        typeof insights?.netWorth === 'number' ? insights.netWorth : computeNetWorthTotal(accounts),
      );

      const now = new Date();
      const monthKey = (date: Date) =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const thisKey = monthKey(now);
      const prevKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      const monthStarts = Array.from(
        { length: 6 },
        (_, idx) => new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1),
      );
      const pastKeys = monthStarts.map(monthKey);

      const serverMonthly = Array.isArray(insights?.monthly) ? insights.monthly : null;
      const useServer = Boolean(insights?.fromApi && serverMonthly && serverMonthly.length > 0);

      let thisIncome = 0;
      let thisExpense = 0;
      let prevIncome = 0;
      let prevExpense = 0;
      const monthIncome = new Map<string, number>();
      const monthExpense = new Map<string, number>();
      pastKeys.forEach((key) => {
        monthIncome.set(key, 0);
        monthExpense.set(key, 0);
      });

      if (useServer && serverMonthly) {
        for (const row of serverMonthly) {
          monthIncome.set(row.key, row.income);
          monthExpense.set(row.key, row.expense);
        }
        thisIncome = monthIncome.get(thisKey) ?? 0;
        thisExpense = monthExpense.get(thisKey) ?? 0;
        prevIncome = monthIncome.get(prevKey) ?? 0;
        prevExpense = monthExpense.get(prevKey) ?? 0;
      } else {
        const rangeStart = formatYmd(monthStarts[0]!);
        const rangeEnd = formatYmd(end);
        const agg = aggregateTransactions(transactions, { start: rangeStart, end: rangeEnd });
        for (const [mk, bucket] of agg.byMonth) {
          if (!monthIncome.has(mk)) continue;
          monthIncome.set(mk, bucket.income);
          monthExpense.set(mk, bucket.expense);
        }
        thisIncome = monthIncome.get(thisKey) ?? 0;
        thisExpense = monthExpense.get(thisKey) ?? 0;
        prevIncome = monthIncome.get(prevKey) ?? 0;
        prevExpense = monthExpense.get(prevKey) ?? 0;
      }

      const thisSavingsRate = thisIncome > 0 ? ((thisIncome - thisExpense) / thisIncome) * 100 : 0;
      const prevSavingsRate = prevIncome > 0 ? ((prevIncome - prevExpense) / prevIncome) * 100 : 0;

      setMonthlyIncome(thisIncome);
      setMonthlyExpense(thisExpense);
      setMonthlySavingsDelta(thisSavingsRate - prevSavingsRate);

      const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));
      if (useServer && Array.isArray(insights?.categoryTop) && insights.categoryTop.length > 0) {
        setExpenseBreakdownRows(
          insights.categoryTop.slice(0, 5).map((row) => ({
            name: row.name || '未分类',
            amount: row.amount,
            pct: thisExpense > 0 ? row.amount / thisExpense : 0,
          })),
        );
      } else {
        const expenseBucket = new Map<string, number>();
        const thisMonthStartYmd = formatYmd(new Date(now.getFullYear(), now.getMonth(), 1));
        const thisMonthEndYmd = formatYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0));
        for (const txn of transactions) {
          if (!isAggregatableFinanceTxn(txn) || txn.transaction_type !== 'expense') continue;
          const day = ymdFromDatetime(txn.happened_at);
          if (!day || day < thisMonthStartYmd || day > thisMonthEndYmd) continue;
          const categoryKey = txn.flow_category_id ?? 'uncategorized';
          expenseBucket.set(categoryKey, (expenseBucket.get(categoryKey) ?? 0) + Math.abs(txn.amount));
        }
        setExpenseBreakdownRows(
          Array.from(expenseBucket.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([categoryId, amount]) => ({
              name: categoryNameMap.get(categoryId) ?? '未分类',
              amount,
              pct: thisExpense > 0 ? amount / thisExpense : 0,
            })),
        );
      }

      setPast6Net(
        pastKeys.map((key) => (monthIncome.get(key) ?? 0) - (monthExpense.get(key) ?? 0)),
      );
      setPast6Income(pastKeys.map((key) => monthIncome.get(key) ?? 0));
      setPast6MonthKeys(pastKeys);

      const timeline = Array.from({ length: 12 }, (_, idx) => {
        const date = new Date(now.getFullYear(), now.getMonth() - 5 + idx, 1);
        return {
          key: monthKey(date),
          label: `${date.getMonth() + 1}月`,
          isForecast: idx > 5,
        };
      });
      setSavingsForecastTimeline(timeline);
      setIncomeForecastTimeline(timeline);
    } catch (error) {
      console.warn('Failed to load finance data for insights:', error);
      setMonthlyIncome(0);
      setMonthlyExpense(0);
      setMonthlySavingsDelta(0);
      setExpenseBreakdownRows([]);
      setPast6Net([0, 0, 0, 0, 0, 0]);
      setPast6Income([0, 0, 0, 0, 0, 0]);
      setPast6MonthKeys(['', '', '', '', '', '']);
      setCurrentNetWorth(0);
      setFinanceTransactions([]);
      setSavingsForecastTimeline([]);
      setIncomeForecastTimeline([]);
    } finally {
      setBootReady(true);
    }
  }, []);

  useEffect(() => {
    void reloadFinanceData();
  }, [reloadFinanceData, refreshSignal]);

  useEffect(() => {
    if (!bootReady) return;
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(AI_FINANCE_CACHE_KEY);
        if (cancelled || !raw) return;
        const parsed = JSON.parse(raw) as { digest?: string; payload?: AiFinanceDashboardPayload };
        if (parsed?.payload) {
          setAiDashboard(parsed.payload);
          if (typeof parsed.digest === 'string') setSavedDigest(parsed.digest);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bootReady]);

  const aiFinanceDigest = useMemo(() => {
    const lines: string[] = [];
    const now = new Date();
    lines.push(`锚点：${now.getFullYear()}年${now.getMonth() + 1}月（应用内「本月」）`);
    lines.push(`本月收入(元): ${monthlyIncome.toFixed(2)}`);
    lines.push(`本月支出(元): ${monthlyExpense.toFixed(2)}`);
    const savingRate = monthlyIncome > 0 ? ((monthlyIncome - monthlyExpense) / monthlyIncome) * 100 : null;
    lines.push(savingRate != null ? `隐含储蓄率: ${savingRate.toFixed(1)}%` : '隐含储蓄率: 无（本月收入为0）');
    lines.push(`储蓄率口径较上月变化(百分点): ${monthlySavingsDelta.toFixed(2)}（由应用对比上月同口径算出）`);
    lines.push('过去 6 个月（由旧到新；用于生成 12 点序列的前 6 个月，单位元）：');
    for (let i = 0; i < 6; i += 1) {
      const mk = past6MonthKeys[i]?.trim() || `第${i + 1}段`;
      lines.push(
        `  - ${mk}: 月收入 ${(past6Income[i] ?? 0).toFixed(2)} ，月净储蓄(收入−支出) ${(past6Net[i] ?? 0).toFixed(2)}`,
      );
    }
    if (!expenseBreakdownRows.length) {
      lines.push('本月可聚合的支出分类：暂无或支出为0。');
    } else {
      lines.push('本月支出分类 TOP:');
      expenseBreakdownRows.forEach((r) =>
        lines.push(`  - ${r.name}: ${r.amount.toFixed(2)} 元，占本月支出 ${(r.pct * 100).toFixed(1)}%`),
      );
    }
    lines.push('');
    lines.push('---');
    lines.push('【现金流图·月度模型】（与记账流水独立口径，用于补充主动/被动收入、资产负债与自由现金流视角）');
    lines.push(cashFlowAiBlock);
    return lines.join('\n');
  }, [
    cashFlowAiBlock,
    expenseBreakdownRows,
    monthlyExpense,
    monthlyIncome,
    monthlySavingsDelta,
    past6Income,
    past6MonthKeys,
    past6Net,
  ]);

  const fallbackHealthScore = useMemo(() => {
    if (monthlyIncome <= 0) return monthlyExpense > 0 ? 48 : 55;
    const rate = Math.max(0, Math.min(1, (monthlyIncome - monthlyExpense) / monthlyIncome));
    return Math.round(42 + rate * 52);
  }, [monthlyExpense, monthlyIncome]);

  const displayHealthScore = aiDashboard?.health_score ?? fallbackHealthScore;
  const analysisStale = !!(savedDigest && savedDigest !== aiFinanceDigest);

  const savingsForecastSeries = useMemo(
    () =>
      buildSavingsForecastSeries({
        currentNetWorth,
        transactions: financeTransactions,
        freeCashFlow: cashFlowMetrics.freeCashFlow,
      }),
    [cashFlowMetrics.freeCashFlow, currentNetWorth, financeTransactions],
  );
  const incomeForecastSeries = useMemo(
    () => aiDashboard?.income_forecast_12 ?? Array.from({ length: 12 }, () => 0),
    [aiDashboard],
  );
  const surplusForecastSeries = useMemo(
    () => aiDashboard?.surplus_forecast_12 ?? Array.from({ length: 12 }, () => 0),
    [aiDashboard],
  );

  const runAiAnalysis = useCallback(() => {
    const seq = ++aiReqRef.current;
    setAiLoading(true);
    setAiError(null);
    void (async () => {
      try {
        const r = await analyzeAiFinanceDashboardFromText({
          summaryText: aiFinanceDigest,
          past6NetSavings: past6Net,
          past6Income,
          maxAttempts: 12,
          retryDelayMs: 1000,
        });
        if (seq !== aiReqRef.current) return;
        if (r.ok) {
          setAiDashboard(r.data);
          setSavedDigest(aiFinanceDigest);
          try {
            await AsyncStorage.setItem(
              AI_FINANCE_CACHE_KEY,
              JSON.stringify({ digest: aiFinanceDigest, savedAt: Date.now(), payload: r.data }),
            );
          } catch {
            /* ignore */
          }
        } else {
          setAiError(r.error);
        }
      } catch (e) {
        if (seq === aiReqRef.current) {
          setAiError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (seq === aiReqRef.current) setAiLoading(false);
      }
    })();
  }, [aiFinanceDigest, past6Income, past6Net]);

  const healthSummary = aiDashboard?.health_summary ?? null;

  const value = useMemo<FinanceInsightsContextValue>(
    () => ({
      aiDashboard,
      aiLoading,
      aiError,
      analysisStale,
      displayHealthScore,
      fallbackHealthScore,
      healthSummary,
      savingsForecastSeries,
      incomeForecastSeries,
      surplusForecastSeries,
      savingsForecastTimeline,
      incomeForecastTimeline,
      bootReady,
      runAiAnalysis,
      formatCurrency,
    }),
    [
      aiDashboard,
      aiLoading,
      aiError,
      analysisStale,
      displayHealthScore,
      fallbackHealthScore,
      healthSummary,
      savingsForecastSeries,
      incomeForecastSeries,
      surplusForecastSeries,
      savingsForecastTimeline,
      incomeForecastTimeline,
      bootReady,
      runAiAnalysis,
      formatCurrency,
    ],
  );

  return <FinanceInsightsContext.Provider value={value}>{children}</FinanceInsightsContext.Provider>;
}
