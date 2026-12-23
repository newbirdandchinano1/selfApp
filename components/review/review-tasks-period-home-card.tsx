/**
 * 复盘首页 · 周/月任务维度卡（对齐设计稿：执行密度 + 柱图 + 三轴 chip + 洞察脚注）。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { countFactItemProgress } from '@/hooks/review/review-dimension-card-preview';
import { parseYmd } from '@/lib/date';
import type {
  ReviewDayFacts,
  ReviewFactsScope,
  ReviewTasksDayPoint,
} from '@/lib/review/review-day-facts';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

/** 设计稿柱色：高亮蓝 / 常态蓝 / 空灰 */
const BAR = {
  high: '#2F6BFF',
  mid: '#8BA8FF',
  empty: '#D8DCE6',
} as const;

const WEEKDAY_CN = ['日', '一', '二', '三', '四', '五', '六'] as const;
const WEEKDAY_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

type AxisProgress = { done: number; total: number; pct: number };
type ChartBar = { key: string; label: string; pct: number; done: number; total: number };

function axisOf(
  items: ReviewDayFacts['frogs'],
  scope: ReviewFactsScope,
): AxisProgress {
  const { done, total } = countFactItemProgress(items, scope);
  return {
    done,
    total,
    pct: total > 0 ? Math.round((done / total) * 100) : 0,
  };
}

function weekdayLabel(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  return WEEKDAY_CN[d.getDay()] ?? '';
}

function weekdayFull(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  return WEEKDAY_FULL[d.getDay()] ?? '';
}

/** 月：按日号切成 W1–W4（1–7 / 8–14 / 15–21 / 22+） */
function buildMonthWeekBars(series: ReviewTasksDayPoint[]): ChartBar[] {
  const buckets = [
    { key: 'W1', label: 'W1', done: 0, total: 0 },
    { key: 'W2', label: 'W2', done: 0, total: 0 },
    { key: 'W3', label: 'W3', done: 0, total: 0 },
    { key: 'W4', label: 'W4', done: 0, total: 0 },
  ];
  for (const p of series) {
    const day = Number(p.ymd.slice(8, 10));
    if (!Number.isFinite(day) || day < 1) continue;
    const idx = Math.min(3, Math.floor((day - 1) / 7));
    buckets[idx]!.done += p.done;
    buckets[idx]!.total += p.total;
  }
  return buckets.map(b => ({
    ...b,
    pct: b.total > 0 ? Math.round((b.done / b.total) * 100) : 0,
  }));
}

function buildWeekDayBars(series: ReviewTasksDayPoint[]): ChartBar[] {
  return series.map(p => ({
    key: p.ymd,
    label: weekdayLabel(p.ymd),
    pct: p.pct,
    done: p.done,
    total: p.total,
  }));
}

function barColor(pct: number, peakPct: number): string {
  if (pct <= 0) return BAR.empty;
  if (peakPct > 0 && pct >= peakPct * 0.92) return BAR.high;
  return BAR.mid;
}

function mostStableAxis(axes: { label: string; pct: number; total: number }[]): string | null {
  const eligible = axes.filter(a => a.total > 0);
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => b.pct - a.pct || b.total - a.total);
  return eligible[0]!.label;
}

export function buildTasksPeriodInsight(
  scope: 'weekly' | 'monthly',
  series: ReviewTasksDayPoint[],
  frogs: AxisProgress,
  todos: AxisProgress,
  habits: AxisProgress,
  densityPct: number | null,
): string {
  const stable = mostStableAxis([
    { label: '青蛙', pct: frogs.pct, total: frogs.total },
    { label: '待办', pct: todos.pct, total: todos.total },
    { label: '习惯', pct: habits.pct, total: habits.total },
  ]);
  const stableBit = stable ? `${stable}轴最稳` : '三轴暂无安排';

  if (scope === 'monthly') {
    const dens = densityPct != null ? `月度执行密度 ${densityPct}%` : '月度执行密度 —';
    return `${dens} · ${stableBit}`;
  }

  const withWork = series.filter(p => p.total > 0);
  if (withWork.length === 0) return `本周暂无任务安排 · ${stableBit}`;
  const worst = [...withWork].sort((a, b) => a.pct - b.pct || a.total - b.total)[0]!;
  const avg =
    withWork.reduce((s, p) => s + p.pct, 0) / Math.max(1, withWork.length);
  if (worst.pct < avg - 8 || worst.pct < 70) {
    return `${weekdayFull(worst.ymd)}略低 (${worst.done}/${worst.total}) · ${stableBit}`;
  }
  return `本周节奏较稳 · ${stableBit}`;
}

