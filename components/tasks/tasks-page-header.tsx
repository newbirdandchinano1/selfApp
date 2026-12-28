import { TAB_HEADER_HIT, TabPageHeader } from '@/components/ui/tab-page-header';
import { TaskFoldMotion, taskFoldFonts, type TaskFoldPalette } from '@/constants/task-fold-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { formatPageDateParts } from '@/lib/datetime';
import { formatPoints } from '@/lib/reward-points';
import React from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

const MAX_FONT_SCALE = 1.35;

/** @deprecated 兼容旧拼接；新 UI 用 formatPageDateParts */
export function formatTasksHeaderDate(ymd: string) {
  const { dateLabel, weekdayLabel } = formatPageDateParts(ymd);
  return weekdayLabel ? `${dateLabel} ${weekdayLabel}` : dateLabel;
}

export type TasksPageHeaderProps = {
  tf: TaskFoldPalette;
  isDark: boolean;
  pageBackground: string;
  pointsBalance: number;
  logicalTodayYmd: string;
  dayBoundaryLabel: string;
  onOpenWishBoard: () => void;
  onOpenTaskSettings: () => void;
  onOpenCalendar: () => void;
};

/** 任务 Tab 顶栏：统一 TabPageHeader + 积分筹码。 */
export function TasksPageHeader({
  tf,
  isDark,
  pageBackground,
  pointsBalance,
  logicalTodayYmd,
  dayBoundaryLabel,
  onOpenWishBoard,
  onOpenTaskSettings,
  onOpenCalendar,
}: TasksPageHeaderProps) {
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const livePulse = React.useRef(new Animated.Value(0)).current;
  const { dateLabel, weekdayLabel } = formatPageDateParts(logicalTodayYmd);

  React.useEffect(() => {
    if (reduceMotion || !motionReady) {
      livePulse.setValue(1);
      return;
    }
    livePulse.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, {
          toValue: 1,
          duration: TaskFoldMotion.livePulse / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(livePulse, {
          toValue: 0,
          duration: TaskFoldMotion.livePulse / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      livePulse.stopAnimation();
    };
  }, [livePulse, motionReady, reduceMotion]);

  const livePulseScale = livePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.55],
  });
  const livePulseOpacity = livePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.08],
  });

  return (
    <TabPageHeader
      tab="tasks"
      dateLabel={dateLabel}
      weekdayLabel={weekdayLabel}
      ink={tf.pond}
      muted={tf.faint}
      serifFontFamily={taskFoldFonts.serif}
      pageBackground={pageBackground}
      borderColor={tf.line}
      iconColor={tf.ink2}
      messagesBadgeColor={tf.rose}
      messagesBadgeBorderColor={pageBackground}
      onCalendarPress={onOpenCalendar}
      weatherChipBg="transparent"
      sub={
        <Pressable
          onPress={onOpenTaskSettings}
          accessibilityRole="button"
          accessibilityLabel={`逻辑日设置，当前日界 ${dayBoundaryLabel}`}
          style={styles.daymidSubRow}
          hitSlop={6}>
          <View style={styles.liveDotWrap}>
            <View style={[styles.liveDotCore, { backgroundColor: tf.sun }]} />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.liveDotRing,
                {
                  backgroundColor: tf.sun,
                  opacity: livePulseOpacity,
                  transform: [{ scale: livePulseScale }],
                },
              ]}
            />
          </View>
          <Text style={[styles.daymidSub, { color: tf.faint }]}>
            逻辑日 · {dayBoundaryLabel} 日界 ›
          </Text>
        </Pressable>
      }
      extraTrailing={
        <Pressable
          onPress={onOpenWishBoard}
          accessibilityRole="button"
          accessibilityLabel={`当前积分 ${formatPoints(pointsBalance)}，打开心愿板`}
          hitSlop={6}
          style={({ pressed }) => [
            styles.pointsBalanceChip,
            {
              height: TAB_HEADER_HIT,
              backgroundColor: isDark ? tf.scoreFrom : undefined,
              borderColor: tf.scoreBorder,
              opacity: pressed ? 0.82 : 1,
            },
            !isDark && styles.scorechipLight,
          ]}>
          <View style={[styles.scoreCoin, { backgroundColor: tf.sun }]}>
            <Text style={styles.scoreCoinGlyph}>✦</Text>
          </View>
          <Text
            style={[
              styles.pointsBalanceValue,
              { color: tf.scoreInk, fontFamily: taskFoldFonts.mono },
            ]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            numberOfLines={1}>
            {formatPoints(pointsBalance)}
          </Text>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  pointsBalanceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: TAB_HEADER_HIT,
    paddingLeft: 4,
    paddingRight: 8,
    borderRadius: TAB_HEADER_HIT / 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  scorechipLight: {
    backgroundColor: '#F8F0DF',
  },
  scoreCoin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreCoinGlyph: {
    fontSize: 9,
    color: '#6F4A15',
    fontWeight: '700',
  },
  pointsBalanceValue: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
    maxWidth: 64,
  },
  daymidSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  daymidSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  liveDotWrap: {
    width: 8,
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDotCore: {
    width: 4,
    height: 4,
    borderRadius: 2,
    zIndex: 1,
  },
  liveDotRing: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
