/** 编辑资料 · 体重趋势条（纯展示）。 */
import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { editProfileStyles } from './edit-profile-ui';

type WeightSparkProps = {
  heights: number[];
  animate: boolean;
};

export function WeightSpark({ heights = [], animate }: WeightSparkProps) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);
  const barHeights = Array.isArray(heights) ? heights : [];
  const progresses = useRef(barHeights.map(() => new Animated.Value(animate ? 0 : 1))).current;

  useEffect(() => {
    if (!animate) {
      progresses.forEach((p) => p.setValue(1));
      return;
    }
    progresses.forEach((p) => p.setValue(0));
    Animated.stagger(
      35,
      progresses.map((p) =>
        Animated.timing(p, {
          toValue: 1,
          duration: 420,
          easing: FOLD_MOTION_EASE,
          useNativeDriver: false,
        }),
      ),
    ).start();
  }, [animate, barHeights.join(','), progresses]);

  return (
    <View style={styles.sparkRow}>
      {barHeights.map((h, i) => {
        const height = progresses[i]!.interpolate({
          inputRange: [0, 1],
          outputRange: [4, h],
        });
        const isNow = i === barHeights.length - 1;
        return (
          <Animated.View
            key={`spark-${i}`}
            style={[styles.sparkBar, { height, backgroundColor: isNow ? fold.pine : fold.sage2, opacity: isNow ? 1 : 0.85 }]}
          />
        );
      })}
    </View>
  );
}
