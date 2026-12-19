/**
 * 列表行图标：备注附图优先，否则 emoji（纯展示；长按预览由外层 Pressable 负责）。
 */
import { StoredImage } from '@/components/ui/stored-image';
import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

type Props = {
  emoji: string;
  /** 备注全部附图；有值时展示首张 */
  noteImageUris?: string[] | null;
  /** @deprecated 请用 noteImageUris；单图兼容 */
  noteImageUri?: string | null;
  /** 方形图边长；默认与列表头像 40 对齐 */
  size?: number;
  emojiStyle?: StyleProp<TextStyle>;
};

export function EntityListIcon({
  emoji,
  noteImageUris,
  noteImageUri,
  size = 40,
  emojiStyle,
}: Props) {
  const cover =
    (noteImageUris?.map((u) => u.trim()).find(Boolean) || noteImageUri?.trim() || '') || '';

  if (cover) {
    return (
      <StoredImage
        uri={cover}
        style={{ width: size, height: size, borderRadius: 12 }}
        contentFit="cover"
      />
    );
  }
  return <Text style={[styles.emoji, emojiStyle]}>{emoji}</Text>;
}

const styles = StyleSheet.create({
  emoji: { fontSize: 22 },
});
