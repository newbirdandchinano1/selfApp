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

export function ReviewWeekStrip({
  entries,
  todayYmd,
  yesterdayYmd,
  filledCount,
  editableCount,
  isDark,
  isSkipped,
  colors,
  onDayPress,
  onListPress,
}: {
  entries: { ymd: string; label: string; fields: ReviewFieldValues }[];
  todayYmd: string;
  yesterdayYmd: string;
  filledCount: number;
  editableCount: number;
  isDark: boolean;
  isSkipped: (ymd: string) => boolean;
  colors: {
    primary: string;
    success: string;
    text: string;
    textMuted: string;
    outline: string;
    surface: string;
  };
  onDayPress: (ymd: string) => void;
  onListPress: () => void;
}) {
  const { colors: themeColors } = useAppTheme();
  return (
    <View style={styles.weekStripWrap}>
      <View style={styles.weekStripHead}>
        <Text style={[styles.weekStripTitle, { color: colors.text }]}>本周期</Text>
        <Pressable onPress={onListPress} hitSlop={8} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[styles.weekStripStat, { color: colors.primary }]}>
            {filledCount}/{editableCount || 7} 天 · 全部
          </Text>
        </Pressable>
      </View>
      <View style={styles.weekStripRow}>
        {entries.map(entry => {
          const skipped = isSkipped(entry.ymd);
          const filled = !skipped && Object.values(entry.fields).some(v => (v ?? '').trim().length > 0);
          const isToday = entry.ymd === todayYmd;
          const isYesterday = entry.ymd === yesterdayYmd;
          const shortDow = (entry.label.split(' ')[1] ?? '').replace('星期', '周');
          const dayNum = String(Number(entry.ymd.slice(8, 10)));
          const active = isToday || isYesterday;

          return (
            <Pressable
              key={entry.ymd}
              onPress={() => onDayPress(entry.ymd)}
              style={({ pressed }) => [
                styles.weekDay,
                {
                  borderColor: isToday ? colors.success : isYesterday ? colors.primary : colors.outline,
                  backgroundColor: isToday
                    ? themeColors.primaryMuted
                    : isYesterday
                      ? themeColors.primaryMuted
                      : isDark
                        ? themeColors.input
                        : colors.surface,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}>
              <Text style={[styles.weekDayDow, { color: active ? colors.text : colors.textMuted }]}>{shortDow}</Text>
              <Text style={[styles.weekDayNum, { color: colors.text }]}>{dayNum}</Text>
              {skipped ? (
                <MaterialIcons name="event-available" size={12} color={colors.primary} />
              ) : (
                <View
                  style={[
                    styles.weekDayDot,
                    {
                      backgroundColor: filled ? colors.success : themeColors.outlineStrong,
                    },
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

