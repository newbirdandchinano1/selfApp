/**
 * finance-stats 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import {
  FoldCountUpText,
  FoldRiseIn,
  FOLD_MOTION_EASE,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { Layout } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  loadFinanceStats,
  type FinanceStatsData,
} from '@/hooks/finance/finance-stats-entity-writes';
import { addDays, formatYmd } from '@/lib/date';
import { analyzeFinanceBillSummaryFromText } from '@/lib/zhipu-image-parse';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert } from '@/lib/app-feedback';
type RangeTab = '周' | '月' | '年' | '自定义';
type CustomDateField = 'start' | 'end';
type PickerColumn = 'year' | 'month' | 'day';

const RANGE_TABS: RangeTab[] = ['周', '月', '年', '自定义'];
const MAX_CUSTOM_RANGE_DAYS = 731;
const PAGE_API_KEY = 'finance-stats';

const CAT_COLORS = ['#C8785C', '#9A7553', '#779887', '#8A7C95', '#B6B0A1', '#6D9A80', '#A4593F'];
const FIXED_CAT_RE = /居住|房租|房贷|水电|物业|保险|话费|网费|宽带|燃气|贷款|还款/;

function formatMoney(value: number) {
  return `¥${Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatMoneyShort(value: number) {
  const abs = Math.abs(value);
  if (abs >= 10000) {
    const wan = abs / 10000;
    return `¥${wan >= 100 ? wan.toFixed(0) : wan.toFixed(1).replace(/\.0$/, '')}万`;
  }
  if (abs >= 1000) {
    return `¥${abs.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}`;
  }
  return `¥${abs.toLocaleString('zh-CN', { maximumFractionDigits: abs % 1 ? 2 : 0 })}`;
}

function formatSignedMoney(value: number) {
  if (!Number.isFinite(value) || Math.abs(value) < 0.005) return '¥0.00';
  const sign = value > 0 ? '+' : '−';
  return `${sign}${formatMoney(value)}`;
}

function formatMonthDay(value: Date) {
  return `${value.getMonth() + 1}.${value.getDate()}`;
}

function formatChineseDate(value: Date) {
  return `${value.getFullYear()}年${value.getMonth() + 1}月${value.getDate()}日`;
}

function formatCustomDate(value: Date, shouldShowYear: boolean) {
  return shouldShowYear ? formatChineseDate(value) : `${value.getMonth() + 1}月${value.getDate()}日`;
}

function formatAxisDate(value: Date, shouldShowYear: boolean) {
  return shouldShowYear
    ? `${String(value.getFullYear()).slice(2)}.${value.getMonth() + 1}`
    : `${value.getMonth() + 1}.${value.getDate()}`;
}

function getDaySpan(start: Date, end: Date) {
  return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1);
}

function buildDateAxis(start: Date, end: Date, shouldShowYear: boolean) {
  const daySpan = getDaySpan(start, end);
  if (daySpan <= 7) {
    return Array.from({ length: daySpan }, (_, index) => formatAxisDate(addDays(start, index), shouldShowYear));
  }
  const maxTicks = daySpan > 90 ? 4 : 5;
  const offsets = new Set<number>();
  for (let index = 0; index < maxTicks; index += 1) {
    offsets.add(Math.round((daySpan - 1) * (index / (maxTicks - 1))));
  }
  return Array.from(offsets)
    .sort((a, b) => a - b)
    .map((offset) => formatAxisDate(addDays(start, offset), shouldShowYear));
}

function resolveRange(
  activeTab: RangeTab,
  currentDate: Date,
  customStartDate: Date,
  customEndDate: Date,
) {
  const start = new Date(currentDate);
  const end = new Date(currentDate);
  if (activeTab === '自定义') {
    start.setTime(customStartDate.getTime());
    end.setTime(customEndDate.getTime());
  } else if (activeTab === '周') {
    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
    end.setTime(start.getTime());
    end.setDate(start.getDate() + 6);
  } else if (activeTab === '年') {
    start.setMonth(0, 1);
    end.setMonth(11, 31);
  } else {
    start.setDate(1);
    end.setMonth(start.getMonth() + 1, 0);
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end, startYmd: formatYmd(start), endYmd: formatYmd(end) };
}

function shiftToPrevPeriod(
  activeTab: RangeTab,
  currentDate: Date,
  customStartDate: Date,
  customEndDate: Date,
) {
  if (activeTab === '自定义') {
    const days = getDaySpan(customStartDate, customEndDate);
    return {
      currentDate,
      customStartDate: addDays(customStartDate, -days),
      customEndDate: addDays(customEndDate, -days),
    };
  }
  const next = new Date(currentDate);
  if (activeTab === '周') next.setDate(next.getDate() - 7);
  else if (activeTab === '年') next.setFullYear(next.getFullYear() - 1);
  else next.setMonth(next.getMonth() - 1);
  return { currentDate: next, customStartDate, customEndDate };
}

export type FinanceStatsScreenModel = Record<string, any>;

export function useFinanceStatsScreen(): FinanceStatsScreenModel {

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ff, isDark, fonts: ffFonts } = useFinanceFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);

  const bg = ff.paper;
  const card = isDark ? ff.paper2 : ff.card;
  const text = ff.ink;
  const subtle = ff.muted;
  const faint = ff.faint;
  const line = ff.line;
  const pine = ff.pine;
  const incomeColor = ff.income;
  const expenseColor = ff.expense;
  const headerScrim = isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';
  const cellBg = isDark ? 'rgba(255,255,255,0.05)' : '#F5F0E5';
  const cellBorder = isDark ? line : '#E8DFCF';
  const trackBg = isDark ? 'rgba(255,255,255,0.08)' : '#EEE9DE';

  const [activeTab, setActiveTab] = React.useState<RangeTab>('月');
  const [currentDate, setCurrentDate] = React.useState(() => new Date());
  const [customStartDate, setCustomStartDate] = React.useState(() => addDays(new Date(), -6));
  const [customEndDate, setCustomEndDate] = React.useState(() => new Date());
  const [activeDatePicker, setActiveDatePicker] = React.useState<CustomDateField | null>(null);
  const [draftPickerDate, setDraftPickerDate] = React.useState(() => new Date());
  const [customDateError, setCustomDateError] = React.useState<string | null>(null);
  const [stats, setStats] = React.useState<FinanceStatsData | null>(null);
  const [prevBalance, setPrevBalance] = React.useState<number | null>(null);
  const [aiBillAnalysis, setAiBillAnalysis] = React.useState<string | null>(null);
  const [aiBillAnalysisError, setAiBillAnalysisError] = React.useState<string | null>(null);
  const [aiBillAnalysisBusy, setAiBillAnalysisBusy] = React.useState(false);
  /** 有数据后再挂载内容块，避免空态先播一遍、数据回来再播一遍 */
  const [contentReady, setContentReady] = React.useState(false);
  /** 仅随「已加载区间」变化；同区间 focus/pull 刷新不重挂载 */
  const [contentKey, setContentKey] = React.useState('');
  const skipNextFocusReloadRef = React.useRef(true);

  const range = React.useMemo(
    () => resolveRange(activeTab, currentDate, customStartDate, customEndDate),
    [activeTab, currentDate, customEndDate, customStartDate],
  );

  const statsGranularity = activeTab === '年' ? 'month' : ('day' as const);
  /** 内容块：等首包数据后再挂载并入场，避免空态+实态各播一次 */
  const motionOn = foldAnimate && contentReady;
  /** 顶栏控件首屏入场即可，不随区间数据重挂载 */
  const chromeMotionOn = foldAnimate;

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      const requestKey = `${range.startYmd}|${range.endYmd}`;
      await wrapLoad(async () => {
        try {
          const prevShift = shiftToPrevPeriod(activeTab, currentDate, customStartDate, customEndDate);
          const prevRange = resolveRange(
            activeTab,
            prevShift.currentDate,
            prevShift.customStartDate,
            prevShift.customEndDate,
          );
          const [data, prevData] = await Promise.all([
            loadFinanceStats({
              start: range.startYmd,
              end: range.endYmd,
              granularity: statsGranularity,
              categoryMode: 'both',
              rankMode: 'both',
              rankLimit: 5,
              recentDaysLimit: 31,
              excludeCorrections: true,
              serverFallback: true,
            }),
            loadFinanceStats({
              start: prevRange.startYmd,
              end: prevRange.endYmd,
              granularity: statsGranularity,
              categoryMode: 'expense',
              rankMode: 'expense',
              rankLimit: 1,
              recentDaysLimit: 1,
              excludeCorrections: true,
              serverFallback: true,
            }).catch(() => null),
          ]);
          setStats(data);
          setPrevBalance(prevData?.summary.balance ?? null);
          setContentKey((prev) => (prev === requestKey ? prev : requestKey));
          setContentReady(true);
        } catch (error) {
          console.warn('Failed to load finance stats:', error);
          setStats(null);
          setPrevBalance(null);
          setContentKey(requestKey);
          setContentReady(true);
        }
      }, forceRefresh);
    },
    [
      activeTab,
      currentDate,
      customEndDate,
      customStartDate,
      range.endYmd,
      range.startYmd,
      statsGranularity,
      wrapLoad,
    ],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  /** 首屏已由 useEffect 拉取；跳过第一次 focus，避免入场动画播两次 */
  useFocusEffect(
    React.useCallback(() => {
      if (skipNextFocusReloadRef.current) {
        skipNextFocusReloadRef.current = false;
        return;
      }
      void reload();
    }, [reload]),
  );

  const totalIncome = stats?.summary.income ?? 0;
  const totalExpense = stats?.summary.expense ?? 0;
  const balance = stats?.summary.balance ?? totalIncome - totalExpense;
  const txnCount = stats?.summary.txnCount ?? 0;
  const days = Math.max(1, stats?.summary.days ?? getDaySpan(range.start, range.end));
  const dailyAvgExpense = totalExpense / days;
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

  const balanceDeltaPct = React.useMemo(() => {
    if (prevBalance == null || Math.abs(prevBalance) < 0.01) return null;
    return ((balance - prevBalance) / Math.abs(prevBalance)) * 100;
  }, [balance, prevBalance]);

  const categoryData = React.useMemo(() => {
    return (stats?.categories.expense ?? []).slice(0, 6).map((item, index) => ({
      id: item.categoryId ?? `name:${item.name}`,
      name: item.name,
      percent: item.percent,
      amount: item.amount,
      color: CAT_COLORS[index % CAT_COLORS.length]!,
    }));
  }, [stats?.categories.expense]);

  const insight = React.useMemo(() => {
    const cats = stats?.categories.expense ?? [];
    const fixed = cats
      .filter((c) => FIXED_CAT_RE.test(c.name))
      .reduce((sum, c) => sum + c.amount, 0);
    const fixedPct = totalExpense > 0 ? (fixed / totalExpense) * 100 : 0;
    const flexible = Math.max(0, totalExpense - fixed);
    const maxDay = (stats?.billTable.recentDays ?? []).reduce(
      (max, row) => Math.max(max, row.expense),
      0,
    );
    const healthy = savingsRate >= 20 || (totalIncome > 0 && balance >= 0);
    return { fixedPct, flexible, maxDay, healthy };
  }, [balance, savingsRate, stats?.billTable.recentDays, stats?.categories.expense, totalExpense, totalIncome]);

  const trendPairs = React.useMemo(() => {
    const points = stats?.trend.points ?? [];
    const max = Math.max(...points.map((p) => Math.max(p.income, p.expense)), 1);
    const maxPairs = activeTab === '周' ? 7 : activeTab === '年' ? 12 : 14;
    const sampled =
      points.length <= maxPairs
        ? points
        : Array.from({ length: maxPairs }, (_, i) => {
            const idx = Math.round((i / (maxPairs - 1)) * (points.length - 1));
            return points[idx]!;
          });
    return sampled.map((p) => ({
      key: p.key,
      label: p.label,
      incomePct: (p.income / max) * 100,
      expensePct: (p.expense / max) * 100,
    }));
  }, [activeTab, stats?.trend.points]);

  const trendAxis = React.useMemo(() => {
    const isMonth = stats?.trend.granularity === 'month' || activeTab === '年';
    const shouldShowAxisYear = range.start.getFullYear() !== range.end.getFullYear();
    if (isMonth) return ['1月', '3月', '6月', '9月', '12月'];
    if (activeTab === '周') {
      return Array.from({ length: 7 }, (_, index) => formatMonthDay(addDays(range.start, index)));
    }
    return buildDateAxis(range.start, range.end, shouldShowAxisYear);
  }, [activeTab, range.end, range.start, stats?.trend.granularity]);

  const shouldShowCustomYear = range.start.getFullYear() !== range.end.getFullYear();
  const rangeLabel =
    activeTab === '年'
      ? `${range.start.getFullYear()}年`
      : activeTab === '自定义'
        ? `${formatCustomDate(range.start, shouldShowCustomYear)} - ${formatCustomDate(range.end, shouldShowCustomYear)}`
        : activeTab === '周'
          ? `${formatMonthDay(range.start)} - ${formatMonthDay(range.end)}`
          : `${range.start.getFullYear()}年${range.start.getMonth() + 1}月`;

  const headerSub =
    activeTab === '年'
      ? `ANALYSIS · ${range.start.getFullYear()}`
      : activeTab === '周' || activeTab === '自定义'
        ? `ANALYSIS · ${formatMonthDay(range.start)}–${formatMonthDay(range.end)}`
        : `ANALYSIS · ${range.start.getFullYear()}.${String(range.start.getMonth() + 1).padStart(2, '0')}`;

  const metaLeft = `${range.startYmd.slice(0, 7).replace('-', '.')}.${range.startYmd.slice(8)} – ${range.endYmd.slice(5).replace('-', '.')}`;
  const metaRight = `${txnCount} 笔 · 日均 ${formatMoneyShort(dailyAvgExpense)}`;

  const shiftRange = React.useCallback(
    (direction: -1 | 1) => {
      if (activeTab === '自定义') {
        const days = getDaySpan(customStartDate, customEndDate);
        setCustomStartDate((prev) => addDays(prev, direction * days));
        setCustomEndDate((prev) => addDays(prev, direction * days));
        return;
      }
      setCurrentDate((prev) => {
        const next = new Date(prev);
        if (activeTab === '周') next.setDate(next.getDate() + direction * 7);
        else if (activeTab === '年') next.setFullYear(next.getFullYear() + direction);
        else next.setMonth(next.getMonth() + direction);
        return next;
      });
    },
    [activeTab, customEndDate, customStartDate],
  );

  const openDatePicker = React.useCallback(
    (field: CustomDateField) => {
      setCustomDateError(null);
      setDraftPickerDate(new Date(field === 'start' ? customStartDate : customEndDate));
      setActiveDatePicker(field);
    },
    [customEndDate, customStartDate],
  );

  const adjustDraftDate = React.useCallback((column: PickerColumn, direction: -1 | 1) => {
    setDraftPickerDate((prev) => {
      const next = new Date(prev);
      if (column === 'year') next.setFullYear(next.getFullYear() + direction);
      else if (column === 'month') next.setMonth(next.getMonth() + direction);
      else next.setDate(next.getDate() + direction);
      return next;
    });
  }, []);

  const confirmDraftDate = React.useCallback(() => {
    if (!activeDatePicker) return;
    const nextDate = new Date(draftPickerDate);
    const nextStartDate = activeDatePicker === 'start' ? nextDate : customStartDate;
    const nextEndDate = activeDatePicker === 'end' ? nextDate : customEndDate;
    const normalizedStart = nextStartDate > nextEndDate ? nextDate : nextStartDate;
    const normalizedEnd = nextStartDate > nextEndDate ? nextDate : nextEndDate;
    if (getDaySpan(normalizedStart, normalizedEnd) > MAX_CUSTOM_RANGE_DAYS) {
      setCustomDateError('自定义日期跨度不能超过两年，请缩短开始日期和结束日期之间的范围');
      return;
    }
    setCustomStartDate(normalizedStart);
    setCustomEndDate(normalizedEnd);
    setCustomDateError(null);
    setActiveDatePicker(null);
  }, [activeDatePicker, customEndDate, customStartDate, draftPickerDate]);

  const billSummaryForAi = React.useMemo(() => {
    const parts: string[] = [];
    parts.push(`统计区间：${rangeLabel}（${range.startYmd} 至 ${range.endYmd}）`);
    parts.push(
      `收入合计 ${totalIncome.toFixed(2)} 元，支出合计 ${totalExpense.toFixed(2)} 元，结余 ${balance.toFixed(2)} 元，流水 ${txnCount} 笔（转账与余额校正未计入收支统计）。`,
    );
    if (!txnCount || !stats) return parts.join('\n');
    const expLines = (stats.categories.expense ?? [])
      .slice(0, 8)
      .map((item) => `  - 支出「${item.name}」：${item.amount.toFixed(2)} 元（${item.count} 笔）`);
    if (expLines.length) {
      parts.push('支出分类概览：');
      parts.push(...expLines);
    }
    const s = parts.join('\n');
    return s.length > 8000 ? `${s.slice(0, 8000)}\n…（摘要已截断）` : s;
  }, [balance, range.endYmd, range.startYmd, rangeLabel, stats, totalExpense, totalIncome, txnCount]);

  React.useEffect(() => {
    setAiBillAnalysis(null);
    setAiBillAnalysisError(null);
  }, [billSummaryForAi]);

  const runAiBillAnalysis = React.useCallback(async () => {
    setAiBillAnalysisBusy(true);
    setAiBillAnalysisError(null);
    try {
      const r = await analyzeFinanceBillSummaryFromText({
        summaryText: billSummaryForAi,
        maxAttempts: 12,
        retryDelayMs: 1000,
      });
      if (r.ok) setAiBillAnalysis(r.analysis);
      else setAiBillAnalysisError(r.error);
    } catch (e) {
      setAiBillAnalysisError(e instanceof Error ? e.message : String(e));
    } finally {
      setAiBillAnalysisBusy(false);
    }
  }, [billSummaryForAi]);

  const openDetail = React.useCallback(() => {
    router.push({
      pathname: '/finance-stats-detail',
      params: {
        start: range.startYmd,
        end: range.endYmd,
        tab: activeTab,
        label: rangeLabel,
      },
    });
  }, [activeTab, range.endYmd, range.startYmd, rangeLabel, router]);

  const scrollBottomPad = 40 + Math.max(insets.bottom, 12);

  return {
    activeDatePicker,
    activeTab,
    adjustDraftDate,
    aiBillAnalysis,
    aiBillAnalysisBusy,
    aiBillAnalysisError,
    balance,
    balanceDeltaPct,
    bg,
    billSummaryForAi,
    card,
    categoryData,
    cellBg,
    cellBorder,
    chromeMotionOn,
    confirmDraftDate,
    contentKey,
    contentReady,
    currentDate,
    customDateError,
    customEndDate,
    customStartDate,
    dailyAvgExpense,
    days,
    draftPickerDate,
    expenseColor,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    headerScrim,
    headerSub,
    incomeColor,
    insets,
    insight,
    isDark,
    line,
    metaLeft,
    metaRight,
    motionOn,
    openDatePicker,
    openDetail,
    pine,
    prevBalance,
    range,
    rangeLabel,
    refreshControl,
    reload,
    router,
    runAiBillAnalysis,
    savingsRate,
    scrollBottomPad,
    setActiveDatePicker,
    setActiveTab,
    setAiBillAnalysis,
    setAiBillAnalysisBusy,
    setAiBillAnalysisError,
    setContentKey,
    setContentReady,
    setCurrentDate,
    setCustomDateError,
    setCustomEndDate,
    setCustomStartDate,
    setDraftPickerDate,
    setPrevBalance,
    setStats,
    shiftRange,
    shouldShowCustomYear,
    skipNextFocusReloadRef,
    stats,
    statsGranularity,
    subtle,
    text,
    totalExpense,
    totalIncome,
    trackBg,
    trendAxis,
    trendPairs,
    txnCount,
    wrapLoad,
  };
}
