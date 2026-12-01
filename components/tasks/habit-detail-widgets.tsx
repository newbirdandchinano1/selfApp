/**
 * 习惯详情 · 趋势柱 / 热力格动效（1.G.5）。纯展示。
 */
import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { habitDetailStyles as styles } from '@/components/tasks/habit-detail.styles';
import React from 'react';
import { Animated, View } from 'react-native';

/** 设计稿：14 根趋势柱自底部生长 */
export function SparkGrowBar({
  pct,
  hot,
  animate,
  index,
}: {
  pct: number;
  hot: boolean;
  animate: boolean;
  index: number;
}) {
  const progress = React.useRef(new Animated.Value(animate ? 0 : 1)).current;
  React.useEffect(() => {
    if (!animate) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 520,
      delay: 80 + index * 28,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, index, progress]);
  const height = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', `${Math.max(6, pct)}%`],
  });
  return (
    <View style={styles.sparkCol}>
      <Animated.View
        style={[
          styles.sparkBar,
          {
            height,
            backgroundColor: hot ? '#D6974B' : '#8FAE76',
          },
        ]}
      />
    </View>
  );
}

/** 设计稿：月历格按周错峰淡入 */
export function HeatCellFade({
  animate,
  weekIndex,
  dayIndex,
  children,
  style,
}: {
  animate: boolean;
  weekIndex: number;
  dayIndex: number;
  children: React.ReactNode;
  style?: object;
}) {
  const progress = React.useRef(new Animated.Value(animate ? 0 : 1)).current;
  React.useEffect(() => {
    if (!animate) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 360,
      delay: weekIndex * 48 + dayIndex * 10,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, dayIndex, progress, weekIndex]);
  return <Animated.View style={[style, { opacity: progress }]}>{children}</Animated.View>;
}
