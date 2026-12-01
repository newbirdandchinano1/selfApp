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

export function ReviewNavRow({
  icon,
  title,
  subtitle,
  onPress,
  iconColor,
  iconBg,
  textColor,
  mutedColor,
  borderColor,
  surface,
}: {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  subtitle?: string;
  onPress: () => void;
  iconColor: string;
  iconBg: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  surface: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.navRow,
        { backgroundColor: surface, borderColor, opacity: pressed ? 0.9 : 1 },
      ]}>
      <View style={[styles.navRowIcon, { backgroundColor: iconBg }]}>
        <MaterialIcons name={icon} size={22} color={iconColor} />
      </View>
      <View style={styles.navRowText}>
        <Text style={[styles.navRowTitle, { color: textColor }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.navRowSubtitle, { color: mutedColor }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <MaterialIcons name="chevron-right" size={22} color={mutedColor} />
    </Pressable>
  );
}

