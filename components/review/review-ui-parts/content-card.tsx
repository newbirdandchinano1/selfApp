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

export function DailyReviewContentCard({
  dateLabel,
  tagLabel,
  fields,
  template,
  hasContent,
  emptyHint,
  accentColor,
  isDark,
  surface,
  textColor,
  mutedColor,
  borderColor,
  onPress,
  readOnly = false,
}: {
  dateLabel: string;
  tagLabel?: string;
  fields: ReviewFieldValues;
  template: ReviewDimensionTemplate[];
  hasContent: boolean;
  emptyHint: string;
  accentColor: string;
  isDark: boolean;
  surface: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  onPress?: () => void;
  readOnly?: boolean;
}) {
  const filled = getFilledFieldsFromTemplate(fields, template);
  let lastDim = '';
  const interactive = !readOnly && onPress != null;
  const headerIcon = readOnly ? 'lock-outline' : hasContent ? 'open-in-full' : 'edit-note';
  const emptyIcon = readOnly ? 'lock-outline' : 'notes';

  const card = (
    <View
      style={[
        styles.reviewContentCard,
        {
          backgroundColor: surface,
          borderColor,
          shadowColor: isDark ? '#000' : accentColor,
          opacity: readOnly && !hasContent ? 0.88 : 1,
        },
      ]}>
      <View style={[styles.reviewContentAccent, { backgroundColor: accentColor }]} />
      <View style={styles.reviewContentInner}>
        <View style={styles.reviewContentHead}>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            {tagLabel ? (
              <Text style={[styles.reviewContentTag, { color: accentColor }]}>{tagLabel}</Text>
            ) : null}
            <Text style={[styles.reviewContentDate, { color: textColor }]}>{dateLabel}</Text>
          </View>
          <View style={[styles.reviewContentEdit, { backgroundColor: isDark ? `${accentColor}22` : `${accentColor}12` }]}>
            <MaterialIcons name={headerIcon} size={18} color={accentColor} />
          </View>
        </View>

        {hasContent ? (
          <View style={styles.reviewContentBody}>
            {filled.map(item => {
              const showDim = item.dimensionTitle !== lastDim;
              lastDim = item.dimensionTitle;
              return (
                <View key={item.columnId} style={styles.reviewFieldBlock}>
                  {showDim ? (
                    <Text style={[styles.reviewDimTitle, { color: mutedColor }]}>{item.dimensionTitle}</Text>
                  ) : null}
                  <Text style={[styles.reviewFieldLabel, { color: accentColor }]}>{item.columnTitle}</Text>
                  <Text style={[styles.reviewFieldValue, { color: textColor }]}>{item.value}</Text>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={[styles.reviewEmpty, { borderColor }]}>
            <MaterialIcons name={emptyIcon} size={28} color={mutedColor} />
            <Text style={[styles.reviewEmptyText, { color: mutedColor }]}>{emptyHint}</Text>
          </View>
        )}
      </View>
    </View>
  );

  if (!interactive) {
    return card;
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.94 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={`${dateLabel}复盘，${hasContent ? '查看详情' : emptyHint}`}>
      {card}
    </Pressable>
  );
}

