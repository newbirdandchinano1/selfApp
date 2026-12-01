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

export function SectionTitle({ n, title, color }: { n: string; title: string; color: string }) {
  return (
    <Text style={[styles.sectionTitle, { color }]}>
      {n}、{title}
    </Text>
  );
}

export function Field({
  value,
  onChangeText,
  editable = true,
  placeholder,
  inputSurface,
  inputBorder,
  textColor,
  hintColor,
  minHeight = 120,
}: {
  value: string;
  onChangeText: (t: string) => void;
  editable?: boolean;
  placeholder: string;
  inputSurface: string;
  inputBorder: string;
  textColor: string;
  hintColor: string;
  minHeight?: number;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      editable={editable}
      placeholder={placeholder}
      placeholderTextColor={hintColor}
      multiline
      textAlignVertical="top"
      style={[
        styles.input,
        {
          minHeight,
          backgroundColor: inputSurface,
          borderColor: inputBorder,
          color: textColor,
          opacity: editable ? 1 : 0.72,
        },
      ]}
    />
  );
}

export function CheckRow({
  checked,
  onToggle,
  label,
  textColor,
  outline,
  primary,
  disabled,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  textColor: string;
  outline: string;
  primary: string;
  disabled?: boolean;
}) {
  return (
    <Pressable onPress={onToggle} disabled={disabled} style={[styles.checkRow, disabled ? { opacity: 0.45 } : null]}>
      <MaterialIcons name={checked ? 'check-box' : 'check-box-outline-blank'} size={24} color={checked ? primary : outline} />
      <Text style={[styles.checkLabel, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export function LinkChip({ label, onPress, color }: { label: string; onPress: () => void; color: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
      <Text style={{ color, fontWeight: '800', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function MetricTile({
  label,
  value,
  unit,
  icon,
  iconColor,
  iconBg,
  tileBg,
  borderColor,
  textColor,
  mutedColor,
}: {
  label: string;
  value: string;
  unit: string;
  icon: 'task-alt' | 'post-add' | 'local-fire-department' | 'savings' | 'trending-up' | 'trending-down';
  iconColor: string;
  iconBg: string;
  tileBg: string;
  borderColor: string;
  textColor: string;
  mutedColor: string;
}) {
  return (
    <View style={[styles.metricTile, { backgroundColor: tileBg, borderColor }]}>
      <View style={[styles.metricTileIcon, { backgroundColor: iconBg }]}>
        <MaterialIcons name={icon} size={20} color={iconColor} />
      </View>
      <Text style={[styles.metricTileLabel, { color: mutedColor }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.metricTileValue, { color: textColor }]} numberOfLines={1}>
        {value}
        {unit ? <Text style={[styles.metricTileUnit, { color: mutedColor }]}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

