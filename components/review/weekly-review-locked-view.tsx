import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { FoldCard, foldDimensionGlyph, useFoldTheme } from '@/components/review/fold-ui';
import { ReviewFinancePeriodHomeCard } from '@/components/review/review-finance-period-home-card';
import { ReviewHealthPeriodHomeCard } from '@/components/review/review-health-period-home-card';
import { ReviewLifeRoadPeriodHomeCard } from '@/components/review/review-life-road-period-home-card';
import { ReviewMyReviewOverview } from '@/components/review/review-my-review-overview';
import { ReviewTasksPeriodHomeCard } from '@/components/review/review-tasks-period-home-card';
import { emptyReviewDayHealth } from '@/hooks/bridges/review-day-facts';
import { resolveReviewBuiltinModuleKey } from '@/hooks/review/review-dimension-card-preview';
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import {
  isWeeklyAutoSummaryDimension,
  isWeeklyDraftDimension,
} from '@/hooks/review/weekly-draft';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

function ymdParts(ymd: string): { month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  return { month: Number(m[2]), day: Number(m[3]) };
}

function daysBetween(fromYmd: string, toYmd: string): number {
  const from = ymdParts(fromYmd);
  const to = ymdParts(toYmd);
  if (!from || !to) return 0;
  const fromDate = new Date(Number(fromYmd.slice(0, 4)), from.month - 1, from.day);
  const toDate = new Date(Number(toYmd.slice(0, 4)), to.month - 1, to.day);
  return Math.round((toDate.getTime() - fromDate.getTime()) / 86400000);
}

export type WeeklyReviewLockedViewProps = {
  weekNo: number;
  weekRangeLabel: string;
  configuredDow: number | null;
  configuredDowLabel?: string;
  reviewCycleEndYmd: string;
  todayYmd: string;
  dimensions: ReviewDimensionTemplate[];
  fields: ReviewFieldValues;
  /** 周期合并事实；健康卡吃 dailySeries 折线 */
  facts?: ReviewDayFacts | null;
  onOpenDimension: (dimensionId: string) => void;
  onOpenDay: (ymd: string) => void;
  onOpenSettings: () => void;
};

/**
 * 非复盘日：素材暂存台（不是全锁死）。
 * 自动摘要健康/任务/财务；我的道路/我的复盘可随时丢草稿，周日定稿。
 */
