/**
 * 主 Tab / 页顶栏日期标题（复盘 FoldDateTitle 视觉升 global）。
 * 第一行：大号「M月D日」+「周X」 | trailing 工具
 * 第二行：副文案 | subTrailing（如天气）
 * 主标题字色固定近黑加粗（非「黑体字族」）。
 */
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

/** 顶栏主标题：近黑，避免各 Tab ink 偏松墨绿显得发灰 */
export const PAGE_HEADER_TITLE_BLACK = '#111111';

export type PageDateTitleProps = {
  dateLabel: string;
  weekdayLabel: string;
  /** 字符串副文案；需要脉冲点等时用 `sub` */
  subLabel?: string;
  /** 自定义副行左侧（优先于 subLabel） */
  sub?: React.ReactNode;
  /** 第二行右侧（天气等），与 sub 同一行 */
  subTrailing?: React.ReactNode;
  trailing?: React.ReactNode;
  ink: string;
  muted: string;
  serifFontFamily?: string;
  style?: StyleProp<ViewStyle>;
  /** @deprecated 可读性改由顶栏半透明遮罩处理，保留以免打断调用方 */
  legible?: boolean;
  /** @deprecated 同上 */
  pageBackground?: string;
};

export function isLightInk(color: string): boolean {
  const c = color.trim().toLowerCase();
  if (c === '#fff' || c === '#ffffff' || c === 'white') return true;
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return false;
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  // 相对亮度偏高 → 暗色主题字色，勿强行改黑
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72;
}

export function PageDateTitle({
  dateLabel,
  weekdayLabel,
  subLabel,
  sub,
  subTrailing,
  trailing,
  ink,
  muted,
  serifFontFamily,
  style,
}: PageDateTitleProps) {
  const titleColor = isLightInk(ink) ? ink : PAGE_HEADER_TITLE_BLACK;

  const subNode =
    sub ??
    (subLabel ? (
      <Text style={[styles.dateSub, { color: muted }]} maxFontSizeMultiplier={1.35} numberOfLines={1}>
        {subLabel}
      </Text>
    ) : null);

  const showSecondRow = subNode != null || subTrailing != null;

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.row1}>
        <View style={styles.dateTitleRow}>
          <Text
            style={[styles.dateBig, { color: titleColor, fontFamily: serifFontFamily }]}
            maxFontSizeMultiplier={1.35}
            numberOfLines={1}>
            {dateLabel}
          </Text>
          {weekdayLabel ? (
            <Text
              style={[styles.dateWeekday, { color: muted }]}
              maxFontSizeMultiplier={1.35}
              numberOfLines={1}>
              {weekdayLabel}
            </Text>
          ) : null}
        </View>
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>

      {showSecondRow ? (
        <View style={styles.row2}>
          <View style={styles.subLeft}>{subNode}</View>
          {subTrailing ? <View style={styles.subRight}>{subTrailing}</View> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 2,
    gap: 4,
  },
  row1: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 32,
  },
  dateTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  dateBig: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  dateWeekday: {
    fontSize: 14,
    fontWeight: '700',
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  row2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 22,
  },
  subLeft: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  subRight: {
    flexShrink: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  dateSub: {
    fontSize: 11,
    fontWeight: '600',
  },
});
