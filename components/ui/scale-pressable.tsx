import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import React from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export type ScalePressableProps = PressableProps & {
  children: React.ReactNode;
  scaleTo?: number;
  animatedStyle?: StyleProp<ViewStyle>;
};

/** 按压缩放反馈；偏好未就绪时不做缩放，避免第一下先缩后弹。 */
export function ScalePressable({
  children,
  scaleTo = 0.97,
  style,
  animatedStyle,
  onPressIn,
  onPressOut,
  ...rest
}: ScalePressableProps) {
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const motionReduced = reduceMotion || !motionReady;
  const scale = React.useRef(new Animated.Value(1)).current;

  const handlePressIn = React.useCallback(
    (event: Parameters<NonNullable<PressableProps['onPressIn']>>[0]) => {
      if (!motionReduced) {
        Animated.spring(scale, {
          toValue: scaleTo,
          speed: 30,
          bounciness: 4,
          useNativeDriver: true,
        }).start();
      }
      onPressIn?.(event);
    },
    [motionReduced, onPressIn, scale, scaleTo],
  );

  const handlePressOut = React.useCallback(
    (event: Parameters<NonNullable<PressableProps['onPressOut']>>[0]) => {
      if (!motionReduced) {
        Animated.spring(scale, {
          toValue: 1,
          speed: 24,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      }
      onPressOut?.(event);
    },
    [motionReduced, onPressOut, scale],
  );

  return (
    <Animated.View style={[{ transform: [{ scale }] }, animatedStyle]}>
      <Pressable {...rest} style={style} onPressIn={handlePressIn} onPressOut={handlePressOut}>
        {children}
      </Pressable>
    </Animated.View>
  );
}
