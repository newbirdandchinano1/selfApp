/**
 * 复盘首页 · 周/月健康维度卡内容（对齐设计稿营养完成度折线）。
 */
import { ReviewHealthNutritionChartPanel } from '@/components/review/review-health-nutrition-chart';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function formatWeightDelta(delta: number): string {
  const rounded = Math.round(delta * 10) / 10;
  if (rounded === 0) return '0 kg';
  const sign = rounded > 0 ? '+' : '−';
  const abs = Math.abs(rounded);
  const body = Number.isInteger(abs) ? String(abs) : abs.toFixed(1);
  return `${sign}${body} kg`;
}

function PeriodKpiRow({
  health,
  scope,
}: {
  health: ReviewDayFacts['health'];
  scope: 'weekly' | 'monthly';
}) {
  const { fold } = useFoldTheme();
  const periodLabel = scope === 'weekly' ? '本周' : '本月';
  const days = health.daysWithData ?? 0;
  const periodDays = health.periodDays;
  const first = health.weightFirstKg;
  const last = health.weightLastKg ?? health.weightKg;
  const delta =
    first != null && last != null && Number.isFinite(first) && Number.isFinite(last)
      ? last - first
      : null;

  return (
    <View style={styles.kpiRow}>
      <View style={[styles.kpi, { backgroundColor: fold.paper2 }]}>
        <Text style={[styles.kpiLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {periodLabel}有记录
        </Text>
        <Text style={[styles.kpiValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {days}
          <Text style={[styles.kpiUnit, { color: fold.muted }]}>
            {periodDays != null && periodDays > 0 ? ` / ${periodDays} 天` : ' 天'}
          </Text>
        </Text>
      </View>
      <View style={[styles.kpi, { backgroundColor: fold.paper2 }]}>
        <Text style={[styles.kpiLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          体重变化
        </Text>
        <Text style={[styles.kpiValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {delta != null ? formatWeightDelta(delta) : '—'}
        </Text>
      </View>
    </View>
  );
}

export function ReviewHealthPeriodHomeCard({
  health,
  scope,
}: {
  health: ReviewDayFacts['health'];
  scope: 'weekly' | 'monthly';
}) {
  const { fold } = useFoldTheme();
  const series = health.dailySeries ?? [];

  return (
    <View style={styles.root}>
      <PeriodKpiRow health={health} scope={scope} />
      <ReviewHealthNutritionChartPanel
        series={series}
        scope={scope}
        embedded
        legendInteractive={false}
        chartHeight={148}
      />
      <View style={[styles.foot, { borderTopColor: fold.line }]}>
        <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {scope === 'weekly' ? '周趋势' : '月趋势'}
        </Text>
        <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
          查看详情 →
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, marginTop: 8 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpi: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  kpiLabel: { fontSize: 9 },
  kpiValue: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginTop: 4,
  },
  kpiUnit: { fontSize: 10, fontWeight: '500' },
  foot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footLeft: { fontSize: 9 },
  footRight: { fontSize: 9, fontWeight: '600' },
});
