/**
 * 复盘健康「总览」：水分 / 蛋白 / 碳水 / 热量（+ 可选体重）。
 * 日卡片对齐移动端设计稿：综合进度 + 体重辅轴 + 四色横条 + 页脚。
 * 周/月详情折线见 `ReviewHealthNutritionChartPanel`；本组件周月仍可作合计条兜底。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import type { ReviewDayFacts, ReviewFactsScope } from '@/lib/review/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

/** 设计稿 bar 色：水分蓝 / 蛋白松绿 / 碳水金 / 热量陶红 */
const BAR_COLORS = {
  hydration: '#7895A5',
  protein: '#5F8A6E',
  carbohydrate: '#E0B35A',
  calories: '#C87962',
} as const;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function formatMetricValue(value: number, unit: string): string {
  return unit === 'kcal' || unit === 'ml' ? String(Math.round(value)) : String(round1(value));
}

function metricPct(value: number, target: number): number | null {
  if (!(target > 0)) return null;
  return Math.min(100, Math.round((value / target) * 100));
}

/** 四项目标完成度均值（封顶 100%）；无目标时返回 null */
export function compositeNutritionPct(health: ReviewDayFacts['health']): number | null {
  const parts = [
    metricPct(health.hydration, health.targetHydration),
    metricPct(health.protein, health.targetProtein),
    metricPct(health.carbohydrate, health.targetCarbohydrate),
    metricPct(health.calories, health.targetCalories),
  ].filter((n): n is number => n != null);
  if (parts.length === 0) return null;
  return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
}

