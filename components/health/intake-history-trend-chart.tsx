/**
 * 摄入历史页：日热量折线（数据由 Hook 派生，本组件只渲染）。
 * 「全部」且超过约 3 个月时：视口固定约 90 天，横向平滑滑动浏览历史。
 */
import {
  ALL_TREND_WINDOW_DAYS,
  formatTrendRangeLabel,
  type HistoryTrendPoint,
} from '@/hooks/health/intake-history-derived';
import React from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const CHART_H = 132;
const INSET = 12;
const LABEL_COUNT = 5;

export type IntakeHistoryTrendChartProps = {
  points: HistoryTrendPoint[];
  accent: string;
  ink: string;
  muted: string;
  card: string;
  line: string;
  selectedIndex: number | null;
  onSelectIndex: (index: number) => void;
  /** 「全部」超出约 3 个月时开启横向平滑滑动 */
  scrollable?: boolean;
};

function sparseIndices(length: number, count = LABEL_COUNT): number[] {
  if (length <= 0) return [];
  if (length === 1) return [0];
  const n = Math.min(count, length);
  const set = new Set<number>();
  for (let k = 0; k < n; k++) {
    set.add(Math.round((k * (length - 1)) / (n - 1)));
  }
  return [...set].sort((a, b) => a - b);
}

function buildGeometry(points: HistoryTrendPoint[], dayStep: number) {
  if (points.length < 2 || dayStep <= 0) return null;
  const maxRaw = Math.max(...points.map((p) => p.calories), 0);
  const maxValue = Math.max(maxRaw, 1);
  const chartW = INSET * 2 + (points.length - 1) * dayStep;
  const innerH = CHART_H - INSET * 2;
  const baselineY = CHART_H - INSET;

  const chartPoints = points.map((point, i) => ({
    x: INSET + i * dayStep,
    y: INSET + (1 - point.calories / maxValue) * innerH,
    raw: point,
  }));

  const pathD = chartPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const first = chartPoints[0]!;
  const last = chartPoints[chartPoints.length - 1]!;
  const areaD = `${pathD} L${last.x.toFixed(1)},${baselineY.toFixed(1)} L${first.x.toFixed(1)},${baselineY.toFixed(1)} Z`;

  return { chartPoints, pathD, areaD, maxValue, chartW };
}

function indexFromContentX(locationX: number, dayStep: number, pointCount: number) {
  if (pointCount <= 1 || dayStep <= 0) return 0;
  const t = (locationX - INSET) / dayStep;
  return Math.round(Math.max(0, Math.min(pointCount - 1, t)));
}

function visibleRangeIndices(scrollX: number, viewportW: number, dayStep: number, pointCount: number) {
  if (pointCount <= 0 || dayStep <= 0 || viewportW <= 0) {
    return { start: 0, end: Math.max(0, pointCount - 1) };
  }
  const start = Math.max(0, Math.floor(scrollX / dayStep));
  const visibleSpans = Math.max(1, Math.round((viewportW - INSET * 2) / dayStep));
  const end = Math.min(pointCount - 1, start + visibleSpans);
  return { start, end };
}

