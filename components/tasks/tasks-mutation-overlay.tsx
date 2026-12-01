import { Radius, Spacing, type AppPalette } from '@/constants/design-tokens';
import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';

export type TasksMutationOverlayProps = {
  label: string | null;
  colors: AppPalette;
  primary: string;
  modalCardBg: string;
};

/** 写操作进行中遮罩（纯展示）。 */
export function TasksMutationOverlay({
  label,
  colors,
  primary,
  modalCardBg,
}: TasksMutationOverlayProps) {
  return (
    <Modal transparent visible={label != null} animationType="fade" statusBarTranslucent>
      <View style={[styles.mutationOverlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.mutationOverlayCard, { backgroundColor: modalCardBg }]}>
          <ActivityIndicator color={primary} />
          <Text style={[styles.mutationOverlayText, { color: colors.text }]}>{label}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  mutationOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing['2xl'],
  },
  mutationOverlayCard: {
    minWidth: 168,
    borderRadius: Radius['2xl'],
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  mutationOverlayText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
