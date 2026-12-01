/**
 * finance-stats-detail 业务 Hook（2.G.5）：无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import {
  ANALYSIS_CACHE_KEY,
  INITIAL_VISIBLE_DAYS,
  PAGE_API_KEY,
  formatFallbackEnd,
  formatFallbackStart,
  formatRankMeta,
  formatRankMoney,
} from '@/hooks/finance/finance-stats-detail-derived';
import {
  loadFinanceStats,
  type FinanceStatsData,
} from '@/hooks/finance/finance-stats-entity-writes';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { Alert } from '@/lib/app-feedback';
import { analyzeFinanceBillSummaryFromText } from '@/lib/zhipu-image-parse';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type FinanceStatsDetailScreenModel = Record<string, any>;

export function useFinanceStatsDetailScreen(): FinanceStatsDetailScreenModel {
  const router = useRouter();
  const params = useLocalSearchParams<{
    start?: string;
    end?: string;
    tab?: string;
    label?: string;
  }>();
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
  const trackBg = isDark ? 'rgba(255,255,255,0.08)' : '#EEE8DC';
  const motionOn = foldAnimate;

  const startYmd = typeof params.start === 'string' ? params.start : formatFallbackStart();
  const endYmd = typeof params.end === 'string' ? params.end : formatFallbackEnd();
  const rangeLabel =
    typeof params.label === 'string' && params.label.trim()
      ? params.label
      : `${startYmd} – ${endYmd}`;

  const [stats, setStats] = React.useState<FinanceStatsData | null>(null);
  const [expandedDays, setExpandedDays] = React.useState(false);
  const [aiText, setAiText] = React.useState<string | null>(null);
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);
  const [entranceKey, setEntranceKey] = React.useState(0);
  const [saving, setSaving] = React.useState(false);

  const granularity = startYmd.slice(0, 4) !== endYmd.slice(0, 4) || params.tab === '年' ? 'month' : 'day';

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        try {
          const data = await loadFinanceStats({
            start: startYmd,
            end: endYmd,
            granularity: granularity === 'month' ? 'month' : 'day',
            categoryMode: 'both',
            rankMode: 'both',
            rankLimit: 8,
            recentDaysLimit: 31,
            excludeCorrections: true,
            serverFallback: true,
          });
          setStats(data);
          setEntranceKey((k) => k + 1);
        } catch (error) {
          console.warn('Failed to load finance stats detail:', error);
          setStats(null);
        }
      }, forceRefresh);
    },
    [endYmd, granularity, startYmd, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

  const dailyRows = React.useMemo(() => {
    const recent = [...(stats?.billTable.recentDays ?? [])].sort((a, b) => (a.day < b.day ? 1 : -1));
    return recent;
  }, [stats?.billTable.recentDays]);

  const visibleRows = expandedDays ? dailyRows : dailyRows.slice(0, INITIAL_VISIBLE_DAYS);
  const hiddenCount = Math.max(0, dailyRows.length - INITIAL_VISIBLE_DAYS);
  const daysWithRecord = dailyRows.filter((r) => r.income > 0 || r.expense > 0).length;

  const expenseRank = React.useMemo(() => {
    const side = stats?.ranking.expense ?? [];
    const max = Math.max(...side.map((r) => r.amount), 1);
    return side.map((item, index) => ({
      ...item,
      rank: index + 1,
      widthPct: (item.amount / max) * 100,
      meta: formatRankMeta(item.happenedAt, item.categoryName, item.note),
    }));
  }, [stats?.ranking.expense]);

  const incomeRank = React.useMemo(() => {
    const side = stats?.ranking.income ?? [];
    const max = Math.max(...side.map((r) => r.amount), 1);
    return side.map((item, index) => ({
      ...item,
      rank: index + 1,
      widthPct: (item.amount / max) * 100,
      meta: formatRankMeta(item.happenedAt, item.categoryName, item.note),
    }));
  }, [stats?.ranking.income]);

  const summaryForAi = React.useMemo(() => {
    if (!stats) return '';
    const parts = [
      `统计区间：${rangeLabel}（${startYmd} 至 ${endYmd}）`,
      `收入 ${stats.summary.income.toFixed(2)}，支出 ${stats.summary.expense.toFixed(2)}，结余 ${stats.summary.balance.toFixed(2)}，${stats.summary.txnCount} 笔`,
    ];
    if (expenseRank[0]) {
      parts.push(`最大单笔支出：${expenseRank[0].name} ${expenseRank[0].amount.toFixed(2)} 元`);
    }
    if (incomeRank[0]) {
      parts.push(`最大单笔收入：${incomeRank[0].name} ${incomeRank[0].amount.toFixed(2)} 元`);
    }
    const topCats = (stats.categories.expense ?? [])
      .slice(0, 5)
      .map((c) => `${c.name} ${c.percent.toFixed(0)}%`)
      .join('、');
    if (topCats) parts.push(`支出构成：${topCats}`);
    return parts.join('\n');
  }, [endYmd, expenseRank, incomeRank, rangeLabel, startYmd, stats]);

  React.useEffect(() => {
    setAiText(null);
    setAiError(null);
  }, [summaryForAi]);

  const ensureAi = React.useCallback(async () => {
    if (aiText || aiBusy || !summaryForAi) return;
    setAiBusy(true);
    setAiError(null);
    try {
      const r = await analyzeFinanceBillSummaryFromText({
        summaryText: summaryForAi,
        maxAttempts: 8,
        retryDelayMs: 800,
      });
      if (r.ok) setAiText(r.analysis);
      else setAiError(r.error);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : String(e));
    } finally {
      setAiBusy(false);
    }
  }, [aiBusy, aiText, summaryForAi]);

  React.useEffect(() => {
    if (!stats || !summaryForAi) return;
    const t = setTimeout(() => {
      void ensureAi();
    }, 600);
    return () => clearTimeout(t);
  }, [ensureAi, stats, summaryForAi]);

  const saveSummary = React.useCallback(async () => {
    setSaving(true);
    try {
      const payload = {
        savedAt: Date.now(),
        start: startYmd,
        end: endYmd,
        label: rangeLabel,
        analysis: aiText,
        summary: stats?.summary ?? null,
      };
      await AsyncStorage.setItem(ANALYSIS_CACHE_KEY, JSON.stringify(payload));
      Alert.alert('已保存', '本月分析摘要已保存到本机。');
    } catch {
      Alert.alert('保存失败', '请稍后重试。');
    } finally {
      setSaving(false);
    }
  }, [aiText, endYmd, rangeLabel, startYmd, stats?.summary]);

  const fallbackInsight = React.useMemo(() => {
    if (!stats) return '加载中…';
    const top = expenseRank[0];
    const rate =
      stats.summary.income > 0
        ? ((stats.summary.income - stats.summary.expense) / stats.summary.income) * 100
        : 0;
    if (top) {
      return `本期最大单笔是「${top.name}」（${formatRankMoney(top.amount, 'expense')}）。储蓄率约 ${rate.toFixed(1)}%，可把高频弹性消费设上限，让结余更稳。`;
    }
    return '本期暂无足够排行数据。记几笔日常流水后，这里会给出更具体的建议。';
  }, [expenseRank, stats]);

  const scrollBottomPad = 40 + Math.max(insets.bottom, 12);
  const periodTag =
    params.tab === '周'
      ? '本周'
      : params.tab === '年'
        ? '本年'
        : params.tab === '自定义'
          ? '自定义'
          : '本月';

  return {
    aiBusy,
    aiError,
    aiText,
    bg,
    card,
    daysWithRecord,
    dailyRows,
    endYmd,
    ensureAi,
    entranceKey,
    expandedDays,
    expenseColor,
    expenseRank,
    faint,
    fallbackInsight,
    ff,
    ffFonts,
    foldAnimate,
    granularity,
    headerScrim,
    hiddenCount,
    incomeColor,
    incomeRank,
    insets,
    isDark,
    line,
    motionOn,
    params,
    periodTag,
    pine,
    rangeLabel,
    refreshControl,
    reload,
    router,
    saveSummary,
    saving,
    scrollBottomPad,
    setAiBusy,
    setAiError,
    setAiText,
    setEntranceKey,
    setExpandedDays,
    setSaving,
    setStats,
    startYmd,
    stats,
    subtle,
    summaryForAi,
    text,
    trackBg,
    visibleRows,
    wrapLoad,
  };
}
