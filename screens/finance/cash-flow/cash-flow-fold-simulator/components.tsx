/** FoldSlider / SimForecastBars（7.C.2） */
import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';
import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import Reanimated from 'react-native-reanimated';
import { clamp } from './helpers';
import { styles } from './styles';

export function FoldSlider({
  value,
  min,
  max,
  onChange,
  trackColor,
  fillColor,
  thumbBorder,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  trackColor: string;
  fillColor: string;
  thumbBorder: string;
}) {
  const widthSv = useRef(1);
  const setFromX = useCallback(
    (x: number, width: number) => {
      if (width <= 0) return;
      const ratio = clamp(x / width, 0, 1);
      const raw = min + ratio * (max - min);
      onChange(Math.round(raw));
    },
    [max, min, onChange],
  );

  const pan = Gesture.Pan()
    .onBegin((e) => {
      runOnJS(setFromX)(e.x, widthSv.current);
    })
    .onUpdate((e) => {
      runOnJS(setFromX)(e.x, widthSv.current);
    });
  const tap = Gesture.Tap().onEnd((e) => {
    runOnJS(setFromX)(e.x, widthSv.current);
  });
  const gesture = Gesture.Simultaneous(pan, tap);
  const ratio = max > min ? clamp((value - min) / (max - min), 0, 1) : 0;

  return (
    <GestureDetector gesture={gesture}>
      <Reanimated.View
        style={styles.sliderHit}
        onLayout={(e) => {
          widthSv.current = Math.max(1, e.nativeEvent.layout.width);
        }}>
        <View style={[styles.sliderTrack, { backgroundColor: trackColor }]}>
          <View style={[styles.sliderFill, { width: `${ratio * 100}%`, backgroundColor: fillColor }]} />
          <View
            style={[
              styles.sliderThumb,
              {
                left: `${ratio * 100}%`,
                borderColor: thumbBorder,
              },
            ]}
          />
        </View>
      </Reanimated.View>
    </GestureDetector>
  );
}

/** 8 组双柱：不买房 vs 情景，错峰 35ms × 580ms */
export function SimForecastBars({
  baseStart,
  simStart,
  animate,
}: {
  baseStart: number;
  simStart: number;
  animate: boolean;
}) {
  const { ff, isDark, fonts } = useFinanceFoldTheme();
  const baseEnd = Math.min(0.98, baseStart + Math.max(0.1, (1 - baseStart) * 0.55));
  const simEnd = Math.min(0.98, simStart + Math.max(0.06, (1 - simStart) * 0.35));

  const pairs = useMemo(() => {
    return Array.from({ length: 8 }, (_, i) => {
      const t = i / 7;
      return {
        base: baseStart + (baseEnd - baseStart) * t,
        sim: simStart + (simEnd - simStart) * t,
        delay: i * 35,
      };
    });
  }, [baseEnd, baseStart, simEnd, simStart]);

  const heights = useRef(pairs.map(() => new Animated.Value(animate ? 0 : 1))).current;

  useEffect(() => {
    if (!animate) {
      heights.forEach((h) => h.setValue(1));
      return;
    }
    heights.forEach((h) => h.setValue(0));
    const anims = pairs.map((p, i) =>
      Animated.timing(heights[i]!, {
        toValue: 1,
        duration: 580,
        delay: 120 + p.delay,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: false,
      }),
    );
    const batch = Animated.parallel(anims);
    batch.start();
    return () => batch.stop();
  }, [animate, heights, pairs]);

  const barBase = isDark ? ff.sage : '#779887';
  const barSim = isDark ? ff.clay : '#C8785C';
  const mono = fonts.mono;

  return (
    <View>
      <View style={styles.barsRow}>
        {pairs.map((p, i) => (
          <View key={i} style={styles.barPair}>
            <Animated.View
              style={[
                styles.bar,
                {
                  backgroundColor: barBase,
                  height: heights[i]!.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.max(8, p.base * 78)],
                  }),
                },
              ]}
            />
            <Animated.View
              style={[
                styles.bar,
                {
                  backgroundColor: barSim,
                  height: heights[i]!.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.max(5, p.sim * 78)],
                  }),
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.barX}>
        {['现在', '6 月', '12 月', '18 月', '24 月'].map((l) => (
          <Text key={l} style={[styles.barXLabel, { color: ff.faint, fontFamily: mono }]}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}
