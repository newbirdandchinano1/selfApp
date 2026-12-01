import { HomeSkeletonShell } from '@/components/ui/home-skeleton-shell';
import {
  TasksHabitSectionSkeleton,
  TasksHeatmapSkeleton,
  TasksProjectsSectionSkeleton,
  TasksStandaloneSectionSkeleton,
} from '@/components/skeletons/tasks';
import type { AppPalette } from '@/constants/design-tokens';
import { Spacing } from '@/constants/design-tokens';
import React from 'react';
import { Animated, View } from 'react-native';

export type TasksFullPageSkeletonProps = {
  show: boolean;
  pending: boolean;
  mounted: boolean;
  opacity: Animated.Value;
  backgroundColor: string;
  colors: AppPalette;
  cardBg: string;
  habitItemWidth: number;
};

/** 任务 Tab 整页骨架叠层（纯展示）。 */
export function TasksFullPageSkeleton({
  show,
  pending,
  mounted,
  opacity,
  backgroundColor,
  colors,
  cardBg,
  habitItemWidth,
}: TasksFullPageSkeletonProps) {
  if (!show) return null;
  return (
    <HomeSkeletonShell
      pending={pending}
      mounted={mounted}
      opacity={opacity}
      backgroundColor={backgroundColor}
      style={{ gap: Spacing['4xl'] }}>
      <TasksHeatmapSkeleton colors={colors} cardBg={cardBg} />
      <TasksStandaloneSectionSkeleton colors={colors} cardBg={cardBg} />
      <TasksHabitSectionSkeleton
        colors={colors}
        cardBg={cardBg}
        habitItemWidth={habitItemWidth}
      />
      <TasksProjectsSectionSkeleton colors={colors} cardBg={cardBg} />
      <View style={{ height: 46 }} />
    </HomeSkeletonShell>
  );
}
