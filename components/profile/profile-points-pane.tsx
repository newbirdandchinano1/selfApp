/**
 * 我的页 · 积分兑换卡（1.E.1）：当前积分、本周收支、去心愿板入口。纯展示。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { FoldCountUpText } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import { useWeatherAwareFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { formatPoints } from '@/lib/reward-points';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFoldTheme } from '@/hooks/use-fold-theme';

export type ProfilePointsPaneProps = {
  pointsBalance: number;
  redeemableCount: number;
  weekEarned: number;
  weekSpent: number;
  wishLine: string;
  animate: boolean;
  onOpenWishBoard: () => void;
};

export function ProfilePointsPane({
  pointsBalance,
  redeemableCount,
  weekEarned,
  weekSpent,
  wishLine,
  animate,
  onOpenWishBoard,
}: ProfilePointsPaneProps) {
  const { fold, atmosphereActive, isDark } = useWeatherAwareFoldTheme();

  const pointsShellBg = atmosphereActive
    ? isDark
      ? fold.summaryBg
      : fold.card
    : fold.summaryBg;
  const pointsOnCream = atmosphereActive && !isDark;
  const pointsBalColor = pointsOnCream ? fold.ink : fold.badgeText;
  const pointsLabColor = pointsOnCream ? fold.muted : fold.summaryMuted;
  const pointsHintTextColor = pointsOnCream ? fold.ink2 : '#E4D6BB';
  const pointsWeekColor = pointsOnCream ? fold.muted : '#A9BFB3';
  const pointsCtaTextColor = pointsOnCream ? fold.pine : '#F2E5CC';
  const pointsHintBg = pointsOnCream ? fold.paper2 : 'rgba(255,255,255,0.07)';
  const pointsHintBorder = pointsOnCream ? fold.line : 'rgba(255,255,255,0.1)';
  const pointsCtaBg = pointsOnCream ? fold.sage2 : 'rgba(255,255,255,0.1)';
  const pointsCtaBorder = pointsOnCream ? fold.line : 'rgba(255,255,255,0.16)';
  const pointsBorder = atmosphereActive ? fold.line : '#2A4A3E';

  return (
    <>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionKicker, { color: fold.muted }]}>激励与心愿</Text>
        <Text style={[styles.sectionHint, { color: fold.faint }]}>积分兑换想要的生活</Text>
      </View>
      <Pressable
        onPress={onOpenWishBoard}
        accessibilityRole="button"
        accessibilityLabel={`当前积分 ${formatPoints(pointsBalance)}，打开心愿板`}
        style={({ pressed }) => [
          styles.pointsCard,
          {
            backgroundColor: pointsShellBg,
            borderColor: pointsBorder,
            opacity: pressed ? 0.94 : 1,
            transform: [{ scale: pressed ? 0.985 : 1 }],
          },
        ]}>
        <View style={styles.pointsDecor} pointerEvents="none" />
        <View style={styles.pcTop}>
          <FoldCountUpText
            value={pointsBalance}
            animate={animate}
            duration={760}
            formatter={(n) => formatPoints(Math.round(n))}
            textStyle={[styles.pcBal, { color: pointsBalColor, fontFamily: foldFonts.mono }]}
          />
          <Text style={[styles.pcLab, { color: pointsLabColor }]}>当前积分</Text>
          {redeemableCount > 0 ? (
            <View style={[styles.tagAmber, { marginLeft: 'auto', backgroundColor: fold.badgeBg, borderColor: fold.badgeBorder }]}>
              <Text style={[styles.tagAmberText, { color: fold.badgeText }]}>可兑换 {redeemableCount}</Text>
            </View>
          ) : null}
        </View>
        <View style={[styles.pcHint, { backgroundColor: pointsHintBg, borderColor: pointsHintBorder }]}>
          <AppIcon name="favorite" size={12} color={fold.amber} />
          <Text style={[styles.pcHintText, { color: pointsHintTextColor }]} numberOfLines={2}>
            {wishLine}
          </Text>
        </View>
        <View style={styles.pcFoot}>
          <Text style={[styles.pcWeek, { color: pointsWeekColor }]}>
            本周{' '}
            <Text style={{ color: pointsOnCream ? fold.pine : '#9FD3B4', fontWeight: '700' }}>
              +{formatPoints(weekEarned)}
            </Text>
            {' / '}
            <Text style={{ color: pointsOnCream ? fold.clay : '#E9A08A', fontWeight: '700' }}>
              -{formatPoints(weekSpent)}
            </Text>
          </Text>
          <View style={[styles.pcCta, { backgroundColor: pointsCtaBg, borderColor: pointsCtaBorder }]}>
            <Text style={[styles.pcCtaText, { color: pointsCtaTextColor }]}>去心愿板</Text>
            <AppIcon name="chevron-right" size={12} color={pointsCtaTextColor} />
          </View>
        </View>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 10,
    marginBottom: -2,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  sectionHint: {
    fontSize: 10,
    fontWeight: '500',
  },
  pointsCard: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  pointsDecor: {
    position: 'absolute',
    right: -44,
    top: -64,
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(241,190,120,0.16)',
  },
  pcTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    zIndex: 1,
  },
  pcBal: {
    fontSize: 31,
    fontWeight: '700',
    lineHeight: 34,
  },
  pcLab: {
    fontSize: 10,
    letterSpacing: 1,
    paddingBottom: 4,
  },
  tagAmber: {
    height: 19,
    paddingHorizontal: 7,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagAmberText: { fontSize: 10, fontWeight: '700' },
  pcHint: {
    marginTop: 7,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 1,
  },
  pcHintText: {
    flex: 1,
    fontSize: 11,
  },
  pcFoot: {
    marginTop: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  pcWeek: { fontSize: 11 },
  pcCta: {
    height: 25,
    paddingHorizontal: 9,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  pcCtaText: { fontSize: 11, fontWeight: '700' },
});
