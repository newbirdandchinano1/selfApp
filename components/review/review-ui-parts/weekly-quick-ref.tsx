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

export function WeeklyReviewQuickRefBar({
  filledCount,
  editableCount,
  hasDigest,
  dailyOpen,
  metricsOpen,
  isDark,
  outline,
  outlineVariant,
  primary,
  secondary,
  onToggleDaily,
  onToggleMetrics,
  onCopyDigest,
  onInsertDigest,
  onTemplateSettings,
}: {
  filledCount: number;
  editableCount: number;
  hasDigest: boolean;
  dailyOpen: boolean;
  metricsOpen: boolean;
  isDark: boolean;
  outline: string;
  outlineVariant: string;
  primary: string;
  secondary: string;
  onToggleDaily: () => void;
  onToggleMetrics: () => void;
  onCopyDigest: () => void;
  onInsertDigest: () => void;
  onTemplateSettings: () => void;
}) {
  const { colors } = useAppTheme();
  const chip = (active: boolean, color: string) => ({
    borderColor: active ? color : outlineVariant,
    backgroundColor: active ? (isDark ? `${color}22` : `${color}10`) : isDark ? colors.input : colors.surface,
  });

  return (
    <View style={[styles.quickRefBar, { borderColor: outlineVariant }]}>
      <Pressable
        onPress={onToggleDaily}
        style={({ pressed }) => [
          styles.quickRefChip,
          chip(dailyOpen, secondary),
          { opacity: pressed ? 0.88 : 1 },
        ]}>
        <MaterialIcons name="menu-book" size={15} color={secondary} />
        <Text style={[styles.quickRefChipText, { color: secondary }]}>
          日复盘 {filledCount}/{editableCount || 7}
        </Text>
      </Pressable>
      <Pressable
        onPress={onToggleMetrics}
        style={({ pressed }) => [
          styles.quickRefChip,
          chip(metricsOpen, primary),
          { opacity: pressed ? 0.88 : 1 },
        ]}>
        <MaterialIcons name="insights" size={15} color={primary} />
        <Text style={[styles.quickRefChipText, { color: primary }]}>数据</Text>
      </Pressable>
      {hasDigest ? (
        <>
          <Pressable
            onPress={onCopyDigest}
            style={({ pressed }) => [
              styles.quickRefChip,
              chip(false, primary),
              { opacity: pressed ? 0.88 : 1 },
            ]}>
            <MaterialIcons name="content-copy" size={15} color={outline} />
            <Text style={[styles.quickRefChipText, { color: outline }]}>复制</Text>
          </Pressable>
          <Pressable
            onPress={onInsertDigest}
            style={({ pressed }) => [
              styles.quickRefChip,
              chip(false, secondary),
              { opacity: pressed ? 0.88 : 1 },
            ]}>
            <MaterialIcons name="playlist-add" size={15} color={outline} />
            <Text style={[styles.quickRefChipText, { color: outline }]}>插入</Text>
          </Pressable>
        </>
      ) : null}
      <Pressable
        onPress={onTemplateSettings}
        hitSlop={6}
        style={({ pressed }) => [
          styles.quickRefIconBtn,
          { borderColor: outlineVariant, opacity: pressed ? 0.88 : 1 },
        ]}
        accessibilityLabel="管理周复盘模板">
        <MaterialIcons name="tune" size={18} color={outline} />
      </Pressable>
    </View>
  );
}

