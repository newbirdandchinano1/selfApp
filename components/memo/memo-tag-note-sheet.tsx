/**
 * 备忘标签备注弹层：点标签看 description（备注）。
 */
import { MemoCenterSheet, useMemoCenterSheetClose } from '@/components/memo/memo-center-sheet';
import { MotionPressable } from '@/components/ui';
import { MemoRadius, MemoText, memoTagStyle } from '@/constants/memo-ui';
import { useAppTheme } from '@/hooks/use-app-theme';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  tag: TagRow | null;
  onClose: () => void;
  ink: string;
  muted: string;
  surface: string;
  line: string;
};

function TagNoteBody({
  tag,
  ink,
  muted,
  line,
}: {
  tag: TagRow;
  ink: string;
  muted: string;
  line: string;
}) {
  const { isDark } = useAppTheme();
  const requestClose = useMemoCenterSheetClose();
  const note = tag.description?.trim() || '';
  const chip = memoTagStyle(tag.color, isDark);

  return (
    <View style={styles.body}>
      <View style={[styles.accent, { backgroundColor: chip.color }]} />
      <View style={styles.header}>
        <View
          style={[
            styles.chip,
            {
              backgroundColor: chip.backgroundColor,
              borderColor: chip.borderColor,
              borderLeftWidth: Math.max(chip.borderLeftWidth, StyleSheet.hairlineWidth),
              borderLeftColor: chip.borderLeftWidth > 0 ? chip.borderLeftColor : chip.borderColor,
            },
          ]}>
          <Text style={[styles.chipText, { color: chip.color }]} numberOfLines={1}>
            {tag.name}
          </Text>
        </View>
      </View>
      <View style={[styles.divider, { backgroundColor: line }]} />
      <Text style={[styles.label, { color: muted }]}>备注</Text>
      <Text style={[styles.note, { color: note ? ink : muted }]}>
        {note || '这个标签还没有备注'}
      </Text>
      <MotionPressable
        onPress={() => requestClose()}
        style={[styles.doneBtn, { borderColor: line }]}
        accessibilityLabel="关闭">
        <Text style={[styles.doneText, { color: ink }]}>知道了</Text>
      </MotionPressable>
    </View>
  );
}

export function MemoTagNoteSheet({ tag, onClose, ink, muted, surface, line }: Props) {
  return (
    <MemoCenterSheet
      visible={!!tag}
      onClose={onClose}
      style={[styles.sheet, { backgroundColor: surface, borderColor: line }]}>
      {tag ? <TagNoteBody tag={tag} ink={ink} muted={muted} line={line} /> : null}
    </MemoCenterSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderRadius: MemoRadius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 8,
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 4,
  },
  chip: {
    borderRadius: MemoRadius.tag,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  chipText: {
    ...MemoText.chip,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 4,
    marginBottom: 2,
  },
  label: {
    ...MemoText.caption,
    letterSpacing: 0.4,
  },
  note: {
    ...MemoText.sheetOption,
    lineHeight: 22,
    minHeight: 44,
  },
  doneBtn: {
    marginTop: 8,
    alignSelf: 'flex-end',
    borderRadius: MemoRadius.field,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  doneText: {
    ...MemoText.save,
    fontWeight: '700',
  },
});
