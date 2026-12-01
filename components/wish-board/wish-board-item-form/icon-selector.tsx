import { WishBoxGradientFill } from '@/components/wish-board/wish-box-gradient-fill';
import { wishBoxTintGradient } from '@/constants/wish-box-ui';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import {
  DEFAULT_WISH_BOARD_ICON_KEY,
  WISH_BOARD_ICON_OPTIONS,
  type WishBoardIconOption,
} from '@/lib/constants/wish-board-icons';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { makeStyles } from './styles';

export function IconSelector({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (key: string) => void;
  disabled?: boolean;
}) {
  const { c, shadows } = useWishBoxTheme();
  const styles = useWishStyles(makeStyles);
  const selected = useMemo<WishBoardIconOption>(
    () =>
      WISH_BOARD_ICON_OPTIONS.find(o => o.key === value) ??
      WISH_BOARD_ICON_OPTIONS.find(o => o.key === DEFAULT_WISH_BOARD_ICON_KEY)!,
    [value],
  );
  const [gridOpen, setGridOpen] = useState(false);
  const gradient = wishBoxTintGradient(selected.tint);

  const choose = (key: string) => {
    onChange(key);
    setGridOpen(false);
  };

  return (
    <View style={styles.icoSel}>
      <View style={[styles.bigIco, shadows.soft]}>
        <WishBoxGradientFill key={selected.key} colors={gradient} radius={20} />
        <Text style={styles.bigIcoEmoji}>{selected.emoji}</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.icoRow}>
        {WISH_BOARD_ICON_OPTIONS.map(opt => {
          const isSelected = opt.key === value;
          return (
            <Pressable
              key={opt.key}
              onPress={() => choose(opt.key)}
              disabled={disabled}
              style={[styles.ico, isSelected && styles.icoSelected]}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              accessibilityState={{ selected: isSelected }}>
              <Text style={styles.icoEmoji}>{opt.emoji}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setGridOpen(true)}
          disabled={disabled}
          style={[styles.ico, styles.icoPlus]}
          accessibilityRole="button"
          accessibilityLabel="更多图标">
          <Text style={styles.icoPlusText}>＋</Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={gridOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setGridOpen(false)}>
        <Pressable style={styles.gridOverlay} onPress={() => setGridOpen(false)}>
          <Pressable style={[styles.gridCard, shadows.dialog]} onPress={() => {}}>
            <View style={styles.gridHead}>
              <Text style={styles.gridTitle}>选个图标</Text>
              <Pressable onPress={() => setGridOpen(false)} hitSlop={10} accessibilityLabel="关闭">
                <MaterialIcons name="close" size={21} color={c.ink2} />
              </Pressable>
            </View>
            <View style={styles.grid}>
              {WISH_BOARD_ICON_OPTIONS.map(opt => {
                const isSelected = opt.key === value;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => choose(opt.key)}
                    style={[styles.ico, styles.gridIco, isSelected && styles.icoSelected]}
                    accessibilityRole="button"
                    accessibilityLabel={opt.label}>
                    <Text style={[styles.icoEmoji, styles.gridEmoji]}>{opt.emoji}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
