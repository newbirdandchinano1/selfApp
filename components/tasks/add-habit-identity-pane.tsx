import { EntityIconPickerField } from '@/components/tasks/EntityIconPickerField';
import { HabitCard, HabitNameCaret } from '@/components/tasks/habit-create-chrome';
import { DEFAULT_HABIT_ICON } from '@/lib/constants/entity-icon-choices';
import { FoldRiseIn } from '@/hooks/fold-motion';
import React from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

export function AddHabitIdentityPane({
  animate,
  habitIcon,
  habitName,
  habitNote,
  isDark,
  isEditMode,
  ink,
  ink2,
  faint,
  frog,
  line,
  lily2,
  nameFontFamily,
  onAiFill,
  onChangeIcon,
  onChangeName,
  onChangeNote,
  onNameBlur,
  onNameFocus,
  nameFocused,
}: {
  animate: boolean;
  habitIcon: string;
  habitName: string;
  habitNote: string;
  isDark: boolean;
  isEditMode: boolean;
  ink: string;
  ink2: string;
  faint: string;
  frog: string;
  line: string;
  lily2: string;
  nameFontFamily?: string;
  onAiFill: () => void;
  onChangeIcon: (value: string) => void;
  onChangeName: (value: string) => void;
  onChangeNote: (value: string) => void;
  onNameBlur: () => void;
  onNameFocus: () => void;
  nameFocused: boolean;
}) {
  return (
    <FoldRiseIn animate={animate} index={0} duration={420} staggerMs={36} fromY={8} holdHidden={animate}>
      <HabitCard style={styles.identityCard}>
        <View style={styles.identityRow}>
          <EntityIconPickerField
            compact
            value={habitIcon}
            onChange={onChangeIcon}
            fallback={DEFAULT_HABIT_ICON}
            accessibilityLabel="选择习惯图标"
            style={[styles.hbtIcon, { backgroundColor: isDark ? lily2 : undefined, borderColor: isDark ? line : '#C6D6AE' }]}
          />
          <View style={styles.idMain}>
            <View style={styles.nameLine}>
              <TextInput
                value={habitName}
                onChangeText={onChangeName}
                placeholder="输入习惯名称…"
                placeholderTextColor={faint}
                maxLength={24}
                onFocus={onNameFocus}
                onBlur={onNameBlur}
                style={[styles.hbtName, { color: ink, fontFamily: nameFontFamily }, Platform.OS === 'android' ? { includeFontPadding: false } : null]}
              />
              <HabitNameCaret visible={nameFocused} />
            </View>
            <View style={styles.metaRow}>
              <Text style={[styles.hbtMeta, { color: faint, flex: 1 }]}>衬线名称 · 最多 24 字</Text>
              {!isEditMode ? (
                <Pressable onPress={onAiFill} hitSlop={8} accessibilityLabel="AI 填入习惯">
                  <Text style={[styles.aiText, { color: frog }]}>AI 填入</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
          {!habitName.trim() ? <Text style={styles.requiredBadge}>必填</Text> : null}
        </View>
        <View style={[styles.descRow, { borderTopColor: line }]}>
          <Text style={[styles.optionalLabel, { color: faint }]}>简介 <Text style={styles.optional}>可选</Text></Text>
          <TextInput
            value={habitNote}
            onChangeText={onChangeNote}
            placeholder="一句话说明…"
            placeholderTextColor={faint}
            maxLength={50}
            style={[styles.descInput, { color: ink2 }]}
          />
          <Text style={styles.counter}>{habitNote.length}/50</Text>
        </View>
      </HabitCard>
    </FoldRiseIn>
  );
}

const styles = {
  identityCard: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
  identityRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
  hbtIcon: { width: 42, height: 42, borderRadius: 14, borderWidth: 1 },
  idMain: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: 'row' as const, alignItems: 'center' as const },
  hbtName: { flex: 1, fontSize: 17, fontWeight: '600' as const, padding: 0, margin: 0, minHeight: 24 },
  metaRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, marginTop: 4 },
  hbtMeta: { fontSize: 10, marginTop: 4, letterSpacing: 0.3 },
  aiText: { fontSize: 11, fontWeight: '700' as const },
  requiredBadge: { fontSize: 10, color: '#9A6A30', backgroundColor: '#F8ECD7', borderWidth: 1, borderColor: '#EBD3AB', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2, alignSelf: 'flex-start' as const, marginTop: 2, overflow: 'hidden' as const },
  descRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginTop: 8, paddingTop: 6, borderTopWidth: 1 },
  optionalLabel: { fontSize: 11 },
  optional: { color: '#B0B6AE' },
  descInput: { flex: 1, fontSize: 13, padding: 0, minWidth: 0 },
  counter: { fontSize: 10, color: '#B0B7AE' },
};
