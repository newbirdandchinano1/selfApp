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

export function ReviewQuickActions({
  items,
  isDark,
  surface,
  borderColor,
}: {
  items: {
    icon: ComponentProps<typeof MaterialIcons>['name'];
    label: string;
    color: string;
    onPress: () => void;
  }[];
  isDark: boolean;
  surface: string;
  borderColor: string;
}) {
  return (
    <View style={styles.quickActions}>
      {items.map(item => (
        <Pressable
          key={item.label}
          onPress={item.onPress}
          style={({ pressed }) => [
            styles.quickAction,
            {
              backgroundColor: surface,
              borderColor,
              opacity: pressed ? 0.88 : 1,
            },
          ]}>
          <View style={[styles.quickActionIcon, { backgroundColor: isDark ? `${item.color}28` : `${item.color}14` }]}>
            <MaterialIcons name={item.icon} size={20} color={item.color} />
          </View>
          <Text style={[styles.quickActionLabel, { color: item.color }]} numberOfLines={1}>
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

