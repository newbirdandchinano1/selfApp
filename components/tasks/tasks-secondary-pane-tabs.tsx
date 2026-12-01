import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { TaskFoldMotion, taskFoldFonts, type TaskFoldPalette } from '@/constants/task-fold-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

export type TasksSecondaryPaneKey = 'habits' | 'todos' | 'projects';

export type TasksSecondaryPaneTab = {
  key: TasksSecondaryPaneKey;
  label: string;
  count: number;
  a11y: string;
};

export type TasksSecondaryPaneTabsProps = {
  tf: TaskFoldPalette;
  isDark: boolean;
  value: TasksSecondaryPaneKey;
  tabs: readonly TasksSecondaryPaneTab[];
  onChange: (key: TasksSecondaryPaneKey) => void;
  maxFontScale?: number;
};

/** 项目 / 待办 / 小习惯 三档分段切换（含滑块动画）。 */
export function TasksSecondaryPaneTabs({
  tf,
  isDark,
  value,
  tabs,
  onChange,
  maxFontScale = 1.35,
}: TasksSecondaryPaneTabsProps) {
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const paneInd = React.useRef(
    new Animated.Value(value === 'projects' ? 0 : value === 'todos' ? 1 : 2),
  ).current;
  const [paneTrackW, setPaneTrackW] = React.useState(0);
  const paneSlotW = paneTrackW > 0 ? (paneTrackW - 4) / 3 : 0;
  const paneIndTranslateX = paneInd.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, paneSlotW, paneSlotW * 2],
  });

  React.useEffect(() => {
    const idx = value === 'projects' ? 0 : value === 'todos' ? 1 : 2;
    if (reduceMotion || !motionReady) {
      paneInd.setValue(idx);
      return;
    }
    const anim = Animated.timing(paneInd, {
      toValue: idx,
      duration: TaskFoldMotion.paneInd,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [motionReady, paneInd, reduceMotion, value]);

  return (
    <View
      style={[
        styles.secondaryTabTrack,
        {
          backgroundColor: tf.track,
          borderColor: 'transparent',
        },
      ]}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        setPaneTrackW((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
      }}
      accessibilityRole="tablist">
      {paneSlotW > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.secondaryTabInd,
            {
              width: paneSlotW,
              backgroundColor: tf.cream,
              transform: [{ translateX: paneIndTranslateX }],
            },
          ]}
        />
      ) : null}
      {tabs.map((tab) => {
        const on = value === tab.key;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tab.a11y}
            style={({ pressed }) => [styles.secondaryTabItem, pressed && { opacity: 0.9 }]}>
            <Text
              style={[styles.secondaryTabLabel, { color: on ? tf.pond : tf.muted }]}
              maxFontSizeMultiplier={maxFontScale}
              numberOfLines={1}>
              {tab.label}
            </Text>
            <View
              style={[
                styles.secondaryTabCount,
                { backgroundColor: on ? tf.lily2 : isDark ? tf.paper3 : '#DCE5D2' },
              ]}>
              <Text
                style={[
                  styles.secondaryTabMeta,
                  { color: on ? tf.frog : '#53704E', fontFamily: taskFoldFonts.mono },
                ]}
                maxFontSizeMultiplier={maxFontScale}
                numberOfLines={1}>
                {tab.count}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  secondaryTabTrack: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'stretch',
    height: 32,
    padding: 2,
    borderRadius: 9,
    borderWidth: 0,
    overflow: 'hidden',
  },
  secondaryTabInd: {
    position: 'absolute',
    left: 2,
    top: 2,
    height: 28,
    borderRadius: 7,
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  secondaryTabItem: {
    flex: 1,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 28,
    paddingHorizontal: 4,
    borderRadius: 7,
    borderWidth: 0,
    borderColor: 'transparent',
  },
  secondaryTabLabel: { fontSize: 12, fontWeight: '700' },
  secondaryTabCount: {
    borderRadius: 4,
    paddingHorizontal: 4,
    minWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryTabMeta: {
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
});
