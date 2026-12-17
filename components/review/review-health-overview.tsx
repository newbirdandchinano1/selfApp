/**
 * 复盘健康「总览」：水分 / 蛋白 / 碳水 / 热量（+ 可选体重）。
 * 日卡片与详情共用；详情侧已迁出总览后仅卡片主展示。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import type { ReviewDayFacts, ReviewFactsScope } from '@/lib/review/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function MetricRow({
  label,
  value,
  target,
  unit,
  compact,
}: {
  label: string;
  value: number;
  target?: number;
  unit: string;
  compact?: boolean;
}) {
  const { fold } = useFoldTheme();
  const hasTarget = target != null && target > 0;
  const ratio = hasTarget ? Math.min(1, value / (target as number)) : 0;
  return (
    <View style={compact ? styles.metricRowCompact : styles.metricRow}>
      <View style={styles.metricHead}>
        <Text style={[compact ? styles.metricLabelCompact : styles.metricLabel, { color: fold.muted }]}>
          {label}
        </Text>
        <Text style={[compact ? styles.metricValueCompact : styles.metricValue, { color: fold.ink2 }]}>
          {unit === 'kcal' ? Math.round(value) : round1(value)}
          {hasTarget ? ` / ${unit === 'kcal' ? Math.round(target as number) : round1(target as number)}` : ''}
          {unit ? ` ${unit}` : ''}
        </Text>
      </View>
      {hasTarget ? (
        <View style={[styles.barTrack, compact && styles.barTrackCompact, { backgroundColor: fold.paper2 }]}>
          <View style={[styles.barFill, { width: `${Math.round(ratio * 100)}%`, backgroundColor: fold.sage }]} />
        </View>
      ) : null}
    </View>
  );
}

export function ReviewHealthOverview({
  health,
  scope = 'daily',
  showTitle = false,
  compact = false,
}: {
  health: ReviewDayFacts['health'];
  scope?: ReviewFactsScope;
  showTitle?: boolean;
  /** 卡片内更紧凑 */
  compact?: boolean;
}) {
  const { fold } = useFoldTheme();
  const showTargets = scope === 'daily';

  return (
    <View style={compact ? styles.rootCompact : styles.root}>
      {showTitle ? (
        <Text style={[styles.sectionTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
          总览
        </Text>
      ) : null}
      <MetricRow
        label="水分"
        value={health.hydration}
        target={showTargets ? health.targetHydration : undefined}
        unit="ml"
        compact={compact}
      />
      <MetricRow
        label="蛋白"
        value={health.protein}
        target={showTargets ? health.targetProtein : undefined}
        unit="g"
        compact={compact}
      />
      <MetricRow
        label="碳水"
        value={health.carbohydrate}
        target={showTargets ? health.targetCarbohydrate : undefined}
        unit="g"
        compact={compact}
      />
      <MetricRow
        label="热量"
        value={health.calories}
        target={showTargets ? health.targetCalories : undefined}
        unit="kcal"
        compact={compact}
      />
      {health.weightKg != null || health.weightLastKg != null ? (
        <Text
          style={[compact ? styles.weightLineCompact : styles.weightLine, { color: fold.ink2 }]}
          maxFontSizeMultiplier={1.3}>
          {scope === 'daily'
            ? `今日体重 ${health.weightKg} kg`
            : health.weightFirstKg != null &&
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  rootCompact: { gap: 5, marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  metricRow: { gap: 4 },
  metricRowCompact: { gap: 2 },
  metricHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricLabel: { fontSize: 12 },
  metricLabelCompact: { fontSize: 11 },
  metricValue: { fontSize: 13, fontWeight: '600' },
  metricValueCompact: { fontSize: 12, fontWeight: '600' },
  barTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  barTrackCompact: { height: 3 },
  barFill: { height: '100%', borderRadius: 2 },
  weightLine: { fontSize: 13, marginTop: 4 },
  weightLineCompact: { fontSize: 11, marginTop: 2, fontWeight: '600' },
});