export function IntakeHistoryTrendChart({
  points,
  accent,
  ink,
  muted,
  card,
  line,
  selectedIndex,
  onSelectIndex,
  scrollable = false,
}: IntakeHistoryTrendChartProps) {
  const scrollRef = React.useRef<ScrollView>(null);
  const [viewportW, setViewportW] = React.useState(0);
  const [scrollX, setScrollX] = React.useState(0);
  const didInitScrollRef = React.useRef(false);

  const canScroll = scrollable && points.length > ALL_TREND_WINDOW_DAYS;
  const visibleDaySpans = Math.min(ALL_TREND_WINDOW_DAYS, Math.max(points.length, 2)) - 1;
  const dayStep =
    viewportW > 0 && visibleDaySpans > 0
      ? (viewportW - INSET * 2) / visibleDaySpans
      : 4;

  const geometry = React.useMemo(() => buildGeometry(points, dayStep), [dayStep, points]);
  const lastIndex = Math.max(0, points.length - 1);
  const activeIndex = selectedIndex ?? lastIndex;
  const active = points[activeIndex] ?? null;

  const visible = React.useMemo(
    () => visibleRangeIndices(scrollX, viewportW, dayStep, points.length),
    [dayStep, points.length, scrollX, viewportW],
  );

  const rangeLabel = React.useMemo(() => {
    const start = points[canScroll ? visible.start : 0];
    const end = points[canScroll ? visible.end : lastIndex];
    if (!start || !end) return null;
    return formatTrendRangeLabel(start.ymd, end.ymd);
  }, [canScroll, lastIndex, points, visible.end, visible.start]);

  const tip = active
    ? active.hasRecord
      ? `${active.label} · ${active.calories.toLocaleString('zh-CN')} kcal`
      : `${active.label} · 暂无记录`
    : '暂无趋势数据';

  const xLabelIndices = React.useMemo(() => {
    if (!canScroll) return sparseIndices(points.length);
    const span = Math.max(1, visible.end - visible.start);
    const local = sparseIndices(span + 1).map((i) => visible.start + i);
    return [...new Set(local)].filter((i) => i >= 0 && i < points.length);
  }, [canScroll, points.length, visible.end, visible.start]);

  React.useEffect(() => {
    didInitScrollRef.current = false;
  }, [points.length, canScroll]);

  React.useEffect(() => {
    if (!canScroll || !geometry || viewportW <= 0 || didInitScrollRef.current) return;
    const maxX = Math.max(0, geometry.chartW - viewportW);
    didInitScrollRef.current = true;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ x: maxX, animated: false });
      setScrollX(maxX);
    });
  }, [canScroll, geometry, viewportW]);

  const onScroll = React.useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setScrollX(e.nativeEvent.contentOffset.x);
  }, []);

  if (points.length < 2) {
    return (
      <View style={[styles.empty, { backgroundColor: card, borderColor: line }]}>
        <Text style={[styles.emptyText, { color: muted }]}>记录满 2 天后可看热量趋势</Text>
      </View>
    );
  }

  const selectedPoint = geometry?.chartPoints[activeIndex] ?? null;
  const chartW = geometry?.chartW ?? viewportW;

  const axisLabelIndices = React.useMemo(() => {
    if (!canScroll) return sparseIndices(points.length);
    // 整条轴稀疏刻度，随内容一起横滑
    const count = Math.max(LABEL_COUNT, Math.ceil(points.length / 30));
    return sparseIndices(points.length, Math.min(count, 24));
  }, [canScroll, points.length]);

  const plotBlock = geometry ? (
    <Pressable
      style={{ width: chartW }}
      onPress={(e) => {
        onSelectIndex(indexFromContentX(e.nativeEvent.locationX, dayStep, points.length));
      }}>
      <View style={[styles.plot, { width: chartW }]}>
        <Svg width={chartW} height={CHART_H}>
          <Defs>
            <LinearGradient id="intakeHistoryKcalFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={accent} stopOpacity={0.2} />
              <Stop offset="1" stopColor={accent} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={geometry.areaD} fill="url(#intakeHistoryKcalFill)" />
          <Path
            d={geometry.pathD}
            fill="none"
            stroke={accent}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {selectedPoint ? (
            <Path
              d={`M${selectedPoint.x.toFixed(1)},${INSET} L${selectedPoint.x.toFixed(1)},${CHART_H - INSET}`}
              stroke={muted}
              strokeWidth={1}
              strokeDasharray="3 3"
              opacity={0.55}
            />
          ) : null}
        </Svg>

        {geometry.chartPoints.map((point, index) => {
          const inView = !canScroll || (index >= visible.start - 2 && index <= visible.end + 2);
          const show = inView && (xLabelIndices.includes(index) || index === activeIndex);
          if (!show) return null;
          const selected = index === activeIndex;
          const size = selected ? 9 : 6;
          return (
            <View
              key={point.raw.key}
              pointerEvents="none"
              style={[styles.dotHit, { left: point.x, top: point.y }]}>
              <View
                style={{
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: selected ? accent : card,
                  borderWidth: selected ? 2 : 1.5,
                  borderColor: point.raw.hasRecord ? accent : muted,
                  opacity: point.raw.hasRecord ? 1 : 0.4,
                }}
              />
            </View>
          );
        })}
      </View>

      <View style={[styles.xAxisTrack, { width: chartW }]}>
        {axisLabelIndices.map((index) => {
          const point = points[index];
          const gp = geometry.chartPoints[index];
          if (!point || !gp) return null;
          return (
            <Text
              key={point.key}
              style={[styles.xTickAbs, { color: muted, left: gp.x }]}
              numberOfLines={1}>
              {point.label}
            </Text>
          );
        })}
      </View>
    </Pressable>
  ) : null;

  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
      <View style={styles.head}>
        <View style={styles.headLeft}>
          <Text style={[styles.title, { color: ink }]}>热量趋势</Text>
          {rangeLabel ? <Text style={[styles.rangeLabel, { color: muted }]}>{rangeLabel}</Text> : null}
        </View>
        <Text style={[styles.tip, { color: muted }]} numberOfLines={1}>
          {tip}
        </Text>
      </View>

      <View style={styles.chartRow}>
        <View style={styles.yAxis}>
          {[geometry?.maxValue ?? 0, Math.round((geometry?.maxValue ?? 0) / 2), 0].map((tick, i) => (
            <Text key={`${tick}-${i}`} style={[styles.yTick, { color: muted }]}>
              {tick}
            </Text>
          ))}
        </View>

        <View
          style={styles.plotArea}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - viewportW) > 0.5) setViewportW(w);
          }}>
          {canScroll ? (
            <ScrollView
              ref={scrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="normal"
              bounces
              scrollEventThrottle={16}
              onScroll={onScroll}
              nestedScrollEnabled>
              {plotBlock}
            </ScrollView>
          ) : (
            plotBlock
          )}
        </View>
      </View>

      {canScroll ? (
        <Text style={[styles.swipeHint, { color: muted }]}>左右滑动平滑查看更早 / 更近记录</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
    marginBottom: 14,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  headLeft: { flexShrink: 0, gap: 2 },
  title: { fontSize: 14, fontWeight: '800' },
  rangeLabel: { fontSize: 11, fontWeight: '600' },
  tip: { flex: 1, textAlign: 'right', fontSize: 11, fontWeight: '600', marginTop: 2 },
  chartRow: { flexDirection: 'row', alignItems: 'stretch' },
  yAxis: {
    width: 36,
    justifyContent: 'space-between',
    paddingVertical: INSET - 2,
    paddingRight: 4,
  },
  yTick: { fontSize: 10, fontWeight: '600', textAlign: 'right' },
  plotArea: { flex: 1, minWidth: 0 },
  plot: { height: CHART_H, position: 'relative' },
  dotHit: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    marginTop: -9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xAxisTrack: {
    marginTop: 4,
    height: 16,
    position: 'relative',
  },
  xTickAbs: {
    position: 'absolute',
    top: 0,
    width: 40,
    marginLeft: -20,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  swipeHint: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  empty: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 22,
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyText: { fontSize: 12, fontWeight: '600' },
});
