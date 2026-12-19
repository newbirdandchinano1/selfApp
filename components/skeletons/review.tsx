import { Skeleton } from '@/components/ui/skeleton';
import { SkeletonChipRow, SkeletonPage } from '@/components/skeletons/primitives';
import { Spacing } from '@/constants/design-tokens';
import { useWeatherAwareFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** 折页卡壳：对齐 FoldCard（r20 / fold.card / fold.line），不用通用 surface 阴影卡 */
function FoldSkeletonCard({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const { fold } = useWeatherAwareFoldTheme();
  return (
    <View
      style={[
        styles.foldCard,
        padded ? styles.foldCardPadded : null,
        { backgroundColor: fold.card, borderColor: fold.line },
        style,
      ]}>
      {children}
    </View>
  );
}

/** 复盘 Hub：日/周/月分段 + 网格内容（未挂载处保留，结构跟 FoldSegment） */
export function ReviewHubSkeleton() {
  return (
    <View style={styles.hubPage}>
      <View style={[styles.segmentTrack, styles.hubSegmentPad]}>
        <Skeleton width="31%" height={32} borderRadius={11} />
        <Skeleton width="31%" height={32} borderRadius={11} />
        <Skeleton width="31%" height={32} borderRadius={11} />
      </View>
      {/* ReviewGridSkeleton 自带 md 水平内边距，Hub 壳不再套一层 */}
      <ReviewGridSkeleton />
    </View>
  );
}

/**
 * 日/周/月网格首屏骨架 — 对齐当前 Fold 概览：
 * 进度/故事卡 → 维度区标题 → 单列维度卡 → AI 条
 * （不再用旧版天气心情工具条 + 双列小卡）
 */
export function ReviewGridSkeleton() {
  return (
    <View style={styles.gridPage}>
      {/* FoldProgressCard / 周故事卡：三列统计 */}
      <FoldSkeletonCard style={styles.progressCard}>
        {[0, 1, 2].map(i => (
          <React.Fragment key={i}>
            {i > 0 ? <View style={styles.statDivider} /> : null}
            <View style={styles.statCol}>
              <Skeleton width={48} height={10} borderRadius={4} />
              <Skeleton width={36} height={22} borderRadius={6} style={styles.statValue} />
              <Skeleton width={56} height={10} borderRadius={4} />
            </View>
          </React.Fragment>
        ))}
      </FoldSkeletonCard>

      {/* FoldSectionHeader */}
      <View style={styles.sectionHead}>
        <Skeleton width={64} height={10} borderRadius={4} />
        <Skeleton width={120} height={10} borderRadius={4} />
      </View>

      {/* FoldDimensionGrid：单列全宽事实卡 */}
      <View style={styles.dimStack}>
        {Array.from({ length: 4 }).map((_, index) => (
          <FoldSkeletonCard key={index} style={styles.dimCard}>
            <View style={styles.dimHead}>
              <View style={styles.dimNameRow}>
                <Skeleton width={33} height={33} borderRadius={11} />
                <View style={styles.dimTitleBlock}>
                  <Skeleton width={72} height={13} borderRadius={5} />
                  <Skeleton width={108} height={8} borderRadius={4} style={styles.dimSub} />
                </View>
              </View>
              <Skeleton width={40} height={18} borderRadius={6} />
            </View>
            <Skeleton width="100%" height={11} borderRadius={5} />
            <Skeleton width="78%" height={11} borderRadius={5} />
            {index < 2 ? (
              <View style={styles.dimFactRow}>
                <Skeleton width="30%" height={28} borderRadius={8} />
                <Skeleton width="30%" height={28} borderRadius={8} />
                <Skeleton width="30%" height={28} borderRadius={8} />
              </View>
            ) : null}
          </FoldSkeletonCard>
        ))}
      </View>

      {/* FoldAiMini */}
      <FoldSkeletonCard style={styles.aiCard}>
        <View style={styles.aiHead}>
          <Skeleton width={34} height={34} borderRadius={17} />
          <View style={styles.aiCopy}>
            <Skeleton width={96} height={15} borderRadius={6} />
            <Skeleton width="92%" height={12} borderRadius={5} style={styles.aiSummary} />
            <Skeleton width="64%" height={12} borderRadius={5} />
          </View>
        </View>
        <Skeleton width="100%" height={44} borderRadius={12} />
      </FoldSkeletonCard>
    </View>
  );
}

export function ReviewDimensionSkeleton() {
  const { fold } = useWeatherAwareFoldTheme();
  return (
    <View style={[styles.dimDetailPage, { backgroundColor: 'transparent' }]}>
      {Array.from({ length: 2 }).map((_, index) => (
        <FoldSkeletonCard key={index}>
          <Skeleton width={88} height={12} borderRadius={5} />
          <View style={[styles.fieldBody, { backgroundColor: fold.paper2, borderColor: fold.line }]}>
            <Skeleton width="100%" height={12} borderRadius={5} />
            <Skeleton width="88%" height={12} borderRadius={5} style={styles.fieldLine} />
            <Skeleton width="72%" height={12} borderRadius={5} style={styles.fieldLine} />
            <Skeleton width="54%" height={12} borderRadius={5} style={styles.fieldLine} />
          </View>
        </FoldSkeletonCard>
      ))}
    </View>
  );
}

export function ReviewListSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonChipRow count={7} chipWidth={44} chipHeight={44} pill />
      {Array.from({ length: 4 }).map((_, index) => (
        <FoldSkeletonCard key={index}>
          <View style={styles.listRow}>
            <Skeleton width={10} height={10} borderRadius={5} />
            <View style={styles.listMain}>
              <Skeleton width="42%" height={14} borderRadius={6} />
              <Skeleton width="68%" height={12} borderRadius={5} style={styles.listMeta} />
            </View>
            <Skeleton width={18} height={18} borderRadius={9} />
          </View>
        </FoldSkeletonCard>
      ))}
    </SkeletonPage>
  );
}

