/**
 * 心愿综合进度明细弹窗：分项展示积分 / 项目任务 / 待办 / 道路 / 资产等。
 */
import {
  type WishBoxPalette,
  type WishBoxShadowSet,
} from '@/constants/wish-box-ui';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import type { WishBoardCompositeProgress } from '@/hooks/wish-board/wish-board-entity-writes';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  visible: boolean;
  wishTitle: string;
  progress: WishBoardCompositeProgress;
  onClose: () => void;
};

const PART_EMOJI: Record<string, string> = {
  points: '⭐',
  project_task: '📁',
  todo: '📝',
  road: '🛤️',
  asset: '💰',
  habit: '🌱',
  available_from: '🕒',
};

export function WishBoardProgressSheet({
  visible,
  wishTitle,
  progress,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const { c, shadows } = useWishBoxTheme();
  const styles = useWishStyles(makeStyles);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="关闭" />
        <View
          style={[
            styles.sheet,
            shadows.sheet,
            { paddingBottom: Math.max(insets.bottom, 18) },
          ]}>
          <View style={styles.handle} />
          <Text style={styles.heading}>进度明细</Text>
          <Text style={styles.sub} numberOfLines={2}>
            「{wishTitle}」综合进度 {progress.pct}%
          </Text>

          <View style={styles.overallTrack}>
            <View style={[styles.overallFill, { width: `${progress.pct}%` }]} />
          </View>

          <ScrollView
            style={styles.list}
            showsVerticalScrollIndicator={false}
            bounces={false}>
            {progress.parts.map(part => {
              const pct = Math.round(part.ratio * 100);
              return (
                <View key={part.key} style={styles.row}>
                  <View style={styles.si}>
                    <Text style={styles.siEmoji}>{PART_EMOJI[part.key] ?? '•'}</Text>
                  </View>
                  <View style={styles.tt}>
                    <View style={styles.rowHead}>
                      <Text style={styles.rowTitle}>{part.label}</Text>
                      <Text
                        style={[
                          styles.rowPct,
                          part.done ? styles.rowPctDone : null,
                        ]}>
                        {part.done ? '已达成' : `${pct}%`}
                      </Text>
                    </View>
                    <Text style={styles.rowSub} numberOfLines={2}>
                      {part.detail}
                    </Text>
                    <View style={styles.miniTrack}>
                      <View
                        style={[
                          styles.miniFill,
                          part.done ? styles.miniFillDone : null,
                          { width: `${pct}%` },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.btnPrimary,
              shadows.button,
              { opacity: pressed ? 0.9 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="知道了">
            <Text style={styles.btnPrimaryText}>知道了</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(c: WishBoxPalette, _shadows: WishBoxShadowSet) {
  return StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    overlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: c.overlay,
    },
    sheet: {
      backgroundColor: c.sheet,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      paddingHorizontal: 20,
      paddingTop: 12,
      maxHeight: '78%',
    },
    handle: {
      width: 44,
      height: 5,
      borderRadius: 99,
      backgroundColor: c.handle,
      alignSelf: 'center',
      marginBottom: 14,
    },
    heading: {
      fontSize: 20,
      fontWeight: '800',
      color: c.ink,
      marginBottom: 4,
    },
    sub: {
      fontSize: 13,
      fontWeight: '600',
      color: c.muted,
      marginBottom: 12,
      lineHeight: 18,
    },
    overallTrack: {
      height: 8,
      borderRadius: 99,
      backgroundColor: c.progressTrack,
      overflow: 'hidden',
      marginBottom: 16,
    },
    overallFill: {
      height: '100%',
      borderRadius: 99,
      backgroundColor: c.pri,
    },
    list: {
      maxHeight: 360,
      marginBottom: 14,
    },
    row: {
      flexDirection: 'row',
      gap: 12,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.line,
    },
    si: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: c.priSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    siEmoji: {
      fontSize: 16,
    },
    tt: {
      flex: 1,
      minWidth: 0,
    },
    rowHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 2,
    },
    rowTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: c.ink,
      flexShrink: 1,
    },
    rowPct: {
      fontSize: 12,
      fontWeight: '800',
      color: c.muted,
      fontVariant: ['tabular-nums'],
    },
    rowPctDone: {
      color: c.mint,
    },
    rowSub: {
      fontSize: 12,
      fontWeight: '600',
      color: c.muted,
      marginBottom: 8,
      lineHeight: 16,
    },
    miniTrack: {
      height: 5,
      borderRadius: 99,
      backgroundColor: c.progressTrack,
      overflow: 'hidden',
    },
    miniFill: {
      height: '100%',
      borderRadius: 99,
      backgroundColor: c.pri,
    },
    miniFillDone: {
      backgroundColor: c.mint,
    },
    btnPrimary: {
      height: 48,
      borderRadius: 16,
      backgroundColor: c.ink,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnPrimaryText: {
      fontSize: 15,
      fontWeight: '800',
      color: '#FFF8F0',
    },
  });
}
