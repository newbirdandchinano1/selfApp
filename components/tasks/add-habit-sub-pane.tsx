import { HabitSubItem } from '@/hooks/bridges/repositories/habits/habit-sub';
import { habitSubItemsLabel } from '@/hooks/bridges/repositories/habits/habit-sub';
import { AppCard } from '@/components/ui';
import { MaterialIcons } from '@expo/vector-icons';
import { Alert } from 'react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Typography, Spacing, Radius } from '@/constants/design-tokens';

export function AddHabitSubHabitsPane({
  subHabitsEnabled,
  onToggleSubHabitsEnabled,
  subHabits,
  onOpenSubHabitEditor,
  onMoveSubHabit,
  onDeleteSubHabit,
  onAddSubHabit,
  subLabel,
  colors,
}: {
  subHabitsEnabled: boolean;
  onToggleSubHabitsEnabled: () => void;
  subHabits: HabitSubItem[];
  onOpenSubHabitEditor: (editingId: string | null, name: string) => void;
  onMoveSubHabit: (fromIndex: number, toIndex: number) => void;
  onDeleteSubHabit: (item: HabitSubItem) => void;
  onAddSubHabit: () => void;
  subLabel: ReturnType<typeof habitSubItemsLabel>;
  colors: {
    text: string;
    textMuted: string;
    textSecondary: string;
    primary: string;
    primaryMuted: string;
    surfaceSubtle: string;
    successSwitch: string;
    capsule: string;
    outline: string;
    danger?: string;
  };
}) {
  return (
    <AppCard variant="default" padded={false} style={styles.sectionCardInner}>
      <View style={styles.quantifyTop}>
        <View style={{ flex: 1, paddingRight: Spacing.md }}>
          <Text style={[Typography.bodyStrong, styles.quantifyTitle, { color: colors.text }]}>
            {subLabel.enableTitle}
          </Text>
          <Text style={[Typography.caption, styles.quantifyHint, { color: colors.textSecondary }]}>
            {subLabel.enableHint}
          </Text>
        </View>
        <Pressable
          onPress={onToggleSubHabitsEnabled}
          style={[styles.switchTrack, { backgroundColor: subHabitsEnabled ? colors.successSwitch : colors.capsule }]}>
          <View style={[styles.switchDot, subHabitsEnabled && styles.switchDotOn]} />
        </Pressable>
      </View>

      {subHabitsEnabled ? (
        <View style={[styles.quantifyBody, { borderTopColor: colors.outline, gap: Spacing.md }]}>
          {subHabits.length === 0 ? (
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>{subLabel.emptyHint}</Text>
          ) : (
            subHabits.map((item, index) => (
              <View
                key={item.id}
                style={[styles.subHabitRow, { backgroundColor: colors.surfaceSubtle, borderColor: colors.outline }]}>
                <Text style={[Typography.caption, styles.subHabitIndex, { color: colors.textMuted }]}>
                  {index + 1}
                </Text>
                <Pressable
                  onPress={() => onOpenSubHabitEditor(item.id, item.name)}
                  style={styles.subHabitNamePress}>
                  <Text style={[Typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
                    {item.name}
                  </Text>
                </Pressable>
                <View style={styles.subHabitActions}>
                  <Pressable
                    onPress={() => onMoveSubHabit(index, index - 1)}
                    hitSlop={8}
                    style={({ pressed }) => [{ opacity: index <= 0 ? 0.28 : pressed ? 0.65 : 1 }]}>
                    <MaterialIcons name="arrow-upward" size={18} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => onMoveSubHabit(index, index + 1)}
                    hitSlop={8}
                    style={({ pressed }) => [{ opacity: index >= subHabits.length - 1 ? 0.28 : pressed ? 0.65 : 1 }]}>
                    <MaterialIcons name="arrow-downward" size={18} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable
                    onPress={() => onDeleteSubHabit(item)}
                    hitSlop={8}
                    style={({ pressed }) => [{ opacity: pressed ? 0.65 : 1 }]}>
                    <MaterialIcons name="delete-outline" size={18} color={colors.danger ?? '#dc2626'} />
                  </Pressable>
                </View>
              </View>
            ))
          )}
          <Pressable
            onPress={onAddSubHabit}
            style={({ pressed }) => [styles.subHabitAddBtn, { borderColor: colors.outline, opacity: pressed ? 0.85 : 1 }]}>
            <MaterialIcons name="add" size={18} color={colors.primary} />
            <Text style={[Typography.bodyStrong, { color: colors.primary, fontSize: 14 }]}>
              {subLabel.addButton}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </AppCard>
  );
}

const styles = {
  sectionCardInner: { padding: 16, gap: 16 },
  quantifyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quantifyTitle: { fontSize: 15 },
  quantifyHint: { marginTop: 2 },
  quantifyBody: { borderTopWidth: 1, marginTop: 8, paddingTop: 16, gap: 2 },
  switchTrack: { width: 48, height: 26, borderRadius: 13, paddingHorizontal: 3, justifyContent: 'center' },
  switchDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  switchDotOn: { alignSelf: 'flex-end' },
  subHabitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  subHabitIndex: { width: 18, textAlign: 'center', fontWeight: '700' },
  subHabitNamePress: { flex: 1, minWidth: 0 },
  subHabitActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subHabitAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 14,
  },
};
