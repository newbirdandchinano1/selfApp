/**
 * 复盘首页 · 周/月「我的道路」维度卡
 * （对齐设计稿：KPI + 累计阶梯面积图 + 目标/项目摘要）。
 */
import { useFoldTheme, foldFonts } from '@/components/review/fold-ui';
import { ReviewLifeRoadProgressChartPanel } from '@/components/review/review-life-road-progress-chart';
import {
  emptyReviewLifeRoadFacts,
  type ReviewDayFacts,
} from '@/hooks/bridges/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function progressPct(done: number, total: number): number | null {
  if (!(total > 0)) return null;
  return Math.round((done / total) * 100);
}

function KpiCell({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.kpi, { backgroundColor: fold.paper2 }]}>
      <Text style={[styles.kpiLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      <Text style={[styles.kpiValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
        {value}
        {unit ? <Text style={[styles.kpiUnit, { color: fold.muted }]}>{unit}</Text> : null}
      </Text>
    </View>
  );
}

function MiniStat({ value, label }: { value: string; label: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.miniStat, { backgroundColor: fold.paper2 }]}>
      <Text style={[styles.miniValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
        {value}
      </Text>
      <Text style={[styles.miniLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

export function ReviewLifeRoadPeriodHomeCard({
  facts,
  scope,
}: {
  facts: ReviewDayFacts | null;
  scope: 'weekly' | 'monthly';
}) {
  const { fold } = useFoldTheme();
  const road = facts?.lifeRoad ?? emptyReviewLifeRoadFacts();
  const useMonth = scope === 'monthly';
  const done = useMonth ? road.monthDone : road.weekDone;
  const total = useMonth ? road.monthTotal : road.weekTotal;
  const pct = progressPct(done, total);
  const title = road.monthTitle?.trim() || null;
  const densityLabel = useMonth ? '推进密度' : '本周推进密度';
  const completeLabel = useMonth ? '本月推进完成' : '本周完成推进';
  const series = road.progressSeries ?? [];
  const grain = road.progressGrain ?? (useMonth ? 'week' : 'day');

  return (
    <View style={styles.root}>
      <View style={styles.kpiRow}>
        <KpiCell
          label={completeLabel}
          value={total > 0 ? `${done}` : '—'}
          unit={total > 0 ? ` / ${total} 项` : undefined}
        />
        <KpiCell
          label={densityLabel}
          value={pct != null ? String(pct) : '—'}
          unit={pct != null ? '%' : undefined}
        />
      </View>

      <ReviewLifeRoadProgressChartPanel
        series={series}
        grain={grain}
        scope={scope}
        embedded
        chartHeight={148}
      />

      <View style={[styles.goalPanel, { borderColor: fold.line }]}>
        <View style={styles.goalHead}>
          <Text style={[styles.goalHeadTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
            {useMonth ? '本月项目' : '目标与项目'}
          </Text>
          <Text style={[styles.goalHeadTag, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
            {useMonth
              ? `${road.monthProjectCount} 个项目`
              : road.monthStatusLabel || (title ? '在路上' : '暂无')}
          </Text>
        </View>
        {!useMonth && title ? (
          <Text
            style={[styles.goalTitle, { color: fold.ink }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.3}>
            {title}
          </Text>
        ) : !useMonth ? (
          <Text style={[styles.goalEmpty, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            未写本月目标
          </Text>
        ) : null}
        <View style={styles.miniRow}>
          <MiniStat value={`${road.monthProjectCount} 个`} label="本月项目" />
          <MiniStat value={`${road.monthProjectsDone} 个`} label="已完成项目" />
          <MiniStat
            value={pct != null ? `${pct}%` : '—'}
            label={useMonth ? '本月推进' : '本周推进'}
          />
        </View>
      </View>

      <View style={[styles.foot, { borderTopColor: fold.line }]}>
        <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          本月项目 <Text style={{ color: fold.pine, fontWeight: '600' }}>{road.monthProjectCount} 个</Text>
        </Text>
        <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
          查看详情 →
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, marginTop: 6 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpi: {
    flex: 1,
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
  goalPanel: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 8,
  },
  goalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalHeadTitle: { fontSize: 12, fontWeight: '700' },
  goalHeadTag: { fontSize: 9, fontWeight: '600' },
  goalTitle: {
    fontFamily: foldFonts.serif,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
  },
  goalEmpty: { fontSize: 12, lineHeight: 18 },
  miniRow: { flexDirection: 'row', gap: 7, marginTop: 2 },
  miniStat: {
    flex: 1,
    borderRadius: 11,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  miniValue: { fontSize: 15, fontWeight: '700', marginBottom: 3 },
  miniLabel: { fontSize: 9 },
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
