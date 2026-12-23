/**
 * 复盘首页 · 周/月健康维度卡内容（对齐设计稿营养完成度折线）。
 * 仅图表绘图区点选当日；其余区域（KPI / 图例 / 洞察 / 页脚）进维度详情。
 */
import { ReviewHealthNutritionChartPanel } from '@/components/review/review-health-nutrition-chart';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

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

  return (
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
  );
}

function DetailPressable({
  onPress,
  children,
  accessibilityLabel,
}: {
  onPress?: () => void;
  children: React.ReactNode;
  accessibilityLabel?: string;
}) {
  if (!onPress) return <>{children}</>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? '查看健康维度详情'}
      style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}>
      {children}
    </Pressable>
  );
}

export function ReviewHealthPeriodHomeCard({
  health,
  scope,
  onOpenDetail,
}: {
  health: ReviewDayFacts['health'];
  scope: 'weekly' | 'monthly';
  /** 非图表点区域进维度详情；图表绘图区仍点选当日 */
  onOpenDetail?: () => void;
}) {
  const { fold } = useFoldTheme();
  const { width: windowWidth } = useWindowDimensions();
  const series = health.dailySeries ?? [];
  /** 图表横向铺满约屏宽 90%，居中拉伸 */
  const chartWidth = Math.round(windowWidth * 0.9);

  return (
    <View style={styles.root}>
      <DetailPressable onPress={onOpenDetail} accessibilityLabel="查看健康维度详情">
        <PeriodKpiRow health={health} scope={scope} />
      </DetailPressable>
      <View style={[styles.chartBleed, { width: chartWidth }]}>
        <ReviewHealthNutritionChartPanel
          series={series}
          scope={scope}
          embedded
          legendInteractive={false}
          chartHeight={148}
          onChromePress={onOpenDetail}
        />
      </View>
      <DetailPressable onPress={onOpenDetail} accessibilityLabel="查看健康维度详情">
        <View style={[styles.foot, { borderTopColor: fold.line }]}>
          <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            {scope === 'weekly' ? '周趋势' : '月趋势'}
          </Text>
          <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
            查看详情 →
          </Text>
        </View>
      </DetailPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, marginTop: 8, overflow: 'visible' },
  chartBleed: {
    alignSelf: 'center',
  },
  kpi: {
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
