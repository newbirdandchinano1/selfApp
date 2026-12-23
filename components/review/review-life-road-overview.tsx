/**
 * 复盘「我的道路」日卡总览：对齐设计稿
 * 本月目标标题 + 状态 · 本周推进条 · 本月项目脚注。
 */
import { useFoldTheme, foldFonts } from '@/components/review/fold-ui';
import {
  emptyReviewLifeRoadFacts,
  type ReviewFactsScope,
  type ReviewLifeRoadFacts,
} from '@/hooks/bridges/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function progressPct(done: number, total: number): number | null {
  if (!(total > 0)) return null;
  return Math.round((done / total) * 100);
}

function DailyFoot({ projectCount }: { projectCount: number }) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.foot, { borderTopColor: fold.line }]}>
      <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        本月项目{' '}
        <Text style={{ color: fold.pine, fontWeight: '600' }}>{projectCount} 个</Text>
      </Text>
      <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
        查看详情 →
      </Text>
    </View>
  );
}

export function ReviewLifeRoadOverview({
  lifeRoad,
  scope = 'daily',
  compact = true,
  showFoot = false,
}: {
  lifeRoad: ReviewLifeRoadFacts | null | undefined;
  scope?: ReviewFactsScope;
  compact?: boolean;
  showFoot?: boolean;
}) {
  const { fold } = useFoldTheme();
  const road = lifeRoad ?? emptyReviewLifeRoadFacts();
  const useMonthAxis = scope === 'monthly';
  const done = useMonthAxis ? road.monthDone : road.weekDone;
  const total = useMonthAxis ? road.monthTotal : road.weekTotal;
  const pct = progressPct(done, total);
  const progressLabel = useMonthAxis ? '本月推进' : '本周推进';
  const title = road.monthTitle?.trim() || null;
  const weekTitles = useMonthAxis
    ? []
    : (road.weekTitles ?? []).map(t => t.trim()).filter(Boolean).slice(0, 3);
  const meta =
    road.monthLabel || road.monthStatusLabel
      ? `本月目标${road.monthLabel ? ` · ${road.monthLabel}` : ''}`
      : '本月目标';

  const emptyHint =
    road.emptyReason === 'no_month_goal'
      ? '未写本月目标'
      : road.emptyReason === 'no_projects'
        ? '本月暂无挂载项目'
        : total <= 0
          ? useMonthAxis
            ? '本月暂无挂载推进'
            : '本周暂无挂载推进'
          : null;

  return (
    <View style={compact ? styles.rootCard : styles.root}>
      {title ? (
        <>
          <Text
            style={[styles.roadName, { color: fold.ink }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.3}>
            {title}
          </Text>
          <Text style={[styles.roadMeta, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            {meta}
          </Text>
        </>
      ) : (
        <Text style={[styles.roadNameEmpty, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
          {emptyHint ?? '道路上还没有结构化推进'}
        </Text>
      )}

      <View style={styles.progressHead}>
        <Text style={[styles.progressLabel, { color: fold.ink2 }]} maxFontSizeMultiplier={1.2}>
          {progressLabel}
        </Text>
        <Text style={[styles.progressValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {total > 0 ? (
            <>
              {done} / {total} 项
              {pct != null ? ` · ${pct}%` : ''}
            </>
          ) : (
            '—'
          )}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: fold.paper2 }]}>
        <View
          style={[
            styles.trackFill,
            {
              width: `${pct != null ? Math.min(100, Math.max(0, pct)) : 0}%`,
            },
          ]}
        />
      </View>

      {weekTitles.length > 0 ? (
        <View style={styles.previewList}>
          {weekTitles.map((item, idx) => (
            <Text
              key={`${idx}:${item}`}
              style={[styles.previewItem, { color: fold.ink2 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.25}>
              · {item}
            </Text>
          ))}
        </View>
      ) : null}

      {showFoot ? <DailyFoot projectCount={road.monthProjectCount} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 0 },
  rootCard: { gap: 0, marginTop: 2 },
  roadName: {
    fontFamily: foldFonts.serif,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
    marginBottom: 4,
  },
  roadNameEmpty: {
    fontFamily: foldFonts.serif,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
  roadMeta: {
    fontSize: 9,
    marginBottom: 2,
  },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 13,
    marginBottom: 7,
  },
  progressLabel: { fontSize: 9 },
  progressValue: { fontSize: 9, fontWeight: '700' },
  track: {
    height: 7,
    borderRadius: 10,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 10,
    backgroundColor: '#648B70',
  },
  previewList: {
    marginTop: 10,
    gap: 4,
  },
  previewItem: {
    fontSize: 11,
    lineHeight: 16,
  },
  foot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footLeft: { fontSize: 9 },
  footRight: { fontSize: 9, fontWeight: '600' },
});
