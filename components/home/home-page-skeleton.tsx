/**
 * 首页整页骨架叠层（纯展示）。
 */
import { HomeSkeletonShell } from '@/components/ui/home-skeleton-shell';
import {
  HealthIntakeListSkeleton,
  HealthMetricsSkeleton,
  HealthQuickAddSkeleton,
  HealthTrendCardSkeleton,
} from '@/components/skeletons/health';
import type { AppPalette } from '@/constants/design-tokens';
import { Spacing } from '@/constants/design-tokens';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import React from 'react';
import { Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

export type HomePageSkeletonProps = {
  show: boolean;
  pending: boolean;
  mounted: boolean;
  opacity: Animated.Value;
  backgroundColor: string;
  colors: AppPalette;
  hh: HealthHomePalette;
  isDark: boolean;
  metricCardWidth: number;
  cardWidth: number;
  sectionPanelStyle: StyleProp<ViewStyle>;
  pageLoadError: boolean | string | null;
};

export function HomePageSkeleton({
  show,
  pending,
  mounted,
  opacity,
  backgroundColor,
  colors,
  hh,
  isDark,
  metricCardWidth,
  cardWidth,
  sectionPanelStyle,
  pageLoadError,
}: HomePageSkeletonProps) {
  if (!show) return null;

  return (
    <HomeSkeletonShell
      pending={pending}
      mounted={mounted}
      opacity={opacity}
      backgroundColor={backgroundColor}
      style={{ gap: Spacing.xl }}>
      <View style={sectionPanelStyle}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>今日概况</Text>
            <Text style={[styles.sectionSub, { color: hh.muted }]}>骨架占位</Text>
          </View>
          <Text style={[styles.editBtn, { color: hh.faint }]}>等待同步...</Text>
        </View>
        <HealthMetricsSkeleton cardWidth={metricCardWidth} colors={colors} />
      </View>
      <View style={sectionPanelStyle}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>快速添加</Text>
            <Text style={[styles.sectionSub, { color: hh.muted }]}>骨架占位</Text>
          </View>
        </View>
        <HealthQuickAddSkeleton cardWidth={cardWidth} colors={colors} />
      </View>
      <View style={sectionPanelStyle}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>摄入记录</Text>
            <Text style={[styles.sectionSub, { color: hh.muted }]}>
              {pageLoadError ? '本地缓存可读' : '骨架占位'}
            </Text>
          </View>
          <Text style={[styles.editBtn, { color: hh.faint }]}>最近 3 条</Text>
        </View>
        <HealthIntakeListSkeleton colors={colors} />
      </View>
      <View style={sectionPanelStyle}>
        <HealthTrendCardSkeleton colors={colors} isDark={isDark} />
      </View>
      <Text style={[styles.syncFooterHint, { color: hh.faint }]}>
        下拉只同步摄入与快捷卡；AI 目标每天至多请求一次，避免重复卡顿。
      </Text>
      <View style={{ height: 40 }} />
    </HomeSkeletonShell>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xl,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 15,
  },
  editBtn: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginTop: 2,
  },
  syncFooterHint: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: 12,
    marginTop: 4,
  },
});
