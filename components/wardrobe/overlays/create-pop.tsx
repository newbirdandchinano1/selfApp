import type { WardrobeTab } from '@/components/wardrobe/data';
import {
  IconBox,
  IconCamera,
  IconClip,
  IconImage,
  IconLayers,
} from '@/components/wardrobe/icons';
import { useWardrobeStyles } from '@/components/wardrobe/overlays/styles';
import type { CreatePopProps } from '@/components/wardrobe/overlays/types';
import type { WardrobePalette } from '@/constants/wardrobe-theme';
import React, { memo } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type { CreatePopProps } from '@/components/wardrobe/overlays/types';

type CreateOpt = { label: string; note: string; icon: React.ReactNode; tile: string };

function createOptsFor(tab: WardrobeTab, w: WardrobePalette): CreateOpt[] {
  if (tab === 'closet') {
    return [
      { label: '拍照', note: '用相机记录今天的穿搭', icon: <IconCamera size={14} color={w.pine} />, tile: w.sage2 },
      { label: '从相册导入', note: '选择已有照片', icon: <IconImage size={14} color={w.amber} />, tile: w.amber2 },
    ];
  }
  if (tab === 'outfits') {
    return [
      { label: '从单品组合', note: '挑选衣橱里的单品', icon: <IconLayers size={14} color={w.pine} />, tile: w.sage2 },
      { label: '拍照上传', note: '拍照或相册导入并抠图', icon: <IconCamera size={14} color={w.amber} />, tile: w.amber2 },
    ];
  }
  // mine Tab：管理衣橱入口（无 AI / Sparkle）
  return [
    { label: '新建衣橱', note: '为旅行或季节单独整理', icon: <IconBox size={14} color={w.pine} />, tile: w.sage2 },
    { label: '导入衣橱', note: '从备份恢复数据', icon: <IconClip size={14} color={w.amber} />, tile: w.amber2 },
    { label: '邀请共用', note: '与家人一起整理衣橱', icon: <IconLayers size={14} color={w.sky} />, tile: w.sky2 },
  ];
}

export const CreatePop = memo(function CreatePop({
  visible,
  tab,
  categoryHint,
  onClose,
  onSelect,
}: CreatePopProps) {
  const { w, styles } = useWardrobeStyles();
  const insets = useSafeAreaInsets();
  const opts = createOptsFor(tab, w);
  const title =
    tab === 'closet' && categoryHint
      ? `CREATE · 添加到${categoryHint}`
      : tab === 'outfits'
        ? 'CREATE · 新建搭配'
        : tab === 'mine'
          ? 'CREATE · 管理衣橱'
          : 'CREATE · 添加单品';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.layoutPopBackdrop}>
        <Pressable
          style={styles.layoutPopDismissHit}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="关闭菜单"
          collapsable={false}
        />
        <View
          style={[styles.createPop, { bottom: 154 + Math.max(insets.bottom - 10, 0) }]}
          collapsable={false}>
          <Text style={styles.popTitle}>{title}</Text>
          {opts.map((opt) => (
            <Pressable
              key={opt.label}
              style={styles.createOpt}
              onPress={() => {
                onSelect?.(opt.label);
                onClose();
              }}>
              <View style={[styles.coIco, { backgroundColor: opt.tile }]}>{opt.icon}</View>
              <View>
                <Text style={styles.coTitle}>{opt.label}</Text>
                <Text style={styles.coNote}>{opt.note}</Text>
              </View>
            </Pressable>
          ))}
          <View style={styles.createArrow} />
        </View>
      </View>
    </Modal>
  );
});
