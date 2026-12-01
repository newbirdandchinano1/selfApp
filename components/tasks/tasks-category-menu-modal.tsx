import { Radius, Spacing, type AppPalette } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

export type TasksCategoryMenuModalProps = {
  visible: boolean;
  activeCategoryLabel: string;
  colors: AppPalette;
  outline: string;
  primary: string;
  secondary: string;
  tertiary: string;
  error: string;
  modalCardBg: string;
  onClose: () => void;
  onCreate: () => void;
  onSort: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/** 分类长按菜单：新建 / 排序 / 修改 / 删除（纯展示，业务经回调）。 */
export function TasksCategoryMenuModal({
  visible,
  activeCategoryLabel,
  colors,
  outline,
  primary,
  secondary,
  tertiary,
  error,
  modalCardBg,
  onClose,
  onCreate,
  onSort,
  onEdit,
  onDelete,
}: TasksCategoryMenuModalProps) {
  const actions = [
    { icon: 'add' as const, label: '新建分类', color: primary, onPress: onCreate },
    { icon: 'sort' as const, label: '排序分类', color: secondary, onPress: onSort },
    { icon: 'edit' as const, label: '修改分类', color: tertiary, onPress: onEdit },
    { icon: 'delete' as const, label: '删除分类', color: error, onPress: onDelete },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]} onPress={onClose} />
        <View pointerEvents="box-none" style={styles.modalCenter}>
          <View style={[styles.modalCard, { backgroundColor: modalCardBg }]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalTitleWrap, { backgroundColor: `${primary}12` }]}>
                <MaterialIcons name="folder-open" size={18} color={primary} />
                <View>
                  <Text style={[styles.modalTitle, { color: colors.text }]}>{activeCategoryLabel}</Text>
                  <Text style={[styles.modalSubtitle, { color: outline }]}>编辑分类</Text>
                </View>
              </View>
              <Pressable onPress={onClose} hitSlop={10}>
                <MaterialIcons name="close" size={22} color={outline} />
              </Pressable>
            </View>

            <View style={styles.modalActions}>
              {actions.map((action) => (
                <Pressable
                  key={action.label}
                  onPress={action.onPress}
                  style={({ pressed }) => [
                    styles.actionItem,
                    { borderColor: `${action.color}22` },
                    pressed && { opacity: 0.8 },
                  ]}>
                  <View style={[styles.actionIcon, { backgroundColor: `${action.color}14` }]}>
                    <MaterialIcons name={action.icon} size={18} color={action.color} />
                  </View>
                  <Text style={[styles.actionText, { color: colors.text }]}>{action.label}</Text>
                  <MaterialIcons name="chevron-right" size={20} color={outline} />
                </Pressable>
              ))}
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
  modalCard: {
    borderRadius: Radius.sheet,
    padding: Spacing['3xl'],
    borderWidth: StyleSheet.hairlineWidth,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 12,
  },
  modalTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 16,
    flex: 1,
  },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  modalSubtitle: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  modalActions: { gap: 10 },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  actionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { flex: 1, fontSize: 14, fontWeight: '700' },
});
