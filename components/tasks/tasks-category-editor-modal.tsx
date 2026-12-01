import { Radius, Spacing, Typography, TaskUiColors, type AppPalette } from '@/constants/design-tokens';
import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export type TasksCategoryEditorModalProps = {
  visible: boolean;
  title: string;
  value: string;
  colors: AppPalette;
  outline: string;
  outlineVariant: string;
  soft: string;
  primary: string;
  modalCardBg: string;
  onChangeValue: (next: string) => void;
  onClose: () => void;
  onConfirm: () => void;
};

/** 分类新建/改名输入弹层（纯展示）。 */
export function TasksCategoryEditorModal({
  visible,
  title,
  value,
  colors,
  outline,
  outlineVariant,
  soft,
  primary,
  modalCardBg,
  onChangeValue,
  onClose,
  onConfirm,
}: TasksCategoryEditorModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]} onPress={onClose} />
        <View pointerEvents="box-none" style={styles.modalCenter}>
          <View style={[styles.editorCard, { backgroundColor: modalCardBg }]}>
            <Text style={[styles.editorTitle, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.editorHint, { color: outline }]}>请输入分类名称后确认</Text>
            <View style={[styles.editorInputWrap, { borderColor: outlineVariant, backgroundColor: soft }]}>
              <TextInput
                style={[styles.editorInput, { color: colors.text }]}
                placeholder="例如：工作任务"
                placeholderTextColor={outline}
                value={value}
                onChangeText={onChangeValue}
                underlineColorAndroid="transparent"
                {...(Platform.OS === 'android'
                  ? { includeFontPadding: false, textAlignVertical: 'center' as const }
                  : {})}
              />
            </View>
            <View style={styles.editorActions}>
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [styles.editorGhostBtn, pressed && { opacity: 0.8 }]}>
                <Text style={[styles.editorGhostText, { color: outline }]}>取消</Text>
              </Pressable>
              <Pressable
                onPress={onConfirm}
                style={({ pressed }) => [
                  styles.editorPrimaryBtn,
                  { backgroundColor: primary },
                  pressed && { opacity: 0.9 },
                ]}>
                <Text style={styles.editorPrimaryText}>确认</Text>
              </Pressable>
            </View>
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
    paddingHorizontal: Spacing['5xl'],
  },
  editorCard: {
    borderRadius: Radius.sheet,
    padding: Spacing['3xl'],
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.xl,
  },
  editorTitle: { ...Typography.h3 },
  editorHint: { ...Typography.caption },
  editorInputWrap: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Platform.OS === 'android' ? Spacing.xs : Spacing.lg,
  },
  editorInput: {
    width: '100%',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 22,
    paddingVertical: Platform.OS === 'android' ? 12 : 8,
    minHeight: 44,
  },
  editorActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  editorGhostBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  editorGhostText: { fontSize: 14, fontWeight: '700' },
  editorPrimaryBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  editorPrimaryText: { fontSize: 14, fontWeight: '800', color: TaskUiColors.light.onAccent },
});
