/** 财务 Tab 首屏骨架（7.C.1） */
import {
  FinanceAccountCarouselSkeleton,
  FinanceBudgetCardSkeleton,
  FinanceTxnListSkeleton,
} from '@/components/skeletons/finance';
import { HomeSkeletonShell } from '@/components/ui/home-skeleton-shell';
import { Shadows } from '@/constants/design-tokens';
import { styles } from '@/screens/finance/finance-screen.styles';
import React from 'react';
import { Animated, View } from 'react-native';

export type FinanceScreenBodySkeletonProps = {
  pending: boolean;
  mounted: boolean;
  opacity: Animated.Value | number;
  backgroundColor: string;
  surface: string;
  surfaceSubtle: string;
  outlineStrong: string;
  outlineVariant: string;
  atmosphereShellBg: string;
  atmosphereShellBorder: string;
  atmosphereActive: boolean;
};

export function FinanceScreenBodySkeleton(p: FinanceScreenBodySkeletonProps) {
  return (
    <HomeSkeletonShell
      pending={p.pending}
      mounted={p.mounted}
      opacity={p.opacity as any}
      backgroundColor={p.backgroundColor}>
      <View style={styles.sectionStack}>
        <FinanceBudgetCardSkeleton
          colors={{ surface: p.surface, outline: p.outlineStrong, cardBg: p.surface }}
        />
        <View
          style={[
            styles.sectionPanel,
            {
              backgroundColor: p.atmosphereShellBg,
              borderColor: p.atmosphereShellBorder,
            },
            p.atmosphereActive ? null : Shadows.card,
          ]}>
          <FinanceAccountCarouselSkeleton
            colors={{
              surface: p.surfaceSubtle,
              outline: p.outlineVariant,
              cardBg: p.surfaceSubtle,
            }}
          />
        </View>
        <View
          style={[
            styles.sectionPanel,
            {
              backgroundColor: p.atmosphereShellBg,
              borderColor: p.atmosphereShellBorder,
            },
            p.atmosphereActive ? null : Shadows.card,
          ]}>
          <FinanceTxnListSkeleton
            colors={{
              surface: p.surfaceSubtle,
              outline: p.outlineVariant,
              cardBg: p.surfaceSubtle,
            }}
          />
        </View>
      </View>
    </HomeSkeletonShell>
  );
}
