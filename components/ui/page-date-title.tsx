/**
 * 主 Tab / 页顶栏日期标题（复盘 FoldDateTitle 视觉升 global）。
 * 左：大号「M月D日」+「周X」+ 副文案；右：trailing 插槽。
 */
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

export type PageDateTitleProps = {
  dateLabel: string;
  weekdayLabel: string;
  /** 字符串副文案；需要脉冲点等时用 `sub` */
  subLabel?: string;
  /** 自定义副行（优先于 subLabel） */
  sub?: React.ReactNode;
  trailing?: React.ReactNode;
  ink: string;
  muted: string;
  serifFontFamily?: string;
  style?: StyleProp<ViewStyle>;
};

export function PageDateTitle({
  dateLabel,
  weekdayLabel,
  subLabel,
  sub,
  trailing,
  ink,
  muted,
  serifFontFamily,
  style,
}: PageDateTitleProps) {
  const subNode =
    sub ??
    (subLabel ? (
      <Text style={[styles.dateSub, { color: muted }]} maxFontSizeMultiplier={1.35}>
        {subLabel}
      </Text>
    ) : null);

  return (
    <View style={[styles.dateTitle, trailing ? styles.dateTitleWithTrailing : null, style]}>
      <View style={styles.dateTitleLeft}>
        <View style={styles.dateTitleRow}>
          <Text
            style={[styles.dateBig, { color: ink, fontFamily: serifFontFamily }]}
            maxFontSizeMultiplier={1.35}
            numberOfLines={1}>
            {dateLabel}
          </Text>
          {weekdayLabel ? (
            <Text style={[styles.dateWeekday, { color: muted }]} maxFontSizeMultiplier={1.35} numberOfLines={1}>
              {weekdayLabel}
            </Text>
          ) : null}
        </View>
        {subNode}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dateTitle: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 2,
    marginTop: 6,
    marginBottom: 10,
  },
  dateTitleWithTrailing: {
    alignItems: 'flex-start',
    marginTop: 0,
  },
  dateTitleLeft: { flex: 1, minWidth: 0 },
  dateTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  dateBig: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  dateWeekday: {
    fontSize: 14,
    fontWeight: '600',
  },
  dateSub: {
    fontSize: 11,
    marginTop: 3,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 2,
  },
});
