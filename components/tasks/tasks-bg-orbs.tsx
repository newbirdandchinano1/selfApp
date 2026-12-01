import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';

export type TasksBgOrbsProps = {
  primary: string;
  bgFloatAnim: Animated.Value;
};

/** 任务页背景装饰光斑（纯展示）。 */
export function TasksBgOrbs({ primary, bgFloatAnim }: TasksBgOrbsProps) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.bgOrb,
          styles.bgOrbTop,
          {
            backgroundColor: `${primary}18`,
            transform: [
              {
                translateY: bgFloatAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -8],
                }),
              },
              {
                translateX: bgFloatAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 10],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.bgOrb,
          styles.bgOrbBottom,
          {
            backgroundColor: `${primary}16`,
            transform: [
              {
                translateY: bgFloatAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 10],
                }),
              },
              {
                translateX: bgFloatAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -8],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bgOrb: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 999,
  },
  bgOrbTop: {
    top: 20,
    right: -52,
  },
  bgOrbBottom: {
    top: 440,
    left: -74,
  },
});
