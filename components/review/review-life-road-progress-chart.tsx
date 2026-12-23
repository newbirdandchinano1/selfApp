/**
 * 复盘「我的道路」· 周/月累计推进阶梯面积图
 * （对齐设计稿「本周推进节奏 / 本月累计推进趋势」）。
 * 支持点击某天/某周查看推进详情。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import type {
  ReviewFactsScope,
  ReviewLifeRoadProgressGrain,
  ReviewLifeRoadProgressPoint,
} from '@/hooks/bridges/review-day-facts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

const LINE_COLOR = '#5F8A6E';
const AREA_COLOR = '#DDE8D9';
const LEGEND_ADDED = '#DDE5D9';

const CHART_W = 340;
const DEFAULT_CHART_H = 165;
const PAD = { L: 28, R: 8, T: 12, B: 25 };

function emptyDayPlaceholder(): ReviewLifeRoadProgressPoint[] {
  return ['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((label, i) => ({
    key: `empty-d-${i}`,
    label,
    added: 0,
    cumulative: 0,
  }));
}

function emptyWeekPlaceholder(): ReviewLifeRoadProgressPoint[] {
  return ['第1周', '第2周', '第3周', '第4周'].map((label, i) => ({
    key: `empty-w-${i + 1}`,
    label,
    added: 0,
    cumulative: 0,
  }));
}

function yMaxOf(series: ReviewLifeRoadProgressPoint[]): number {
  const peak = Math.max(0, ...series.map(p => p.cumulative));
  if (peak <= 10) return 10;
  return Math.ceil(peak / 2) * 2;
}

/** 将触摸 x（布局坐标）映射到最近点索引 */
function pointIndexFromLocationX(
  locationX: number,
  layoutWidth: number,
  n: number,
): number {
  if (n <= 1 || layoutWidth <= 0) return 0;
  const scale = CHART_W / layoutWidth;
  const xInView = locationX * scale;
  const iw = CHART_W - PAD.L - PAD.R;
  const clamped = Math.max(PAD.L, Math.min(CHART_W - PAD.R, xInView));
  const t = (clamped - PAD.L) / iw;
  return Math.max(0, Math.min(n - 1, Math.round(t * (n - 1))));
}

function buildInsight(
  series: ReviewLifeRoadProgressPoint[],
  grain: ReviewLifeRoadProgressGrain,
): string {
  const active = series.filter(p => p.added > 0);
  if (active.length === 0) {
    return grain === 'day'
      ? '本周还没有关联任务完成记录。可对照道路本周推进，检查是否被任务阻塞。'
      : '本月还没有足够的关联任务完成记录。月复盘应先确认目标是否仍在路上、项目是否持续产生推进。';
  }

  if (grain === 'day') {
    const ranked = [...active].sort((a, b) => b.added - a.added || a.key.localeCompare(b.key));
    const top = ranked.slice(0, 2);
    const topLabels = top.map(p => p.label).join('和');
    const flatDays = series.length - active.length;
    if (active.length === 1) {
      return `本周推进主要集中在${top[0]!.label}，其他日期没有新增完成项。可进一步检查推进是否被任务阻塞。`;
    }
    if (flatDays >= 3) {
      return `本周推进主要集中在${topLabels}，其他日期没有新增完成项。可进一步检查推进是否被任务阻塞。`;
    }
    return `本周推进分布在${active.length}天，其中${topLabels}新增较多。可结合任务安排判断节奏是否可持续。`;
  }

  const ranked = [...active].sort((a, b) => b.added - a.added);
  const fastest = ranked[0]!;
  const slowest = ranked[ranked.length - 1]!;
  const bits: string[] = [`${fastest.label}推进较快`];
  if (slowest.key !== fastest.key && slowest.added < fastest.added) {
    const later =
      series.findIndex(p => p.key === slowest.key) > series.findIndex(p => p.key === fastest.key);
    bits.push(later ? `${slowest.label}增速放缓` : `${slowest.label}相对偏弱`);
  }
  return `${bits.join('，')}。月复盘应重点看目标是否仍在路上、关联项目是否持续产生实际推进。`;
}

