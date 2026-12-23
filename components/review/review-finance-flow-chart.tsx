/**
 * 复盘财务 · 周/月收支图（对齐设计稿「每日收支走势 / 每周收支与净额」）。
 * 收入、支出用分组柱；净额用折线，三者不混成单一柱图。
 * 支持点击某天/某周查看详情。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { parseYmd } from '@/lib/date';
import type { ReviewFactsScope, ReviewFinanceDayPoint } from '@/lib/review/review-day-facts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

const INCOME_COLOR = '#5F8A6E';
const EXPENSE_COLOR = '#E0B35A';
const NET_COLOR = '#7895A5';

const CHART_W = 340;
const DEFAULT_CHART_H = 180;
const PAD = { L: 31, R: 8, T: 12, B: 27 };
const WEEKDAY_CN = ['日', '一', '二', '三', '四', '五', '六'] as const;

export type FinanceFlowBar = {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
};

function weekdayLabel(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  return WEEKDAY_CN[d.getDay()] ?? '';
}

function weekdayFull(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  const map = ['日', '一', '二', '三', '四', '五', '六'] as const;
  return `周${map[d.getDay()] ?? ''}`;
}

/** 月：按日号切成第1–4周（1–7 / 8–14 / 15–21 / 22+） */
export function buildFinanceMonthWeekBars(series: ReviewFinanceDayPoint[]): FinanceFlowBar[] {
  const buckets = [
    { key: 'W1', label: '第1周', income: 0, expense: 0 },
    { key: 'W2', label: '第2周', income: 0, expense: 0 },
    { key: 'W3', label: '第3周', income: 0, expense: 0 },
    { key: 'W4', label: '第4周', income: 0, expense: 0 },
  ];
  for (const p of series) {
    const day = Number(p.ymd.slice(8, 10));
    if (!Number.isFinite(day) || day < 1) continue;
    const idx = Math.min(3, Math.floor((day - 1) / 7));
    buckets[idx]!.income += p.income;
    buckets[idx]!.expense += p.expense;
  }
  return buckets.map(b => ({
    ...b,
    net: b.income - b.expense,
  }));
}

export function buildFinanceWeekDayBars(series: ReviewFinanceDayPoint[]): FinanceFlowBar[] {
  return series.map(p => ({
    key: p.ymd,
    label: weekdayLabel(p.ymd),
    income: p.income,
    expense: p.expense,
    net: p.net,
  }));
}

function niceMax(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 100;
  const padded = raw * 1.08;
  const mag = 10 ** Math.floor(Math.log10(padded));
  const norm = padded / mag;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return nice * mag;
}

function formatTick(v: number): string {
  if (v >= 1000) {
    const k = v / 1000;
    return Number.isInteger(k) ? String(v) : String(Math.round(v));
  }
  return String(Math.round(v));
}