export function ReviewCalendarSkeleton() {
  return (
    <SkeletonPage>
      <View style={styles.monthNav}>
        <Skeleton width={36} height={36} borderRadius={18} />
        <Skeleton width={120} height={22} borderRadius={8} />
        <Skeleton width={36} height={36} borderRadius={18} />
      </View>
      <View style={styles.calendarGrid}>
        {Array.from({ length: 35 }).map((_, index) => (
          <Skeleton key={index} width="12.5%" height={40} borderRadius={8} style={styles.calCell} />
        ))}
      </View>
      <FoldSkeletonCard>
        <Skeleton width="48%" height={16} borderRadius={6} />
        <Skeleton width="100%" height={12} borderRadius={5} style={styles.listMeta} />
        <Skeleton width="86%" height={12} borderRadius={5} />
      </FoldSkeletonCard>
    </SkeletonPage>
  );
}

const styles = StyleSheet.create({
  hubPage: {
    width: '100%',
    gap: Spacing.md,
    paddingTop: Spacing.sm,
  },
  hubSegmentPad: {
    paddingHorizontal: Spacing.md,
  },
  segmentTrack: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 3,
    borderRadius: 14,
    padding: 3,
  },
  gridPage: {
    width: '100%',
    paddingHorizontal: Spacing.md,
    paddingTop: 2,
    gap: 8,
  },
  foldCard: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  foldCardPadded: {
    padding: 16,
  },
  progressCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 12,
    gap: 0,
  },
  statCol: {
    flex: 1,
    gap: 6,
    paddingHorizontal: 2,
  },
  statValue: {
    marginTop: 2,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    marginVertical: 4,
    backgroundColor: 'rgba(148,163,184,0.35)',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 2,
    paddingHorizontal: 2,
  },
  dimStack: {
    gap: 8,
    marginTop: 4,
  },
  dimCard: {
    gap: 10,
    paddingHorizontal: 15,
    paddingTop: 15,
    paddingBottom: 13,
  },
  dimHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  dimNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 1,
  },
  dimTitleBlock: {
    gap: 4,
  },
  dimSub: {
    marginTop: 2,
  },
  dimFactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  aiCard: {
    marginTop: 8,
    marginBottom: 4,
    gap: 12,
    paddingVertical: 14,
  },
  aiHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  aiCopy: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  aiSummary: {
    marginTop: 2,
  },
  dimDetailPage: {
    width: '100%',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    gap: Spacing.xl,
  },
  fieldBody: {
    marginTop: Spacing.sm,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 0,
    minHeight: 120,
  },
  fieldLine: {
    marginTop: Spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  listMain: {
    flex: 1,
    gap: Spacing.sm,
  },
  listMeta: {
    marginTop: Spacing.xs,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  calCell: {
    marginBottom: Spacing.xs,
  },
});
