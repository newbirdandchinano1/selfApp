import { AgentHeaderEntry } from '@/components/assistant';
import { MessagesHeaderEntry } from '@/components/notifications';
import { PageDateTitle } from '@/components/ui/page-date-title';
import { Spacing } from '@/constants/design-tokens';
import { TaskFoldMotion, taskFoldFonts, type TaskFoldPalette } from '@/constants/task-fold-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { formatPageDateParts } from '@/lib/datetime';
import { formatPoints } from '@/lib/reward-points';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

/** 任务 Tab 顶栏：复盘同款日期标题；右侧积分筹码 + 日历。 */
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
  const insets = useSafeAreaInsets();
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
    <View
      style={[
        styles.pageHeader,
        {
          paddingTop: insets.top,
          borderBottomColor: tf.line,
          backgroundColor: pageBackground,
        },
      ]}>
      <PageDateTitle
        dateLabel={dateLabel}
        weekdayLabel={weekdayLabel}
        ink={tf.pond}
        muted={tf.faint}
        serifFontFamily={taskFoldFonts.serif}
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
        trailing={
          <>
            <AgentHeaderEntry
              color={tf.ink2}
              size={18}
              style={[
                styles.calBtn,
                {
                  backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.7)',
                  borderColor: isDark ? tf.line : 'rgba(216,205,187,0.7)',
                },
              ]}
            />
            <MessagesHeaderEntry
              color={tf.ink2}
              size={18}
              badgeColor={tf.rose}
              badgeBorderColor={pageBackground}
              style={[
                styles.calBtn,
                {
                  backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.7)',
                  borderColor: isDark ? tf.line : 'rgba(216,205,187,0.7)',
                },
              ]}
            />
            <Pressable
              onPress={onOpenWishBoard}
              accessibilityRole="button"
              accessibilityLabel={`当前积分 ${formatPoints(pointsBalance)}，打开心愿板`}
              hitSlop={6}
              style={({ pressed }) => [
                styles.pointsBalanceChip,
                {
                  minHeight: 32,
                  backgroundColor: isDark ? tf.scoreFrom : undefined,
                  borderColor: tf.scoreBorder,
                  opacity: pressed ? 0.82 : 1,
                },
                !isDark && styles.scorechipLight,
              ]}>
              <View style={[styles.scoreCoin, { backgroundColor: tf.sun }]}>
                <Text style={styles.scoreCoinGlyph}>✦</Text>
              </View>
              <View style={styles.scorechipCopy}>
                <Text
                  style={[
                    styles.pointsBalanceValue,
                    { color: tf.scoreInk, fontFamily: taskFoldFonts.mono },
                  ]}
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  numberOfLines={1}>
                  {formatPoints(pointsBalance)}
                </Text>
                <Text style={[styles.scorechipSub, { color: tf.scoreMuted }]}>积分 ›</Text>
              </View>
            </Pressable>
            <Pressable
              onPress={onOpenCalendar}
              accessibilityRole="button"
              accessibilityLabel="任务日历"
              style={({ pressed }) => [
                styles.calBtn,
                {
                  backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.7)',
                  borderColor: isDark ? tf.line : 'rgba(216,205,187,0.7)',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <MaterialIcons name="calendar-today" size={18} color={tf.ink2} />
              <View style={[styles.calBtnDot, { backgroundColor: tf.rose }]} />
            </Pressable>
          </>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pageHeader: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  pointsBalanceChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingLeft: 5,
    paddingRight: 10,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  scorechipLight: {
    backgroundColor: '#F8F0DF',
  },
  scoreCoin: {
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreCoinGlyph: {
    fontSize: 9,
    color: '#6F4A15',
    fontWeight: '700',
  },
  scorechipCopy: {
    minWidth: 0,
  },
  scorechipSub: {
    fontSize: 9,
    fontWeight: '600',
    marginTop: 1,
  },
  pointsBalanceValue: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
    maxWidth: 72,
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
  calBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  calBtnDot: {
    position: 'absolute',
    right: 5,
    top: 4,
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
});