function StepAreaChart({
  series,
  yMax,
  chartHeight,
  selectedIndex,
}: {
  series: ReviewLifeRoadProgressPoint[];
  yMax: number;
  chartHeight: number;
  selectedIndex: number | null;
}) {
  const iw = CHART_W - PAD.L - PAD.R;
  const ih = chartHeight - PAD.T - PAD.B;
  const n = Math.max(series.length, 1);
  const xAt = (i: number) => PAD.L + (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const yAt = (v: number) => PAD.T + ih - (Math.min(yMax, Math.max(0, v)) / yMax) * ih;
  const ticks: number[] = [];
  const step = yMax <= 10 ? 2 : Math.max(2, Math.round(yMax / 5 / 2) * 2);
  for (let v = 0; v <= yMax; v += step) ticks.push(v);
  if (ticks[ticks.length - 1] !== yMax) ticks.push(yMax);

  let stepD = `M ${xAt(0)} ${yAt(series[0]?.cumulative ?? 0)}`;
  for (let i = 1; i < series.length; i++) {
    stepD += ` H ${xAt(i)} V ${yAt(series[i]!.cumulative)}`;
  }
  const areaD = `${stepD} L ${xAt(series.length - 1)} ${PAD.T + ih} L ${xAt(0)} ${PAD.T + ih} Z`;

  return (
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
          <SvgText x={PAD.L - 7} y={yAt(t) + 3} textAnchor="end" fill="#A0A69B" fontSize={8}>
            {String(t)}
          </SvgText>
        </React.Fragment>
      ))}
      {selectedIndex != null ? (
        <Line
          x1={xAt(selectedIndex)}
          y1={PAD.T}
          x2={xAt(selectedIndex)}
          y2={PAD.T + ih}
          stroke="#A0A69B"
          strokeWidth={1}
          strokeDasharray="3 3"
          strokeOpacity={0.55}
        />
      ) : null}
      {series.map((p, i) =>
        p.label ? (
          <SvgText
            key={`x-${p.key}`}
            x={xAt(i)}
            y={chartHeight - 6}
            textAnchor="middle"
            fill={selectedIndex === i ? '#5F8A6E' : '#9AA196'}
            fontSize={8}>
            {p.label}
          </SvgText>
        ) : null,
      )}
      <Path d={areaD} fill={AREA_COLOR} opacity={0.7} />
      <Path
        d={stepD}
        fill="none"
        stroke={LINE_COLOR}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      {series.map((p, i) => {
        const selected = selectedIndex === i;
        return (
          <Circle
            key={`pt-${p.key}`}
            cx={xAt(i)}
            cy={yAt(p.cumulative)}
            r={selected ? 4.2 : 3}
            fill={LINE_COLOR}
            stroke="#FFFEF9"
            strokeWidth={selected ? 1.8 : 1.5}
          />
        );
      })}
    </Svg>
  );
}