function BarRow({
  label,
  value,
  target,
  unit,
  color,
  compact,
}: {
  label: string;
  value: number;
  target?: number;
  unit: string;
  color: string;
  compact?: boolean;
}) {
  const { fold } = useFoldTheme();
  const hasTarget = target != null && target > 0;
  const ratio = hasTarget ? Math.min(1, value / (target as number)) : 0;
  // 卡片紧凑：水分/热量不写单位；详情：水分带 ml，热量仍省略 kcal（对齐设计稿）
  const targetSuffix = !hasTarget
    ? ''
    : unit === 'g'
      ? ' g'
      : unit === 'ml' && !compact
        ? ' ml'
        : '';
  const valueText = hasTarget
    ? `${formatMetricValue(value, unit)} / ${formatMetricValue(target as number, unit)}${targetSuffix}`
    : `${formatMetricValue(value, unit)}${unit ? ` ${unit}` : ''}`;

  return (
    <View style={compact ? styles.barRowCompact : styles.barRow}>
      <Text
        style={[compact ? styles.barLabelCompact : styles.barLabel, { color: fold.muted }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      {hasTarget ? (
        <View style={[styles.barTrack, { backgroundColor: fold.paper2 }]}>
          <View style={[styles.barFill, { width: `${Math.round(ratio * 100)}%`, backgroundColor: color }]} />
        </View>
      ) : (
        <View style={styles.barTrackSpacer} />
      )}
      <Text
        style={[compact ? styles.barValueCompact : styles.barValue, { color: fold.ink2 }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}>
        {valueText}
      </Text>
    </View>
  );
}

function DailyPrimary({
  health,
  compact,
}: {
  health: ReviewDayFacts['health'];
  compact?: boolean;
}) {
  const { fold } = useFoldTheme();
  const pct = compositeNutritionPct(health);
  const weight = health.weightKg;

  return (
    <View style={compact ? styles.primaryCompact : styles.primary}>
      <View style={styles.primaryMain}>
        <View style={styles.primaryNumRow}>
          <Text
            style={[compact ? styles.primaryNumCompact : styles.primaryNum, { color: fold.ink }]}
            maxFontSizeMultiplier={1.25}>
            {pct != null ? pct : '—'}
          </Text>
          {pct != null ? (
            <Text style={[styles.primaryNumSuffix, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              % 综合进度
            </Text>
          ) : (
            <Text style={[styles.primaryNumSuffix, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              暂无目标
            </Text>
          )}
        </View>
        <Text style={[styles.primaryCaption, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          四项营养 · 按各自目标计算
        </Text>
      </View>
      {weight != null ? (
        <View style={styles.sideStat}>
          <Text style={[styles.sideStatValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
            {round1(weight)} kg
          </Text>
          <Text style={[styles.sideStatLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            今日体重
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function DailyFoot({ recordCount }: { recordCount: number }) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.foot, { borderTopColor: fold.line }]}>
      <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        摄入记录{' '}
        <Text style={{ color: fold.pine, fontWeight: '600' }}>{recordCount} 笔</Text>
      </Text>
      <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
        查看详情 →
      </Text>
    </View>
  );
}

export function ReviewHealthOverview({
  health,
  scope = 'daily',
  showTitle = false,
  compact = false,
  showFoot = false,
  showPrimary = true,
}: {
  health: ReviewDayFacts['health'];
  scope?: ReviewFactsScope;
  showTitle?: boolean;
  /** 卡片内更紧凑 */
  compact?: boolean;
  /** 日卡片页脚：摄入笔数 + 查看详情 */
  showFoot?: boolean;
  /** 日卡主指标行；详情页 KPI 已外置时可关 */
  showPrimary?: boolean;
}) {
  const { fold } = useFoldTheme();
  const showTargets = scope === 'daily';
  const isDailyCard = scope === 'daily' && compact;

  return (
    <View style={isDailyCard ? styles.rootCard : compact ? styles.rootCompact : styles.root}>
      {showTitle ? (
        <Text style={[styles.sectionTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
          总览
        </Text>
      ) : null}

      {scope === 'daily' && showPrimary ? <DailyPrimary health={health} compact={compact} /> : null}

      <View style={isDailyCard ? styles.barsCard : styles.bars}>
        <BarRow
          label="水分"
          value={health.hydration}
          target={showTargets ? health.targetHydration : undefined}
          unit="ml"
          color={BAR_COLORS.hydration}
          compact={compact}
        />
        <BarRow
          label="蛋白"
          value={health.protein}
          target={showTargets ? health.targetProtein : undefined}
          unit="g"
          color={BAR_COLORS.protein}
          compact={compact}
        />
        <BarRow
          label="碳水"
          value={health.carbohydrate}
          target={showTargets ? health.targetCarbohydrate : undefined}
          unit="g"
          color={BAR_COLORS.carbohydrate}
          compact={compact}
        />
        <BarRow
          label="热量"
          value={health.calories}
          target={showTargets ? health.targetCalories : undefined}
          unit="kcal"
          color={BAR_COLORS.calories}
          compact={compact}
        />
      </View>

      {scope !== 'daily' && (health.weightKg != null || health.weightLastKg != null) ? (
        <Text style={[styles.weightLine, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
          {health.weightFirstKg != null &&
          health.weightLastKg != null &&
          health.weightFirstKg !== health.weightLastKg
            ? `体重 ${health.weightFirstKg} → ${health.weightLastKg} kg`
            : `体重 ${health.weightLastKg ?? health.weightKg} kg`}
        </Text>
      ) : null}
      {scope !== 'daily' && (health.daysWithData ?? 0) > 0 ? (
        <Text style={[styles.weightLine, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          {health.periodDays
            ? `有记 ${health.daysWithData}/${health.periodDays} 天`
            : `有记 ${health.daysWithData} 天`}
        </Text>
      ) : null}

      {showFoot && scope === 'daily' ? <DailyFoot recordCount={health.records.length} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  rootCompact: { gap: 6, marginTop: 2 },
  rootCard: { gap: 10, marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  primary: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  primaryCompact: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  primaryMain: { flex: 1, minWidth: 0 },
  primaryNumRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  primaryNum: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 32,
  },
  primaryNumCompact: {
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 28,
  },
  primaryNumSuffix: {
    fontSize: 10,
    fontWeight: '500',
    marginLeft: 3,
  },
  primaryCaption: {
    fontSize: 9,
    marginTop: 4,
  },
  sideStat: { alignItems: 'flex-end', flexShrink: 0 },
  sideStatValue: { fontSize: 13, fontWeight: '700' },
  sideStatLabel: { fontSize: 9, marginTop: 2 },
  bars: { gap: 8 },
  barsCard: { gap: 8 },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barLabel: { width: 36, fontSize: 11 },
  barLabelCompact: { width: 32, fontSize: 9 },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: 10,
    overflow: 'hidden',
  },
  barTrackSpacer: { flex: 1 },
  barFill: { height: '100%', borderRadius: 10 },
  barValue: {
    width: 88,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  barValueCompact: {
    width: 78,
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  weightLine: { fontSize: 13, marginTop: 4 },
  foot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 2,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footLeft: { fontSize: 9 },
  footRight: { fontSize: 9, fontWeight: '600' },
});
