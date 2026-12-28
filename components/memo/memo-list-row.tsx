import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { MotionPressable } from '@/components/ui';
import { Motion, Spacing } from '@/constants/design-tokens';
import { MemoText, memoTagStyle } from '@/constants/memo-ui';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { memoListPreviewTitle, type MemoItem } from '@/hooks/bridges/memos';
import { plainTextFromBody } from '@/hooks/bridges/memo-richdoc/plain-text';
import type { TagRow } from '@/lib/repositories/tags/tag.types';

import { useAppTheme } from '@/hooks/use-app-theme';

import {
  memoInk,
  memoInkSoft,
  memoPaperColor,
  Thumbtack,
  shiftPaper,
} from './memo-paper';
import { hasMemoExpanded, markMemoExpanded } from './use-memo-list-motion';

/** 卷起时只露出轴的厚度，文字不缩放。 */
const ROLL_CLOSED = 18;

type Props = {
  item: MemoItem;
  tags: TagRow[];
  timeLabel: string;
  /** 大于 0 时参与本轮展开；同一 token 内每条只播一次 */
  expandToken: number;
  /** 错峰序号，只影响延迟 */
  staggerIndex: number;
  /** 新建高亮 */
  highlighted: boolean;
  /** 正在转为待办或项目 */
  converting?: boolean;
  /** 当天只有一张时占满整列 */
  wide?: boolean;
  onPress: (item: MemoItem) => void;
  onLongPress: (item: MemoItem) => void;
  /** 点便利贴上的标签：查看标签备注，不打开备忘 */
  onTagPress?: (tag: TagRow) => void;
};