function DensityRow({ done, total }: { done: number; total: number }) {
  const { fold } = useFoldTheme();
  return (
    <View style={styles.densityRow}>
      <Text style={[styles.densityLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        执行密度
      </Text>
      <Text style={[styles.densityNum, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
        {done}
        <Text style={[styles.densitySlash, { color: fold.ink }]}>/{total}</Text>
      </Text>
      <Text style={[styles.densityUnit, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
        天次
      </Text>
    </View>
  );
}

function AxisChip({
  label,
  done,
  total,
  tone,
}: {
  label: string;
  done: number;
  total: number;
  tone: 'green' | 'gray' | 'blue';
}) {
  const { fold } = useFoldTheme();
  const toneStyle =
    tone === 'green'
      ? { backgroundColor: fold.sage2, color: '#36594D', borderColor: 'rgba(95,138,110,0.28)' }
      : tone === 'blue'
        ? { backgroundColor: 'rgba(47,107,255,0.1)', color: '#2F4F9A', borderColor: 'rgba(47,107,255,0.22)' }
        : { backgroundColor: fold.paper2, color: fold.ink2, borderColor: fold.line };

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: toneStyle.backgroundColor,
          borderColor: toneStyle.borderColor,
        },
      ]}>
      <Text style={[styles.chipText, { color: toneStyle.color }]} maxFontSizeMultiplier={1.2}>
        {label} {done}/{total}
      </Text>
    </View>
  );
}

function formatBarTitle(bar: ChartBar, scope: 'weekly' | 'monthly'): string {
  if (scope === 'monthly') return bar.label.startsWith('W') ? `第${bar.label.slice(1)}周` : bar.label;
  if (/^\d{4}-\d{2}-\d{2}$/.test(bar.key)) {
    const d = parseYmd(bar.key);
    if (d) return `周${WEEKDAY_CN[d.getDay()] ?? ''} · ${d.getMonth() + 1}/${d.getDate()}`;
  }
  return bar.label ? `周${bar.label}` : bar.key;
}

function PeriodBarChart({
  bars,
  selectedKey,
  onSelectBar,
}: {
  bars: ChartBar[];
  selectedKey: string | null;
  onSelectBar: (bar: ChartBar) => void;
}) {
  const { fold } = useFoldTheme();
  const peak = Math.max(0, ...bars.map(b => b.pct));
  const chartH = 72;

  return (
    <View style={[styles.chartWrap, { backgroundColor: fold.paper2 }]}>
      <View style={[styles.chartGuide, { borderColor: fold.line }]} />
      <View style={[styles.barsRow, { height: chartH }]}>
        {bars.map(b => {
          const h = b.pct <= 0 ? 4 : Math.max(8, Math.round((b.pct / 100) * chartH));
          const selected = selectedKey === b.key;
          return (
            <Pressable
              key={b.key}
              style={[styles.barCol, selected && { backgroundColor: 'rgba(47,107,255,0.08)', borderRadius: 8 }]}
              onPress={() => onSelectBar(b)}
              accessibilityRole="button"
              accessibilityLabel={`${b.label}完成率${b.pct}%`}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: h,
                      backgroundColor: barColor(b.pct, peak),
                      opacity: selected ? 1 : 0.92,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.barLabel,
                  { color: selected ? fold.pine : fold.muted, fontWeight: selected ? '700' : '600' },
                ]}
                maxFontSizeMultiplier={1.15}>
                {b.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function DayDetailPanel({
  bar,
  scope,
  onClear,
}: {
  bar: ChartBar;
  scope: 'weekly' | 'monthly';
  onClear: () => void;
}) {
  const { fold } = useFoldTheme();
  const title = formatBarTitle(bar, scope);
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
      {bar.total <= 0 ? (
        <Text style={[styles.dayDetailEmpty, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          {unitLabel}暂无安排任务
        </Text>
      ) : (
        <View style={styles.dayDetailRow}>
          <Text style={[styles.dayDetailLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            完成
          </Text>
          <Text style={[styles.dayDetailValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
            {bar.done} / {bar.total} 项
          </Text>
          <Text style={[styles.dayDetailPct, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
            {bar.pct}%
          </Text>
        </View>
      )}
    </View>
  );
}

export function ReviewTasksPeriodHomeCard({
  facts,
  scope,
}: {
  facts: ReviewDayFacts | null;
  scope: 'weekly' | 'monthly';
}) {
  const { fold } = useFoldTheme();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const series = facts?.tasksDailySeries ?? [];
  const frogs = axisOf(facts?.frogs ?? [], scope);
  const todos = axisOf(facts?.todos ?? [], scope);
  const habits = axisOf(facts?.habits ?? [], scope);
  const done = frogs.done + todos.done + habits.done;
  const total = frogs.total + todos.total + habits.total;
  const densityPct = total > 0 ? Math.round((done / total) * 100) : null;

  const bars = useMemo(() => {
    if (series.length > 0) {
      return scope === 'weekly' ? buildWeekDayBars(series) : buildMonthWeekBars(series);
    }
    if (scope === 'weekly') {
      return ['一', '二', '三', '四', '五', '六', '日'].map((label, i) => ({
        key: `empty-${i}`,
        label,
        pct: 0,
        done: 0,
        total: 0,
      }));
    }
    return ['W1', 'W2', 'W3', 'W4'].map(label => ({
      key: label,
      label,
      pct: 0,
      done: 0,
      total: 0,
    }));
  }, [scope, series]);

  const selectedBar = selectedKey != null ? bars.find(b => b.key === selectedKey) ?? null : null;

  useEffect(() => {
    setSelectedKey(null);
  }, [scope, series]);

  const insight = buildTasksPeriodInsight(scope, series, frogs, todos, habits, densityPct);

  return (
    <View style={styles.root}>
      <DensityRow done={done} total={total} />
      <PeriodBarChart
        bars={bars}
        selectedKey={selectedKey}
        onSelectBar={bar => setSelectedKey(prev => (prev === bar.key ? null : bar.key))}
      />
      <View style={styles.chipRow}>
        <AxisChip label="青蛙" done={frogs.done} total={frogs.total} tone="green" />
        <AxisChip label="待办" done={todos.done} total={todos.total} tone="gray" />
        <AxisChip label="习惯" done={habits.done} total={habits.total} tone="blue" />
      </View>
      {selectedBar ? (
        <DayDetailPanel
          bar={selectedBar}
          scope={scope}
          onClear={() => setSelectedKey(null)}
        />
      ) : (
        <View style={[styles.foot, { borderTopColor: fold.line }]}>
          <Text style={[styles.footText, { color: fold.muted }]} numberOfLines={2} maxFontSizeMultiplier={1.25}>
            {insight}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, marginTop: 6 },
  densityRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  densityLabel: { fontSize: 12, fontWeight: '500' },
  densityNum: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  densitySlash: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  densityUnit: {
    fontSize: 13,
    fontWeight: '700',
  },
  chartWrap: {
    borderRadius: 14,
    paddingTop: 14,
    paddingBottom: 8,
    paddingHorizontal: 10,
    overflow: 'hidden',
  },
  chartGuide: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 14 + 36,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 28,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '72%',
    maxWidth: 18,
    borderRadius: 5,
    minHeight: 4,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  foot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  footText: {
    fontSize: 11,
    lineHeight: 16,
  },
  dayDetail: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 11,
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
  dayDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayDetailLabel: { width: 36, fontSize: 10 },
  dayDetailValue: {
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dayDetailPct: {
    minWidth: 40,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