export function WeeklyReviewLockedView({
  weekNo,
  weekRangeLabel,
  configuredDow,
  configuredDowLabel,
  reviewCycleEndYmd,
  todayYmd,
  dimensions,
  fields,
  facts = null,
  onOpenDimension,
  onOpenDay,
  onOpenSettings,
}: WeeklyReviewLockedViewProps) {
  const { fold, palette } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();

  const dowLabel = configuredDowLabel ?? '周日';
  const daysLeft = useMemo(() => {
    if (!reviewCycleEndYmd) return null;
    return daysBetween(todayYmd, reviewCycleEndYmd);
  }, [reviewCycleEndYmd, todayYmd]);

  const writableDate = useMemo(() => {
    const parts = ymdParts(reviewCycleEndYmd);
    return parts ? `${parts.month}/${parts.day}` : '';
  }, [reviewCycleEndYmd]);

  const bannerTitle = configuredDow === null ? '请先设置每周复盘日' : `素材暂存区 · ${dowLabel}定稿`;

  const bannerBody =
    configuredDow === null
      ? '设定固定复盘日；平时可往「我的道路 / 我的复盘」丢灵感，复盘日再正式生成周报。'
      : daysLeft != null && daysLeft > 0
        ? `${weekRangeLabel} · 还有 ${daysLeft} 天解锁 AI 周报与定稿`
        : `${weekRangeLabel} · 复盘日已到，可正式定稿`;

  const dimensionRows = useMemo(
    () =>
      dimensions.map(dim => {
        const moduleKey = resolveReviewBuiltinModuleKey('weekly', dim.id, dim.title);
        const preview = dim.columns
          .map(col => reviewContentToPlainDisplay(fields[col.id] ?? '').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join(' · ');
        const draftable = isWeeklyDraftDimension(dim.id);
        const autoSummary = isWeeklyAutoSummaryDimension(dim.id);
        const filled = !!preview;
        return {
          id: dim.id,
          title: dim.title,
          moduleKey,
          glyph: foldDimensionGlyph(dim.id),
          preview: preview || (dim.columns[0]?.placeholder ?? '还没有填写'),
          draftable,
          autoSummary,
          filled,
          badge: draftable ? (filled ? '草稿' : '可写草稿') : autoSummary ? '自动摘要' : '周日定稿',
        };
      }),
    [dimensions, fields],
  );

  return (
    <View style={styles.root}>
      <FoldRiseIn animate={motionOn} index={0} duration={420} fromY={12}>
        <FoldCard style={styles.bannerCard}>
          <View style={[styles.bannerIcon, { backgroundColor: '#FFFFFF88' }]}>
            <MaterialIcons name="edit-note" size={18} color={palette.amberInk} />
          </View>
          <View style={styles.bannerCopy}>
            <Text style={[styles.bannerTitle, { color: palette.amberInk }]} maxFontSizeMultiplier={1.3}>
              {bannerTitle}
            </Text>
            <Text style={[styles.bannerBody, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
              {bannerBody}
            </Text>
          </View>
          {configuredDow === null ? (
            <Pressable
              onPress={onOpenSettings}
              accessibilityRole="button"
              accessibilityLabel="去设置复盘日"
              style={({ pressed }) => [styles.bannerChip, { opacity: pressed ? 0.7 : 1 }]}>
              <Text style={[styles.bannerChipText, { color: palette.amberInk }]} maxFontSizeMultiplier={1.2}>
                去设置 ›
              </Text>
            </Pressable>
          ) : (
            <View style={[styles.bannerChip, { backgroundColor: fold.amber2 }]}>
              <Text style={[styles.bannerChipText, { color: palette.amberInk }]} maxFontSizeMultiplier={1.2}>
                {writableDate} 定稿
              </Text>
            </View>
          )}
        </FoldCard>
      </FoldRiseIn>

      <FoldRiseIn animate={motionOn} index={1} staggerMs={70} duration={400}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
            本周素材
          </Text>
          <Text style={[styles.sectionAction, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            草稿 · {dowLabel}解锁定稿
          </Text>
        </View>
      </FoldRiseIn>

      <View style={styles.dimGrid}>
        {dimensionRows.map((dim, index) => {
          const accent = dim.draftable ? fold.amber : fold.muted;
          const showHealth = dim.moduleKey === 'health';
          const showTasks = dim.moduleKey === 'tasks';
          const showFinance = dim.moduleKey === 'finance';
          const showLifeRoad = dim.moduleKey === 'life_road';
          const showMyReview = dim.moduleKey === 'my_review';
          const showFact = showHealth || showTasks || showFinance || showLifeRoad || showMyReview;
          const health = facts?.health ?? emptyReviewDayHealth();
          const subtitle = showHealth
            ? 'BODY & NUTRITION'
            : showTasks
              ? 'FOCUS & EXECUTION'
              : showLifeRoad
                ? 'DIRECTION & PROGRESS'
                : showMyReview
                  ? 'PERSONAL REFLECTION · 总结与反思'
                  : null;
          const openDim = () => onOpenDimension(dim.id);
          const a11yLabel = `${dim.title}，${dim.badge}，点击${dim.draftable ? '写草稿' : '查看'}`;
          const dimHead = (
            <View style={styles.dimHead}>
              <View style={styles.dimNameRow}>
                <Text style={[styles.dimGlyph, { color: accent }]} maxFontSizeMultiplier={1.2}>
                  {dim.glyph}
                </Text>
                <View style={showFact ? styles.dimTitleBlock : undefined}>
                  <Text
                    style={[
                      styles.dimTitle,
                      showFact ? styles.dimTitleHealth : null,
                      { color: fold.ink },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}>
                    {dim.title}
                  </Text>
                  {subtitle ? (
                    <Text
                      style={[styles.dimSubtitle, { color: fold.muted }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}>
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
              </View>
              {dim.draftable ? (
                <MaterialIcons name="edit" size={13} color={fold.amber} />
              ) : (
                <MaterialIcons name="lock-outline" size={12} color={fold.faint} />
              )}
            </View>
          );
          const dimBody = showHealth ? (
            <ReviewHealthPeriodHomeCard health={health} scope="weekly" onOpenDetail={openDim} />
          ) : showTasks ? (
            <ReviewTasksPeriodHomeCard facts={facts} scope="weekly" />
          ) : showFinance ? (
            <ReviewFinancePeriodHomeCard facts={facts} scope="weekly" />
          ) : showLifeRoad ? (
            <ReviewLifeRoadPeriodHomeCard facts={facts ?? null} scope="weekly" />
          ) : showMyReview ? (
            <ReviewMyReviewOverview
              preview={
                dim.filled
                  ? dim.preview
                  : '本周值得保留的是什么？需要调整的是计划是否过满、执行是否被打断。'
              }
              hasContent={dim.filled}
              scope="weekly"
              showFoot
            />
          ) : (
            <>
              <Text
                style={[
                  styles.dimBadge,
                  { color: dim.draftable ? palette.amberInk : fold.faint },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}>
                {dim.badge}
              </Text>
              <Text
                style={[styles.dimPreview, { color: fold.muted }]}
                numberOfLines={2}
                maxFontSizeMultiplier={1.3}>
                {dim.preview}
              </Text>
            </>
          );

          return (
            <FoldRiseIn
              key={dim.id}
              animate={motionOn}
              index={index}
              delayMs={200}
              staggerMs={55}
              duration={420}>
              {/* 带周/月图表的卡：仅标题区进详情，避免盖住图表点选单日 */}
              {showHealth || showTasks || showFinance || showLifeRoad ? (
                <FoldCard
                  style={[styles.dimCard, styles.dimCardHealth]}
                  padded={false}>
                  <Pressable
                    onPress={openDim}
                    accessibilityRole="button"
                    accessibilityLabel={a11yLabel}
                    style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
                    {dimHead}
                  </Pressable>
                  {dimBody}
                </FoldCard>
              ) : (
                <Pressable
                  onPress={openDim}
                  accessibilityRole="button"
                  accessibilityLabel={a11yLabel}
                  style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
                  <FoldCard
                    style={[styles.dimCard, showFact ? styles.dimCardHealth : null]}
                    padded={false}>
                    {dimHead}
                    {dimBody}
                  </FoldCard>
                </Pressable>
              )}
            </FoldRiseIn>
          );
        })}
        {dimensionRows.length === 0 ? (
          <FoldCard tone="muted" style={styles.dimEmpty}>
            <Text style={[styles.dimPreview, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
              尚未配置周复盘维度，可先到「复盘模板设置」添加。
            </Text>
          </FoldCard>
        ) : null}
      </View>

      <FoldRiseIn animate={motionOn} index={3} delayMs={260} staggerMs={0} duration={400}>
        <View style={[styles.lockBar, { borderColor: fold.line2, backgroundColor: fold.paper2 }]}>
          <MaterialIcons name="auto-awesome" size={14} color={fold.muted} />
          <Text style={[styles.lockBarText, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
            AI 周报与正式定稿：请在{dowLabel}解锁
          </Text>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={motionOn} index={4} delayMs={300} staggerMs={0} duration={400}>
        <FoldCard style={styles.todayCard}>
          <View style={[styles.todayIcon, { backgroundColor: fold.sage2 }]}>
            <MaterialIcons name="wb-sunny" size={17} color={fold.pine} />
          </View>
          <View style={styles.todayCopy}>
            <Text style={[styles.todayTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
              今天仍可写日复盘
            </Text>
            <Text style={[styles.todayBody, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
              日刊照常积累；灵感也可丢进上方草稿维度。
            </Text>
          </View>
          <Pressable
            onPress={() => onOpenDay(todayYmd)}
            accessibilityRole="button"
            accessibilityLabel="去写今天的日复盘"
            style={({ pressed }) => [
              styles.todayBtn,
              { borderColor: fold.line2, opacity: pressed ? 0.7 : 1 },
            ]}>
            <Text style={[styles.todayBtnText, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
              去写 ›
            </Text>
          </Pressable>
        </FoldCard>
      </FoldRiseIn>

      <FoldRiseIn animate={motionOn} index={5} delayMs={340} staggerMs={0} duration={360}>
        <Text style={[styles.footNote, { color: fold.faint }]} maxFontSizeMultiplier={1.25}>
          第 {weekNo} 周 · {weekRangeLabel} · 素材先攒，{dowLabel}定稿
        </Text>
      </FoldRiseIn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    backgroundColor: '#F7EEDC',
    borderColor: '#E9D3AE',
  },
  bannerIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  bannerCopy: { flex: 1, minWidth: 0, gap: 2 },
  bannerTitle: { fontSize: 13, fontWeight: '800' },
  bannerBody: { fontSize: 10.5, lineHeight: 15 },
  bannerChip: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  bannerChipText: { fontSize: 10, fontWeight: '800' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, flexShrink: 0 },
  sectionAction: { fontSize: 9.5, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  dimGrid: { gap: 8 },
  dimCard: { minHeight: 72, gap: 3, paddingHorizontal: 11, paddingVertical: 10, borderRadius: 13 },
  dimCardHealth: {
    minHeight: 0,
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 0,
  },
  dimHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  dimNameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, minWidth: 0 },
  dimGlyph: { fontSize: 12 },
  dimTitleBlock: { flexShrink: 1, minWidth: 0 },
  dimTitle: { fontSize: 11, fontWeight: '800', flexShrink: 1 },
  dimTitleHealth: { fontSize: 13, fontWeight: '700' },
  dimSubtitle: { fontSize: 8, letterSpacing: 0.7, marginTop: 1 },
  dimBadge: { fontSize: 9, fontWeight: '700' },
  dimPreview: { fontSize: 10, lineHeight: 14, height: 28 },
  dimEmpty: { width: '100%' },
  lockBar: {
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  lockBarText: { fontSize: 11.5, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  todayCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  todayIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  todayCopy: { flex: 1, minWidth: 0, gap: 2 },
  todayTitle: { fontSize: 13, fontWeight: '800' },
  todayBody: { fontSize: 10.5, lineHeight: 15 },
  todayBtn: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 6 },
  todayBtnText: { fontSize: 11, fontWeight: '700' },
  footNote: { fontSize: 9.5, textAlign: 'center' },
});
