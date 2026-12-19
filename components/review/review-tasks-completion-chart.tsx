/**
 * 复盘任务 · 周/月执行率图（对齐设计稿「每日任务完成率 / 每日执行率趋势」）。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { parseYmd } from '@/lib/date';
import type { ReviewFactsScope, ReviewTasksDayPoint } from '@/lib/review/review-day-facts';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

const RATE_COLOR = '#5F8A6E';
const VOLUME_COLOR = '#DDE5D9';
const MA_COLOR = '#E0B35A';

const CHART_W = 340;
const LINE_H = 155;
const BARS_H = 72;
const PAD = { L: 31, R: 8, T: 12, B: 25 };
const WEEKDAY_CN = ['日', '一', '二', '三', '四', '五', '六'] as const;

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

function buildXLabels(series: ReviewTasksDayPoint[], scope: 'weekly' | 'monthly'): string[] {
  if (scope === 'weekly') return series.map(p => weekdayLabel(p.ymd));
  const n = series.length;
  if (n <= 10) return series.map(p => monthDayLabel(p.ymd));
  const step = Math.max(1, Math.round((n - 1) / 8));
  return series.map((p, i) =>
    i === 0 || i === n - 1 || i % step === 0 ? monthDayLabel(p.ymd) : '',
  );
}

function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const from = Math.max(0, i - window + 1);
    const slice = values.slice(from, i + 1);
    const sum = slice.reduce((a, b) => a + b, 0);
    return Math.round(sum / slice.length);
  });
}

export function buildTasksCompletionChartInsight(
  series: ReviewTasksDayPoint[],
  scope: 'weekly' | 'monthly',
): string {
  const withWork = series.filter(p => p.total > 0);
  if (withWork.length === 0) {
    return scope === 'weekly'
      ? '本周还没有足够的任务安排，排几天日程后再看完成率波动。'
      : '本月还没有足够的任务安排，积累几天后再观察阶段变化。';
  }

  if (scope === 'weekly') {
    const best = [...withWork].sort((a, b) => b.pct - a.pct || b.done - a.done)[0]!;
    const worst = [...withWork].sort((a, b) => a.pct - b.pct || a.total - b.total)[0]!;
    const bestLabel = weekdayLabel(best.ymd);
    const worstLabel = weekdayLabel(worst.ymd);
    if (best.ymd === worst.ymd || Math.abs(best.pct - worst.pct) < 8) {
      return '本周完成率起伏不大。建议结合当天安排任务量判断波动，而不是只看完成项数。';
    }
    return `周${bestLabel}完成率较高，周${worstLabel}明显回落。建议结合当天安排任务量判断波动，而不是只看完成项数。`;
  }

  const third = Math.max(1, Math.floor(withWork.length / 3));
  const early = withWork.slice(0, third);
  const mid = withWork.slice(third, third * 2);
  const late = withWork.slice(third * 2);
  const avg = (xs: ReviewTasksDayPoint[]) =>
    xs.length === 0 ? 0 : xs.reduce((s, p) => s + p.pct, 0) / xs.length;
  const earlyAvg = avg(early);
  const midAvg = avg(mid);
  const lateAvg = avg(late);
  const bits: string[] = [];
  if (earlyAvg >= 60) bits.push('月初执行较稳定');
  else bits.push('月初执行偏弱');
  if (midAvg < earlyAvg - 8) bits.push('中旬出现低谷');
  else if (midAvg > earlyAvg + 8) bits.push('中旬有所抬升');
  if (lateAvg > midAvg + 5) bits.push('最近几天有所恢复');
  else if (lateAvg < midAvg - 5) bits.push('下旬仍偏弱');
  else bits.push('下旬节奏与中旬接近');
  return `${bits.join('，')}。比起单一月平均值，这种阶段变化更值得复盘。`;
}

function LineRateChart({
  series,
  labels,
  ma,
}: {
  series: ReviewTasksDayPoint[];
  labels: string[];
  ma?: number[];
}) {
  const iw = CHART_W - PAD.L - PAD.R;
  const ih = LINE_H - PAD.T - PAD.B;
  const n = Math.max(series.length, 1);
  const xAt = (i: number) => PAD.L + (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const yAt = (v: number) => PAD.T + ih - (Math.min(100, Math.max(0, v)) / 100) * ih;
  const ticks = [0, 25, 50, 75, 100];
  const ratePts = series.map((p, i) => `${xAt(i)},${yAt(p.pct)}`).join(' ');
  const maPts = ma?.map((v, i) => `${xAt(i)},${yAt(v)}`).join(' ');

  return (
    <Svg width="100%" height={LINE_H} viewBox={`0 0 ${CHART_W} ${LINE_H}`}>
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
            {`${t}%`}
          </SvgText>
        </React.Fragment>
      ))}
      {labels.map((label, i) =>
        label ? (
          <SvgText
            key={`x-${i}`}
            x={xAt(i)}
            y={LINE_H - 6}
            textAnchor="middle"
            fill="#9AA196"
            fontSize={8}>
            {label}
          </SvgText>
        ) : null,
      )}
      {maPts ? (
        <Polyline
          points={maPts}
          fill="none"
          stroke={MA_COLOR}
          strokeWidth={2}
          strokeDasharray="4 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      <Polyline
        points={ratePts}
        fill="none"
        stroke={RATE_COLOR}
        strokeWidth={2.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {series.map((p, i) => (
        <Circle
          key={`r-${i}`}
          cx={xAt(i)}
          cy={yAt(p.pct)}
          r={2.5}
          fill={RATE_COLOR}
          stroke="#FFFEF9"
          strokeWidth={1.2}
        />
      ))}
    </Svg>
  );
}

function VolumeBars({ series, labels }: { series: ReviewTasksDayPoint[]; labels: string[] }) {
  const iw = CHART_W - 25 - 8;
  const ih = BARS_H - 10 - 22;
  const max = Math.max(10, ...series.map(p => p.total));
  const n = Math.max(series.length, 1);

  return (
    <Svg width="100%" height={BARS_H} viewBox={`0 0 ${CHART_W} ${BARS_H}`}>
      {[0, 0.5, 1].map(f => {
        const yy = 10 + ih * (1 - f);
        return (
          <Line
            key={f}
            x1={25}
            y1={yy}
            x2={CHART_W - 8}
            y2={yy}
            stroke="#ECEBE2"
            strokeDasharray="3 4"
          />
        );
      })}
      {series.map((p, i) => {
        const bw = (iw / n) * 0.42;
        const x = 25 + (iw * (i + 0.5)) / n - bw / 2;
        const h = (p.total / max) * ih;
        const y = 10 + ih - h;
        return (
          <React.Fragment key={p.ymd}>
            <Rect x={x} y={y} width={bw} height={Math.max(h, 2)} rx={4} fill={VOLUME_COLOR} />
            {labels[i] ? (
              <SvgText
                x={25 + (iw * (i + 0.5)) / n}
                y={BARS_H - 6}
                textAnchor="middle"
                fill="#9AA196"
                fontSize={8}>
                {labels[i]}
              </SvgText>
            ) : null}
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

export function ReviewTasksCompletionChartPanel({
  series,
  scope,
}: {
  series: ReviewTasksDayPoint[];
  scope: Extract<ReviewFactsScope, 'weekly' | 'monthly'>;
}) {
  const { fold } = useFoldTheme();
  const labels = useMemo(() => buildXLabels(series, scope), [series, scope]);
  const insight = useMemo(() => buildTasksCompletionChartInsight(series, scope), [series, scope]);
  const ma = useMemo(
    () => (scope === 'monthly' ? movingAverage(series.map(p => p.pct), 7) : undefined),
    [scope, series],
  );

  const title = scope === 'weekly' ? '每日任务完成率' : '每日执行率趋势';
  const headRight = scope === 'weekly' ? '周一—周日' : '本月';
  const hint =
    scope === 'weekly'
      ? '折线展示每日完成率；下方浅色柱辅助判断当天任务量，避免只看完成数量产生误读。'
      : '按天观察执行率，平滑线帮助判断阶段变化；原始点保留日常波动。';

  return (
    <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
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

      {series.length === 0 ? (
        <View style={[styles.noData, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.noDataText, { color: fold.muted }]}>暂无按日执行率数据</Text>
        </View>
      ) : (
        <View style={styles.chartWrap}>
          <LineRateChart series={series} labels={labels} ma={ma} />
          {scope === 'weekly' ? <VolumeBars series={series} labels={labels} /> : null}
        </View>
      )}

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: RATE_COLOR }]} />
          <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            {scope === 'weekly' ? '完成率' : '每日完成率'}
          </Text>
        </View>
        {scope === 'weekly' ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: VOLUME_COLOR }]} />
            <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              安排任务量
            </Text>
          </View>
        ) : (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: MA_COLOR }]} />
            <Text style={[styles.legendText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              7日移动均线
            </Text>
          </View>
        )}
      </View>

      <View style={[styles.insight, { backgroundColor: '#F0F3EB' }]}>
        <Text style={[styles.insightText, { color: '#607766' }]} maxFontSizeMultiplier={1.25}>
          {insight}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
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
  chartWrap: { width: '100%', overflow: 'hidden', gap: 4 },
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