function DayDetailPanel({
  point,
  grain,
  onClear,
}: {
  point: ReviewLifeRoadProgressPoint;
  grain: ReviewLifeRoadProgressGrain;
  onClear: () => void;
}) {
  const { fold } = useFoldTheme();
  const unitLabel = grain === 'day' ? '当天' : '当周';

  return (
    <View style={[styles.dayDetail, { backgroundColor: fold.paper2 }]}>
      <View style={styles.dayDetailHead}>
        <Text style={[styles.dayDetailTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {point.label || point.key}
        </Text>
        <Pressable
          onPress={onClear}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="关闭详情">
          <Text style={[styles.dayDetailClose, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            收起
          </Text>
        </Pressable>
      </View>
      {point.added <= 0 && point.cumulative <= 0 ? (
        <Text style={[styles.dayDetailEmpty, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          {unitLabel}暂无推进完成
        </Text>
      ) : (
        <View style={styles.dayDetailRows}>
          <View style={styles.dayDetailRow}>
            <View style={[styles.dayDetailDot, { backgroundColor: LEGEND_ADDED }]} />
            <Text style={[styles.dayDetailLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              {grain === 'day' ? '当日新增' : '当周新增'}
            </Text>
            <Text style={[styles.dayDetailValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
              {point.added} 项
            </Text>
          </View>
          <View style={styles.dayDetailRow}>
            <View style={[styles.dayDetailDot, { backgroundColor: LINE_COLOR }]} />
            <Text style={[styles.dayDetailLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              累计完成
            </Text>
            <Text style={[styles.dayDetailValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
              {point.cumulative} 项
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

export function ReviewLifeRoadProgressChartPanel({
  series,
  grain,
  scope,
  embedded = false,
  showInsight = true,
  chartHeight = DEFAULT_CHART_H,
}: {
  series: ReviewLifeRoadProgressPoint[];
  grain: ReviewLifeRoadProgressGrain | null;
  scope: Extract<ReviewFactsScope, 'weekly' | 'monthly'>;
  embedded?: boolean;
  showInsight?: boolean;
  chartHeight?: number;
}) {
  const { fold } = useFoldTheme();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const chartWidthRef = useRef(0);
  const resolvedGrain: ReviewLifeRoadProgressGrain =
    grain ?? (scope === 'weekly' ? 'day' : 'week');

  const displaySeries = useMemo(() => {
    if (series.length > 0) return series;
    return resolvedGrain === 'day' ? emptyDayPlaceholder() : emptyWeekPlaceholder();
  }, [resolvedGrain, series]);

  const yMax = useMemo(() => yMaxOf(displaySeries), [displaySeries]);
  const insight = useMemo(
    () => buildInsight(displaySeries, resolvedGrain),
    [displaySeries, resolvedGrain],
  );
  const hasData = series.some(p => p.added > 0 || p.cumulative > 0);
  const selectedPoint =
    selectedIndex != null && selectedIndex >= 0 && selectedIndex < displaySeries.length
      ? displaySeries[selectedIndex]!
      : null;

  useEffect(() => {
    setSelectedIndex(null);
  }, [series, scope, resolvedGrain]);

  const title = scope === 'weekly' ? '本周推进节奏' : '本月累计推进趋势';
  const headRight = scope === 'weekly' ? '累计完成事项' : '按周累计';
  const hint =
    scope === 'weekly'
      ? '累计阶梯表达推进累积；点击某天可查看当日新增与累计。'
      : '阶梯面积体现累计完成；点击某周可查看当周新增与累计。';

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
          {headRight}
        </Text>
      </View>
      <Text style={[styles.panelHint, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
        {hint}
      </Text>

      {!hasData && series.length === 0 ? (
        <View style={[styles.noData, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.noDataText, { color: fold.muted }]}>暂无推进完成数据</Text>
        </View>
      ) : (
        <Pressable
          style={styles.chartWrap}
          onLayout={e => {
            chartWidthRef.current = e.nativeEvent.layout.width;
          }}
          onPress={e => {
            const idx = pointIndexFromLocationX(
              e.nativeEvent.locationX,
              chartWidthRef.current,
              displaySeries.length,
            );
            setSelectedIndex(prev => (prev === idx ? null : idx));
          }}
          accessibilityRole="button"
          accessibilityLabel={
            resolvedGrain === 'day'
              ? '推进图表，点击某天查看当日详情'
              : '推进图表，点击某周查看当周详情'
          }>
          <StepAreaChart
            series={displaySeries}
            yMax={yMax}
            chartHeight={chartHeight}
            selectedIndex={selectedIndex}
          />
        </Pressable>
      )}

      {scope === 'monthly' ? (
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: LINE_COLOR }]} />
            <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              累计完成
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: LEGEND_ADDED }]} />
            <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              每周新增
            </Text>
          </View>
        </View>
      ) : null}

      {selectedPoint ? (
        <DayDetailPanel
          point={selectedPoint}
          grain={resolvedGrain}
          onClear={() => setSelectedIndex(null)}
        />
      ) : showInsight ? (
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
  dayDetail: {
    marginTop: 11,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: 10,
    gap: 8,
  },
  dayDetailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayDetailTitle: { fontSize: 11, fontWeight: '700' },
  dayDetailClose: { fontSize: 10, fontWeight: '600' },
  dayDetailEmpty: { fontSize: 10, lineHeight: 15 },
  dayDetailRows: { gap: 7 },
  dayDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayDetailDot: { width: 6, height: 6, borderRadius: 3 },
  dayDetailLabel: { width: 64, fontSize: 10 },
  dayDetailValue: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
