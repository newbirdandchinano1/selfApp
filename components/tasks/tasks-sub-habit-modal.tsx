import { ScalePressable } from '@/components/ui/scale-pressable';
import { Radius, Spacing, getTaskUiColors, type AppPalette } from '@/constants/design-tokens';
import type { HabitKind } from '@/lib/repositories/habits/habit-kind';
import { habitSubItemsLabel, type HabitSubItem } from '@/hooks/bridges/repositories/habits/habit-sub';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type SubHabitModalState = {
  habitId: string;
  name: string;
  icon: string;
  kind: HabitKind;
  subHabits: HabitSubItem[];
  doneMap: Record<string, boolean>;
} | null;

export type TasksSubHabitModalProps = {
  modal: SubHabitModalState;
  togglingId: string | null;
  colors: AppPalette;
  taskUi: ReturnType<typeof getTaskUiColors>;
  outline: string;
  primary: string;
  secondary: string;
  error: string;
  success: string;
  modalCardBg: string;
  touchTarget: number;
  maxFontScale: number;
  onClose: () => void;
  onToggleSub: (subHabitId: string) => void;
  onConfirmClean: () => void;
};

/** 子习惯弹层壳（纯展示；切换/确认守住经回调）。 */
export function TasksSubHabitModal({
  modal,
  togglingId,
  colors,
  taskUi,
  outline,
  primary,
  secondary,
  error,
  success,
  modalCardBg,
  touchTarget,
  maxFontScale,
  onClose,
  onToggleSub,
  onConfirmClean,
}: TasksSubHabitModalProps) {
  const subLabel = habitSubItemsLabel(modal?.kind ?? 'build');
  const brokenOrDoneCount = modal ? Object.values(modal.doneMap).filter(Boolean).length : 0;
  const totalSubs = modal?.subHabits.length ?? 0;
  const isBreakKind = modal?.kind === 'break';
  const confirmCleanBusy = togglingId === '__confirm_clean__';

  return (
    <Modal visible={modal != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        <View pointerEvents="box-none" style={styles.modalCenter}>
          <View style={[styles.modalCard, { backgroundColor: modalCardBg, maxHeight: '78%', width: '92%' }]}>
            <View style={styles.modalHeader}>
              <View style={styles.subHabitModalTitleRow}>
                <Text style={styles.subHabitModalIcon}>{modal?.icon ?? '✓'}</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={1}>
                    {modal?.name?.trim() ? modal.name : subLabel.section}
                  </Text>
                  <Text style={[styles.subHabitModalProgress, { color: outline }]}>
                    {isBreakKind
                      ? `破戒 ${brokenOrDoneCount}/${totalSubs}`
                      : `今日进度 ${brokenOrDoneCount}/${totalSubs}`}
                  </Text>
                </View>
              </View>
              <Pressable onPress={onClose} hitSlop={10}>
                <MaterialIcons name="close" size={22} color={outline} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <View style={styles.subHabitModalList}>
                {(modal?.subHabits ?? []).map((sub) => {
                  const done = Boolean(modal?.doneMap[sub.id]);
                  const busy = togglingId === sub.id;
                  const activeColor = isBreakKind ? error : secondary;
                  return (
                    <Pressable
                      key={sub.id}
                      disabled={busy || togglingId != null}
                      onPress={() => onToggleSub(sub.id)}
                      style={({ pressed }) => [
                        styles.subHabitModalRow,
                        {
                          backgroundColor: done
                            ? isBreakKind
                              ? taskUi.dangerSoftWash
                              : taskUi.successWashStrong
                            : taskUi.hairlineFaint,
                          borderColor: done
                            ? isBreakKind
                              ? taskUi.dangerSoftBorder
                              : taskUi.primaryWashLine
                            : colors.outline,
                          opacity: busy ? 0.7 : pressed ? 0.88 : 1,
                        },
                      ]}>
                      <View
                        style={[
                          styles.subHabitModalCheck,
                          {
                            backgroundColor: done ? activeColor : 'transparent',
                            borderColor: done ? activeColor : outline,
                          },
                        ]}>
                        {done ? (
                          <MaterialIcons
                            name={isBreakKind ? 'close' : 'check'}
                            size={16}
                            color={taskUi.onAccent}
                          />
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.subHabitModalName,
                          {
                            color: done && isBreakKind ? error : colors.text,
                            textDecorationLine: done ? 'line-through' : 'none',
                            opacity: done ? 0.72 : 1,
                          },
                        ]}
                        numberOfLines={2}>
                        {sub.name}
                      </Text>
                      {busy ? <ActivityIndicator size="small" color={primary} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            {isBreakKind && brokenOrDoneCount === 0 ? (
              <ScalePressable
                onPress={onConfirmClean}
                disabled={togglingId != null}
                accessibilityRole="button"
                accessibilityLabel="确认今日守住"
                style={({ pressed }) => [
                  styles.ghostBtn,
                  {
                    marginTop: Spacing.xl,
                    minHeight: touchTarget,
                    alignSelf: 'stretch',
                    justifyContent: 'center',
                    borderColor: taskUi.successWashBorder,
                    backgroundColor: taskUi.successWash,
                    opacity: confirmCleanBusy ? 0.7 : pressed ? 0.88 : 1,
                  },
                ]}>
                {confirmCleanBusy ? (
                  <ActivityIndicator size="small" color={success} />
                ) : (
                  <Text
                    style={[styles.ghostBtnText, { color: success }]}
                    maxFontSizeMultiplier={maxFontScale}>
                    确认今日守住
                  </Text>
                )}
              </ScalePressable>
            ) : null}
            <Text style={[styles.subHabitModalHint, { color: outline }]}>{subLabel.modalHint}</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1 },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
  },
  modalCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalCard: {
    borderRadius: Radius.sheet,
    padding: Spacing['3xl'],
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  subHabitModalTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
    paddingRight: 8,
  },
  subHabitModalIcon: { fontSize: 28 },
  subHabitModalProgress: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  subHabitModalList: { gap: 10, paddingBottom: 8 },
  subHabitModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  subHabitModalCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHabitModalName: { flex: 1, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  subHabitModalHint: { fontSize: 12, marginTop: 10, lineHeight: 17 },
  ghostBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  ghostBtnText: { fontSize: 14, fontWeight: '700' },
});
