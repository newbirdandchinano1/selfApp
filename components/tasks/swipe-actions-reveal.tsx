import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

export type SwipeActionsRevealProps = {
  progress: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * 侧滑操作条：随 progress 显隐。合上时 opacity=0，玻璃半透明行面也不会透出红/灰钮。
 */
export function SwipeActionsReveal({ progress, style, children }: SwipeActionsRevealProps) {
  const animatedStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return { opacity: p <= 0.02 ? 0 : Math.min(1, (p - 0.02) / 0.28) };
  });
  return <Reanimated.View style={[style, animatedStyle]}>{children}</Reanimated.View>;
}
