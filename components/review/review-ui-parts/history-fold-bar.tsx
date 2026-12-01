import type { WeeklyReviewMetrics } from '@/lib/repositories/insights/weekly-review';
import {
  getFilledFieldsFromTemplate,
  type ReviewFieldValues,
} from '@/hooks/bridges/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { useAppTheme } from '@/hooks/use-app-theme';
import { Radius, Shadows } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatMetricInt, formatMetricMoney } from '@/components/review/review-utils';

import { styles } from './styles';

export function ReviewHistoryFoldBar({
  dayCount,
  filledCount,
  expanded,
  mutedColor,
  textColor,
  primaryColor,
  borderColor,
  surface,
  onPress,
}: {
  dayCount: number;
  filledCount: number;
  expanded: boolean;
  mutedColor: string;
  textColor: string;
  primaryColor: string;
  borderColor: string;
  surface: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={expanded ? '收起更早的复盘' : `展开更早的复盘，共 ${dayCount} 天`}>
      <View style={[styles.historyFoldBar, { backgroundColor: surface, borderColor }]}>
        <View style={[styles.historyFoldIcon, { backgroundColor: `${primaryColor}14` }]}>
          <MaterialIcons name="history" size={18} color={primaryColor} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={[styles.historyFoldTitle, { color: textColor }]}>
            {expanded ? '更早的复盘' : `更早的复盘 · ${dayCount} 天`}
          </Text>
          <Text style={[styles.historyFoldSub, { color: mutedColor }]}>
            {expanded ? '点击收起' : `已填 ${filledCount} 天 · 点击或使用右上角按钮展开`}
          </Text>
        </View>
        <MaterialIcons name={expanded ? 'expand-less' : 'expand-more'} size={24} color={mutedColor} />
      </View>
    </Pressable>
  );
}

