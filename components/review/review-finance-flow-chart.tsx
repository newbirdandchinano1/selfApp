/**
 * 复盘财务 · 周/月收支图（对齐设计稿「每日收支走势 / 每周收支与净额」）。
 * 收入、支出用分组柱；净额用折线，三者不混成单一柱图。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { parseYmd } from '@/lib/date';
import type { ReviewFactsScope, ReviewFinanceDayPoint } from '@/lib/review/review-day-facts';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
}: {
  bars: FinanceFlowBar[];
  chartHeight: number;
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
      {bars.map((b, i) => {
        const cx = xAt(i);
        const incomeH = PAD.T + ih - yAt(b.income);
        const expenseH = PAD.T + ih - yAt(b.expense);
        return (
          <React.Fragment key={b.key}>
            <SvgText
              x={cx}
              y={chartHeight - 6}
              textAnchor="middle"
              fill="#9AA196"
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
              opacity={0.9}
            />
            <Rect
              x={cx + 1}
              y={yAt(b.expense)}
              width={bw}
              height={Math.max(0, expenseH)}
              rx={3}
              fill={EXPENSE_COLOR}
              opacity={0.9}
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
      {bars.map((b, i) => (
        <Circle
          key={`net-${b.key}`}
          cx={xAt(i)}
          cy={yAt(b.net)}
          r={2.8}
          fill={NET_COLOR}
          stroke="#FFFEF9"
          strokeWidth={1.2}
        />
      ))}
    </Svg>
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

  const title = scope === 'weekly' ? '每日收支走势' : '每周收支与净额';
  const hint =
    scope === 'weekly'
      ? '收入与支出采用并列柱形，净额采用折线；三者语义不同，不混成单一柱图。'
      : '收入、支出用分组柱；净额用折线观察每周现金流变化。';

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
        <View style={styles.chartWrap}>
          <FinanceBarsLineChart bars={bars} chartHeight={chartHeight} />
        </View>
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
