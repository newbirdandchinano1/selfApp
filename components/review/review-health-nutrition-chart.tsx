/**
 * 复盘健康 · 周/月营养完成度折线（对齐设计稿「每日营养完成度 / 营养完成度趋势」）。
 */
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { parseYmd } from '@/lib/date';
import type { ReviewFactsScope, ReviewHealthDayPoint } from '@/lib/review/review-day-facts';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

const SERIES_META = [
  { key: 'hydrationPct' as const, label: '水分', color: '#7895A5' },
  { key: 'proteinPct' as const, label: '蛋白质', color: '#5F8A6E' },
  { key: 'carbohydratePct' as const, label: '碳水', color: '#E0B35A' },
  { key: 'caloriesPct' as const, label: '热量预算使用', color: '#C87962' },
];

const CHART_W = 340;
const DEFAULT_CHART_H = 174;
const PAD = { L: 31, R: 8, T: 12, B: 25 };
const WEEKDAY_CN = ['日', '一', '二', '三', '四', '五', '六'] as const;

type SeriesKey = (typeof SERIES_META)[number]['key'];

function weekdayLabel(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  return WEEKDAY_CN[d.getDay()] ?? '';
}

function monthDayLabel(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  return String(d.getDate());
}

function buildXLabels(series: ReviewHealthDayPoint[], scope: 'weekly' | 'monthly'): string[] {
  if (scope === 'weekly') return series.map(p => weekdayLabel(p.ymd));
  const n = series.length;
  if (n <= 8) return series.map(p => monthDayLabel(p.ymd));
  const step = Math.max(1, Math.round((n - 1) / 6));
  return series.map((p, i) =>
    i === 0 || i === n - 1 || i % step === 0 ? monthDayLabel(p.ymd) : '',
  );
}

function stddev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const varSum = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(varSum);
}

export function buildNutritionChartInsight(
  series: ReviewHealthDayPoint[],
  scope: 'weekly' | 'monthly',
): string {
  const withIntake = series.filter(p => p.hasIntake);
  if (withIntake.length === 0) {
    return scope === 'weekly'
      ? '本周还没有足够的营养记录，记几天摄入后再看完成度波动。'
      : '本月还没有足够的营养记录，积累几天后再观察稳定性。';
  }
  const carbSd = stddev(withIntake.map(p => p.carbohydratePct));
  const proteinSd = stddev(withIntake.map(p => p.proteinPct));
  const waterSd = stddev(withIntake.map(p => p.hydrationPct));
  if (scope === 'weekly') {
    const carbStable = carbSd <= 12;
    const proteinLowDays = withIntake.filter(p => p.proteinPct < 55).length;
    const bits: string[] = [];
    bits.push(carbStable ? '本周碳水完成度较稳定' : '本周碳水完成度波动偏大');
    if (proteinLowDays >= 2) bits.push('蛋白质有几天明显偏低');
    else if (proteinSd > 15) bits.push('蛋白质完成度起伏较大');
    else bits.push('蛋白质节奏尚可');
    return `${bits.join('；')}。热量线表示目标使用比例，越接近 100% 越接近目标上限。`;
  }
  const waterStable = waterSd <= 12;
  const carbStable = carbSd <= 12;
  const proteinVolatile = proteinSd > 14;
  const bits: string[] = [];
  if (waterStable && carbStable) bits.push('本月水分与碳水相对稳定');
  else if (waterStable) bits.push('本月水分相对稳定');
  else if (carbStable) bits.push('本月碳水相对稳定');
  else bits.push('本月各营养完成度波动都较明显');
  if (proteinVolatile) bits.push('蛋白质完成度波动较大');
  return `${bits.join('，')}。月视图重点看稳定性，不用某一天的峰值代表整月。`;
}

function periodHeadRight(series: ReviewHealthDayPoint[], scope: 'weekly' | 'monthly'): string {
  if (scope === 'weekly') return '近 7 天';
  const first = series[0]?.ymd;
  const d = first ? parseYmd(first) : null;
  const month = d ? d.getMonth() + 1 : null;
  return month != null ? `${month}月 · 日均` : '日均';
}

