import { ScalePressable } from '@/components/ui/scale-pressable';
import { Radius, Spacing } from '@/constants/design-tokens';
import { useAppTheme } from '@/hooks/use-app-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type ProjectListTaskFilterChipProps = {
  active: boolean;
  onPress: () => void;
  primary: string;
  outline: string;
  onPrimary: string;
  isDark: boolean;
};

/** 项目列表：隐藏已完成任务筛选 chip（纯展示）。 */
export function ProjectListTaskFilterChip({
  active,
  onPress,
  primary,
  outline,
  onPrimary,
  isDark,
}: ProjectListTaskFilterChipProps) {
  const { colors } = useAppTheme();
  return (
    <ScalePressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      accessibilityLabel="隐藏已完成任务"
      style={({ pressed }) => [
        styles.projectFilterChip,
        {
          borderColor: active ? primary : outline,
          backgroundColor: active
            ? colors.primaryMuted
            : isDark
              ? colors.surfaceMuted
              : colors.surfaceSubtle,
        },
        pressed && { opacity: 0.88 },
      ]}>
      <View
        style={[
          styles.projectFilterChipMark,
          {
            borderColor: active ? primary : outline,
            backgroundColor: active ? primary : 'transparent',
          },
        ]}>
        {active ? <MaterialIcons name="check" size={11} color={onPrimary} /> : null}
      </View>
      <Text style={[styles.projectFilterChipText, { color: active ? primary : outline }]}>
        隐藏已完成任务
      </Text>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  projectFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.md,
  },
  projectFilterChipMark: {
    width: 16,
    height: 16,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectFilterChipText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
});
