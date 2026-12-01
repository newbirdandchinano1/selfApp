import type { ClosetLayout } from '@/components/wardrobe/data';
import {
  IconCheck,
  IconDoubleCols,
  IconFolderPlus,
  IconGrid,
  IconSingleCol,
  IconSort,
} from '@/components/wardrobe/icons';
import { useWardrobeStyles } from '@/components/wardrobe/overlays/styles';
import type { LayoutPopProps } from '@/components/wardrobe/overlays/types';
import React, { memo } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type { LayoutPopProps } from '@/components/wardrobe/overlays/types';

export const LayoutPop = memo(function LayoutPop({
  visible,
  layout,
  onLayout,
  onSort,
  onManageCategories,
  onClose,
}: LayoutPopProps) {
  const { w, styles } = useWardrobeStyles();
  const insets = useSafeAreaInsets();
  const rows: { key: ClosetLayout; label: string; icon: React.ReactNode }[] = [
    { key: 'card', label: '卡片布局', icon: <IconGrid size={11} color={w.pine} /> },
    { key: 'double', label: '双列布局', icon: <IconDoubleCols size={11} color={w.pine} /> },
    { key: 'single', label: '单列布局', icon: <IconSingleCol size={11} color={w.pine} /> },
  ];
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.layoutPopBackdrop}>
        {/* Android 会折叠空 View，必须 collapsable={false}，否则空白处点不到 */}
        <Pressable
          style={styles.layoutPopDismissHit}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="关闭菜单"
          collapsable={false}
        />
        <View style={[styles.layoutPop, { top: Math.max(insets.top, 12) + 56 }]} collapsable={false}>
          <Text style={styles.popTitle}>VIEW · 视图</Text>
          {rows.map((row) => (
            <Pressable
              key={row.key}
              style={[styles.popRow, layout === row.key && styles.popRowActive]}
              onPress={() => {
                onLayout(row.key);
                onClose();
              }}>
              <View style={styles.pi}>{row.icon}</View>
              <Text style={[styles.popRowText, layout === row.key && styles.popRowTextActive]}>{row.label}</Text>
              <View style={[styles.check, layout === row.key && styles.checkOn]}>
                <IconCheck size={12} color={w.amber} />
              </View>
            </Pressable>
          ))}
          <View style={styles.popSep} />
          <Pressable
            style={styles.popRow}
            onPress={() => {
              onClose();
              onSort();
            }}>
            <View style={styles.pi}>
              <IconSort size={11} color={w.pine} />
            </View>
            <Text style={styles.popRowText}>修改排序</Text>
          </Pressable>
          <Pressable
            style={styles.popRow}
            onPress={() => {
              onClose();
              onManageCategories();
            }}>
            <View style={styles.pi}>
              <IconFolderPlus size={11} color={w.pine} />
            </View>
            <Text style={styles.popRowText}>管理分类</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
});