function stickyPreview(item: MemoItem, wide: boolean): string {
  const text = plainTextFromBody(item.body).replace(/\n{2,}/g, '\n').trim();
  if (!text) return '（无正文）';
  const limit = wide ? 280 : 140;
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

/**
 * 单条备忘便利贴。
 * 只负责展示与入场/高亮动画；删除等业务回调由页面传入。
 */
export function MemoListRow({
  item,
  tags,
  timeLabel,
  expandToken,
  staggerIndex,
  highlighted,
  converting = false,
  wide = false,
  onPress,
  onLongPress,
  onTagPress,
}: Props) {
  const { isDark } = useAppTheme();
  const pinned = Boolean(item.is_pinned);
  const paper = memoPaperColor(item.id, isDark);
  const edge = shiftPaper(paper, isDark ? 14 : -14);
  const ink = memoInk(isDark);
  const inkSoft = memoInkSoft(isDark);
  // The memo surface now follows the shared paper/card language used by the
  // other profile modules. Keep the stable paper color for detail continuity,
  // but remove the per-card rotation so text remains calm and scannable.
  const tilt = 0;
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const playExpand = expandToken > 0 && !hasMemoExpanded(expandToken, item.id);
  const [contentHeight, setContentHeight] = useState(0);
  const [unrolled, setUnrolled] = useState(() => !playExpand);
  /** 纸高只记第一次。卷开过程中的裁切高度不能再写回，否则会重新开启动画。 */
  const measuredRef = useRef(0);
  const runningTokenRef = useRef(0);

  const reveal = useRef(new Animated.Value(playExpand ? 0 : 1)).current;
  const highlight = useRef(new Animated.Value(highlighted ? 1 : 0)).current;

  const onBodyLayout = (event: LayoutChangeEvent) => {
    const next = Math.ceil(event.nativeEvent.layout.height);
    if (next < 48 || measuredRef.current > 0) return;
    measuredRef.current = next;
    setContentHeight(next);
  };

  useEffect(() => {
    if (expandToken <= 0 || hasMemoExpanded(expandToken, item.id)) {
      reveal.setValue(1);
      setUnrolled(true);
      return;
    }
    if (!motionReady) return;
    if (reduceMotion) {
      markMemoExpanded(expandToken, item.id);
      reveal.setValue(1);
      setUnrolled(true);
      return;
    }
    if (contentHeight <= 0 || runningTokenRef.current === expandToken) return;
    runningTokenRef.current = expandToken;
    reveal.setValue(0);
    setUnrolled(false);
    const anim = Animated.timing(reveal, {
      toValue: 1,
      duration: 340,
      delay: Math.min(Math.max(staggerIndex, 0), 8) * 28,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start(({ finished }) => {
      if (!finished || runningTokenRef.current !== expandToken) return;
      markMemoExpanded(expandToken, item.id);
      setUnrolled(true);
    });
    // 不要在清理函数里 stop。卷开会改高度，effect 若因此重跑再 stop，就会停掉又重开，形成死循环。
  }, [contentHeight, expandToken, item.id, motionReady, reduceMotion, reveal, staggerIndex]);

  useEffect(() => {
    if (!highlighted) {
      highlight.setValue(0);
      return;
    }
    highlight.setValue(1);
    const anim = Animated.timing(highlight, {
      toValue: 0,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [highlight, highlighted]);

  const lineCount = wide ? 9 : 6;
  const rolling = !unrolled;
  const openHeight = Math.max(contentHeight, ROLL_CLOSED);
  const clipHeight = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [ROLL_CLOSED, openHeight],
  });
  /** 折边跟卷开走：开头淡入，纸快摊开时先淡掉，卸掉裁切时已经看不见。 */
  const rollOpacity = reveal.interpolate({
    inputRange: [0, 0.16, 0.62, 0.88],
    outputRange: [0, 1, 1, 0],
    extrapolate: 'clamp',
  });
  const rollShift = reveal.interpolate({
    inputRange: [0, 0.16, 0.62, 0.88],
    outputRange: [5, 0, 0, 4],
    extrapolate: 'clamp',
  });

  return (
    <View style={[styles.noteOuter, wide ? styles.noteOuterWide : null]}>
      <Animated.View
        style={
          rolling
            ? [styles.unrollClip, { height: contentHeight > 0 ? clipHeight : ROLL_CLOSED }]
            : undefined
        }>
      <View style={styles.unrollBody} onLayout={onBodyLayout}>
      <View style={{ transform: [{ rotate: `${tilt}deg` }] }}>
        <View pointerEvents="none" style={styles.castShadow} />
        <View
          style={[
            styles.note,
            wide ? styles.noteWide : null,
            {
              backgroundColor: paper,
              borderBottomColor: edge,
              borderColor: isDark ? 'rgba(230,221,206,0.12)' : 'rgba(33,69,58,0.14)',
            },
          ]}>
          <View pointerEvents="none" style={[styles.sheen, isDark ? styles.sheenDark : null]} />
          <View pointerEvents="none" style={styles.rules}>
            {Array.from({ length: lineCount }).map((_, index) => (
              <View key={index} style={[styles.rule, { top: (wide ? 58 : 50) + index * (wide ? 24 : 22) }]} />
            ))}
          </View>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.highlightWash,
              isDark ? styles.highlightWashDark : null,
              { opacity: highlight },
            ]}
          />
          <MotionPressable
            disabled={converting}
            onPress={() => onPress(item)}
            onLongPress={() => onLongPress(item)}
            delayLongPress={360}
            pressScale={Motion.pressScaleCard}
            pressOpacity={1}>
            <Text style={[styles.title, wide ? styles.titleWide : null, { color: ink }]} numberOfLines={wide ? 4 : 3}>
              {memoListPreviewTitle(item)}
            </Text>
            <Text style={[styles.body, wide ? styles.bodyWide : null, { color: ink }]} numberOfLines={lineCount}>
              {stickyPreview(item, wide)}
            </Text>
          </MotionPressable>
          {tags.length > 0 ? (
            <View style={styles.tagRow}>
              {tags.slice(0, wide ? 4 : 3).map(t => {
                const tagStyle = memoTagStyle(t.color, isDark);
                const chipStyle = [
                  styles.miniTag,
                  {
                    backgroundColor: tagStyle.backgroundColor,
                    borderColor: tagStyle.borderColor,
                    borderLeftWidth: Math.max(tagStyle.borderLeftWidth, StyleSheet.hairlineWidth),
                    borderLeftColor:
                      tagStyle.borderLeftWidth > 0 ? tagStyle.borderLeftColor : tagStyle.borderColor,
                  },
                ];
                if (!onTagPress) {
                  return (
                    <View key={t.id} style={chipStyle}>
                      <Text style={[styles.miniTagText, { color: tagStyle.color }]} numberOfLines={1}>
                        {t.name}
                      </Text>
                    </View>
                  );
                }
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => onTagPress(t)}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={`查看标签 ${t.name} 的备注`}
                    style={chipStyle}>
                    <Text style={[styles.miniTagText, { color: tagStyle.color }]} numberOfLines={1}>
                      {t.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Pressable
            disabled={converting}
            onPress={() => onPress(item)}
            onLongPress={() => onLongPress(item)}
            delayLongPress={360}>
            {converting ? (
              <View style={styles.convertPending}>
                <ActivityIndicator color={ink} size="small" style={styles.convertSpinner} />
                <Text style={[styles.convertText, { color: inkSoft }]}>转换中…</Text>
              </View>
            ) : (
              <Text style={[styles.time, wide ? styles.timeWide : null, { color: inkSoft }]} numberOfLines={1}>
                {timeLabel}
              </Text>
            )}
          </Pressable>
        </View>
        {pinned ? <Thumbtack large={wide} /> : null}
      </View>
      </View>
      {rolling ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.rollBar, { opacity: rollOpacity, transform: [{ translateY: rollShift }] }]}>
          <View style={styles.rollShade} />
          <View style={[styles.rollLip, { backgroundColor: edge }]} />
        </Animated.View>
      ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  noteOuter: {
    width: '100%',
    marginBottom: Spacing.md,
    paddingRight: 0,
    paddingBottom: 0,
  },
  unrollClip: {
    overflow: 'hidden',
  },
  unrollBody: {
    paddingTop: 0,
  },
  rollBar: {
    display: 'none',
    position: 'absolute',
    left: 10,
    right: 14,
    bottom: 1,
    height: 12,
    justifyContent: 'flex-end',
  },
  rollShade: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 2,
    height: 5,
    borderRadius: 4,
    backgroundColor: 'rgba(48,32,18,0.14)',
  },
  rollLip: {
    height: 3,
    borderRadius: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.5)',
  },
  noteOuterWide: {
    marginBottom: Spacing['2xl'],
  },
  castShadow: {
    position: 'absolute',
    left: 10,
    right: 6,
    top: 14,
    bottom: 0,
    borderRadius: 18,
    backgroundColor: 'rgba(31,48,39,0.08)',
    transform: [{ translateX: 0 }, { translateY: 5 }],
  },
  note: {
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(33,69,58,0.14)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    paddingHorizontal: 15,
    paddingBottom: 14,
    minHeight: 124,
    overflow: 'hidden',
    shadowColor: '#1F3027',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  noteWide: {
    minHeight: 150,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  sheenDark: {
    backgroundColor: 'rgba(242,238,228,0.06)',
  },
  rules: {
    display: 'none',
  },
  rule: {
    position: 'absolute',
    left: 12,
    right: 18,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'transparent',
  },
  highlightWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  highlightWashDark: {
    backgroundColor: 'rgba(169,199,185,0.22)',
  },
  time: { ...MemoText.time, marginTop: 10, paddingRight: 8 },
  timeWide: { fontSize: 13 },
  title: { ...MemoText.listTitle, marginBottom: 6, fontWeight: '600' },
  titleWide: { fontSize: 20, lineHeight: 26 },
  body: { ...MemoText.preview, lineHeight: 22 },
  bodyWide: { fontSize: 16, lineHeight: 24 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 },
  miniTag: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 20,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    paddingVertical: 2,
    maxWidth: 120,
  },
  miniTagText: { ...MemoText.tag, fontWeight: '600', flexShrink: 1 },
  convertText: { ...MemoText.caption, marginTop: 0 },
  convertPending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  convertSpinner: { transform: [{ scale: 0.7 }] },
});