export function ReviewHealthNutritionChartPanel({
  series,
  scope,
  embedded = false,
  legendInteractive = true,
  showInsight = true,
  chartHeight = DEFAULT_CHART_H,
}: {
  series: ReviewHealthDayPoint[];
  scope: Extract<ReviewFactsScope, 'weekly' | 'monthly'>;
  /** 嵌在首页维度卡内：无外框、紧凑 */
  embedded?: boolean;
  legendInteractive?: boolean;
  showInsight?: boolean;
  chartHeight?: number;
}) {
  const { fold } = useFoldTheme();
  const [focusKey, setFocusKey] = useState<SeriesKey | null>(null);
  const labels = useMemo(() => buildXLabels(series, scope), [series, scope]);
  const insight = useMemo(() => buildNutritionChartInsight(series, scope), [series, scope]);

  const title = scope === 'weekly' ? '每日营养完成度' : '营养完成度趋势';
  const hint =
    scope === 'weekly'
      ? '以目标完成百分比统一尺度，避免 ml、g、kcal 直接放在同一坐标轴。'
      : legendInteractive
        ? '每个点代表当天完成度；点击图例可聚焦单项。'
        : '每个点代表当天完成度。';

  const iw = CHART_W - PAD.L - PAD.R;
  const ih = chartHeight - PAD.T - PAD.B;
  const n = Math.max(series.length, 1);
  const xAt = (i: number) => PAD.L + (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const yAt = (v: number) => PAD.T + ih - (Math.min(100, Math.max(0, v)) / 100) * ih;
  const ticks = [0, 25, 50, 75, 100];

  const legendNode = (
    <View style={styles.legend}>
      {SERIES_META.map(meta => {
        const active = focusKey === meta.key;
        const dimmed = focusKey != null && !active;
        const body = (
          <>
            <View style={[styles.legendDot, { backgroundColor: meta.color }]} />
            <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              {meta.label}
            </Text>
          </>
        );
        if (!legendInteractive) {
          return (
            <View key={meta.key} style={[styles.legendItem, dimmed && { opacity: 0.4 }]}>
              {body}
            </View>
          );
        }
        return (
          <Pressable
            key={meta.key}
            onPress={() => setFocusKey(prev => (prev === meta.key ? null : meta.key))}
            accessibilityRole="button"
            accessibilityLabel={`${meta.label}${active ? '，已聚焦' : '，点击聚焦'}`}
            style={[styles.legendItem, dimmed && { opacity: 0.4 }]}>
            {body}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View
      style={[
        embedded ? styles.embedded : styles.panel,
        !embedded && { backgroundColor: fold.card, borderColor: fold.line },
      ]}>
      <View style={styles.panelHead}>
        <Text style={[styles.panelHeadTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
          {title}
        </Text>
        <Text style={[styles.panelHeadRight, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {periodHeadRight(series, scope)}
        </Text>
      </View>
      <Text style={[styles.panelHint, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
        {hint}
      </Text>

      {series.length === 0 ? (
        <View style={[styles.noData, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.noDataText, { color: fold.muted }]}>暂无按日完成度数据</Text>
        </View>
      ) : (
        <View style={styles.chartWrap}>
          <Svg width="100%" height={chartHeight} viewBox={`0 0 ${CHART_W} ${chartHeight}`}>
            {ticks.map(t => (
              <React.Fragment key={t}>
                <Line
                  x1={PAD.L}
                  y1={yAt(t)}
                  x2={CHART_W - PAD.R}
                  y2={yAt(t)}
                  stroke="#ECEBE2"
                  strokeDasharray="3 4"
                />
                <SvgText
                  x={PAD.L - 7}
                  y={yAt(t) + 3}
                  textAnchor="end"
                  fill="#A0A69B"
                  fontSize={8}>
                  {`${t}%`}
                </SvgText>
              </React.Fragment>
            ))}
            {labels.map((label, i) =>
              label ? (
                <SvgText
                  key={`x-${i}`}
                  x={xAt(i)}
                  y={chartHeight - 6}
                  textAnchor="middle"
                  fill="#9AA196"
                  fontSize={8}>
                  {label}
                </SvgText>
              ) : null,
            )}
            {SERIES_META.map(meta => {
              const dimmed = focusKey != null && focusKey !== meta.key;
              const pts = series.map((p, i) => `${xAt(i)},${yAt(p[meta.key])}`).join(' ');
              return (
                <React.Fragment key={meta.key}>
                  <Polyline
                    points={pts}
                    fill="none"
                    stroke={meta.color}
                    strokeWidth={dimmed ? 1.2 : 2.3}
                    strokeOpacity={dimmed ? 0.22 : 1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {series.map((p, i) => (
                    <Circle
                      key={`${meta.key}-${i}`}
                      cx={xAt(i)}
                      cy={yAt(p[meta.key])}
                      r={dimmed ? 1.6 : 2.5}
                      fill={meta.color}
                      fillOpacity={dimmed ? 0.25 : 1}
                      stroke="#FFFEF9"
                      strokeWidth={1.2}
                    />
                  ))}
                </React.Fragment>
              );
            })}
          </Svg>
        </View>
      )}

      {legendNode}

      {showInsight ? (
        <View style={[styles.insight, { backgroundColor: '#F0F3EB' }]}>
          <Text style={[styles.insightText, { color: '#607766' }]} maxFontSizeMultiplier={1.25}>
            {insight}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
  },
  embedded: {
    padding: 0,
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  panelHeadTitle: { fontSize: 12, fontWeight: '700' },
  panelHeadRight: { fontSize: 9 },
  panelHint: { fontSize: 9, lineHeight: 14, marginBottom: 11 },
  chartWrap: { width: '100%', overflow: 'hidden' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 13,
    marginTop: 9,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 9 },
  insight: {
    marginTop: 11,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: 10,
  },
  insightText: { fontSize: 10, lineHeight: 16 },
  noData: {
    paddingVertical: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  noDataText: { fontSize: 10 },
});