function formatMoney(v: number): string {
  const rounded = Math.round(v);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}¥${Math.abs(rounded).toLocaleString('zh-CN')}`;
}

function formatBarTitle(bar: FinanceFlowBar, scope: 'weekly' | 'monthly'): string {
  if (scope === 'monthly') return bar.label;
  if (/^\d{4}-\d{2}-\d{2}$/.test(bar.key)) {
    const d = parseYmd(bar.key);
    if (d) return `周${WEEKDAY_CN[d.getDay()] ?? ''} · ${d.getMonth() + 1}/${d.getDate()}`;
  }
  return bar.label ? `周${bar.label}` : bar.key;
}

/** 分组柱图：按柱中心映射最近点索引 */
function barIndexFromLocationX(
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
  return Math.max(0, Math.min(n - 1, Math.floor(t * n)));
}

export function buildFinanceFlowChartInsight(
  bars: FinanceFlowBar[],
  scope: 'weekly' | 'monthly',
): string {
  const active = bars.filter(b => b.income > 0 || b.expense > 0 || Math.abs(b.net) > 0.005);
  if (active.length === 0) {
    return scope === 'weekly'
      ? '本周还没有足够的流水记录，记几天账后再看收支与净额变化。'
      : '本月还没有足够的流水记录，积累几周后再观察现金流节奏。';
  }

  if (scope === 'weekly') {
    const totalNet = bars.reduce((s, b) => s + b.net, 0);
    const tight = bars.filter(b => b.income > 0 && b.expense / b.income >= 0.85);
    const bits: string[] = [];
    bits.push(totalNet >= 0 ? '本周净额整体为正' : '本周净额整体为负');
    if (tight.length > 0) {
      const day = tight.sort((a, b) => b.expense / b.income - a.expense / a.income)[0]!;
      bits.push(`但${weekdayFull(day.key)}支出接近收入`);
    }
    return `${bits.join('，')}。建议关注净额连续变化，而不是只看累计收入。`;
  }

  const ranked = [...bars].sort((a, b) => b.net - a.net);
  const best = ranked[0]!;
  const worst = ranked[ranked.length - 1]!;
  const bits: string[] = [];
  if (best.net > 0) bits.push(`本月净额主要由${best.label}贡献`);
  else bits.push('本月各周净额偏弱');
  if (worst.key !== best.key && worst.net < best.net - Math.max(50, best.net * 0.25)) {
    bits.push(`${worst.label}净额收窄`);
  }
  return `${bits.join('，')}。需要结合流水明细判断是收入下降还是支出增加。`;
}

function periodHeadRight(bars: FinanceFlowBar[], scope: 'weekly' | 'monthly'): string {
  if (scope === 'weekly') return '近 7 天 · 元';
  const firstKey = bars[0]?.key;
  // 月桶无 ymd；由调用方传入 series 首日更准，这里兜底
  void firstKey;
  return '本月 · 元';
}

function FinanceBarsLineChart({
  bars,
  chartHeight,
  selectedIndex,
}: {
  bars: FinanceFlowBar[];
  chartHeight: number;
  selectedIndex: number | null;
}) {
  const iw = CHART_W - PAD.L - PAD.R;
  const ih = chartHeight - PAD.T - PAD.B;
  const n = Math.max(bars.length, 1);
  const rawMax = Math.max(
    0,
    ...bars.flatMap(b => [b.income, b.expense, Math.abs(b.net)]),
  );
  const max = niceMax(rawMax);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(max * f));
  const xAt = (i: number) => PAD.L + (iw * (i + 0.5)) / n;
  const yAt = (v: number) => {
    const clamped = Math.max(0, v);
    return PAD.T + ih - (clamped / max) * ih;
  };
  const bw = Math.min(11, iw / n / 4);
  const netPts = bars.map((b, i) => `${xAt(i)},${yAt(b.net)}`).join(' ');

  return (
    <Svg width="100%" height={chartHeight} viewBox={`0 0 ${CHART_W} ${chartHeight}`}>
      {ticks.map(t => {
        const yy = yAt(t);
        return (
          <React.Fragment key={t}>
            <Line
              x1={PAD.L}
              y1={yy}
              x2={CHART_W - PAD.R}
              y2={yy}
              stroke="#ECEBE2"
              strokeDasharray="3 4"
            />
            <SvgText x={PAD.L - 6} y={yy + 3} textAnchor="end" fill="#A0A69B" fontSize={8}>
              {formatTick(t)}
            </SvgText>
          </React.Fragment>
        );
      })}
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
      {bars.map((b, i) => {
        const cx = xAt(i);
        const incomeH = PAD.T + ih - yAt(b.income);
        const expenseH = PAD.T + ih - yAt(b.expense);
        const selected = selectedIndex === i;
        return (
          <React.Fragment key={b.key}>
            <SvgText
              x={cx}
              y={chartHeight - 6}
              textAnchor="middle"
              fill={selected ? '#5F8A6E' : '#9AA196'}
              fontSize={8}>
              {b.label}
            </SvgText>
            <Rect
              x={cx - bw - 1}
              y={yAt(b.income)}
              width={bw}
              height={Math.max(0, incomeH)}
              rx={3}
              fill={INCOME_COLOR}
              opacity={selected ? 1 : 0.9}
            />
            <Rect
              x={cx + 1}
              y={yAt(b.expense)}
              width={bw}
              height={Math.max(0, expenseH)}
              rx={3}
              fill={EXPENSE_COLOR}
              opacity={selected ? 1 : 0.9}
            />
          </React.Fragment>
        );
      })}
      <Polyline
        points={netPts}
        fill="none"
        stroke={NET_COLOR}
        strokeWidth={2.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {bars.map((b, i) => {
        const selected = selectedIndex === i;
        return (
          <Circle
            key={`net-${b.key}`}
            cx={xAt(i)}
            cy={yAt(b.net)}
            r={selected ? 3.8 : 2.8}
            fill={NET_COLOR}
            stroke="#FFFEF9"
            strokeWidth={selected ? 1.6 : 1.2}
          />
        );
      })}
    </Svg>
  );
}

function DayDetailPanel({
  bar,
  scope,
  onClear,
}: {
  bar: FinanceFlowBar;
  scope: 'weekly' | 'monthly';
  onClear: () => void;
}) {
  const { fold } = useFoldTheme();
  const title = formatBarTitle(bar, scope);
  const hasFlow = bar.income > 0 || bar.expense > 0 || Math.abs(bar.net) > 0.005;
  const unitLabel = scope === 'weekly' ? '当天' : '当周';

  return (
    <View style={[styles.dayDetail, { backgroundColor: fold.paper2 }]}>
      <View style={styles.dayDetailHead}>
        <Text style={[styles.dayDetailTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {title}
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
      {!hasFlow ? (
        <Text style={[styles.dayDetailEmpty, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          {unitLabel}暂无流水记录
        </Text>
      ) : (
        <View style={styles.dayDetailRows}>
          {(
            [
              { label: '收入', color: INCOME_COLOR, value: bar.income },
              { label: '支出', color: EXPENSE_COLOR, value: bar.expense },
              { label: '净额', color: NET_COLOR, value: bar.net },
            ] as const
          ).map(row => (
            <View key={row.label} style={styles.dayDetailRow}>
              <View style={[styles.dayDetailDot, { backgroundColor: row.color }]} />
              <Text style={[styles.dayDetailLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                {row.label}
              </Text>
              <Text
                style={[styles.dayDetailValue, { color: fold.ink }]}
                maxFontSizeMultiplier={1.2}>
                {formatMoney(row.value)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function ReviewFinanceFlowChartPanel({
  series,
  scope,
  embedded = false,
  showInsight = true,
  chartHeight = DEFAULT_CHART_H,
  headRightOverride,
}: {
  series: ReviewFinanceDayPoint[];
  scope: Extract<ReviewFactsScope, 'weekly' | 'monthly'>;
  /** 嵌在首页维度卡内：无外框 */
  embedded?: boolean;
  showInsight?: boolean;
  chartHeight?: number;
  headRightOverride?: string;
}) {
  const { fold } = useFoldTheme();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const chartWidthRef = useRef(0);

  const bars = useMemo(() => {
    if (series.length === 0) {
      if (scope === 'weekly') {
        return ['一', '二', '三', '四', '五', '六', '日'].map((label, i) => ({
          key: `empty-${i}`,
          label,
          income: 0,
          expense: 0,
          net: 0,
        }));
      }
      return ['第1周', '第2周', '第3周', '第4周'].map((label, i) => ({
        key: `W${i + 1}`,
        label,
        income: 0,
        expense: 0,
        net: 0,
      }));
    }
    return scope === 'weekly'
      ? buildFinanceWeekDayBars(series)
      : buildFinanceMonthWeekBars(series);
  }, [scope, series]);

  const insight = useMemo(() => buildFinanceFlowChartInsight(bars, scope), [bars, scope]);
  const hasData = series.some(p => p.hasFlow || p.income > 0 || p.expense > 0);
  const selectedBar =
    selectedIndex != null && selectedIndex >= 0 && selectedIndex < bars.length
      ? bars[selectedIndex]!
      : null;

  useEffect(() => {
    setSelectedIndex(null);
  }, [series, scope]);

  const title = scope === 'weekly' ? '每日收支走势' : '每周收支与净额';
  const hint =
    scope === 'weekly'
      ? '收入与支出用并列柱，净额用折线；点击某天可查看当日详情。'
      : '收入、支出用分组柱，净额用折线；点击某周可查看当周详情。';

  const headRight =
    headRightOverride ??
    (scope === 'weekly'
      ? '近 7 天 · 元'
      : (() => {
          const first = series[0]?.ymd;
          const d = first ? parseYmd(first) : null;
          return d ? `${d.getMonth() + 1}月 · 元` : periodHeadRight(bars, scope);
        })());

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
          <Text style={[styles.noDataText, { color: fold.muted }]}>暂无按日流水数据</Text>
        </View>
      ) : (
        <Pressable
          style={styles.chartWrap}
          onLayout={e => {
            chartWidthRef.current = e.nativeEvent.layout.width;
          }}
          onPress={e => {
            const idx = barIndexFromLocationX(
              e.nativeEvent.locationX,
              chartWidthRef.current,
              bars.length,
            );
            setSelectedIndex(prev => (prev === idx ? null : idx));
          }}
          accessibilityRole="button"
          accessibilityLabel={
            scope === 'weekly'
              ? '收支图表，点击某天查看当日详情'
              : '收支图表，点击某周查看当周详情'
          }>
          <FinanceBarsLineChart
            bars={bars}
            chartHeight={chartHeight}
            selectedIndex={selectedIndex}
          />
        </Pressable>
      )}

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: INCOME_COLOR }]} />
          <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            收入
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: EXPENSE_COLOR }]} />
          <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            支出
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: NET_COLOR }]} />
          <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            净额
          </Text>
        </View>
      </View>

      {selectedBar ? (
        <DayDetailPanel
          bar={selectedBar}
          scope={scope}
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
  dayDetailLabel: { width: 40, fontSize: 10 },
  dayDetailValue: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
