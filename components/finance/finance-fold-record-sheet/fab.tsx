import { useFoldMotionGate } from '@/hooks/fold-motion';
import type { FinanceFoldPalette } from '@/constants/finance-fold-theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { styles } from './styles';

/** 记一笔 FAB：3.4s 呼吸 + 3.6s 扫光 */
export function FinanceFoldRecordFab({
  ff,
  bottom,
  disabled,
  busy,
  isDark = false,
  onPress,
  onLongPress,
  style,
}: {
  ff: FinanceFoldPalette;
  bottom: number | Animated.Value | Animated.AnimatedInterpolation<number>;
  disabled?: boolean;
  busy?: boolean;
  isDark?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { animate, motionReduced } = useFoldMotionGate();
  const breath = React.useRef(new Animated.Value(1)).current;
  const shimmer = React.useRef(new Animated.Value(0)).current;
  const fabBg = isDark ? '#2F5646' : ff.pine;
  const fabFg = isDark ? '#F7F2E7' : ff.onPine;
  const fabBorder = isDark ? 'rgba(169,199,185,0.32)' : 'rgba(255,255,255,0.09)';
  const fabPlusBg = isDark ? 'rgba(247,242,231,0.14)' : 'rgba(255,255,255,0.12)';
  const fabShimmerBg = isDark ? 'rgba(247,242,231,0.12)' : 'rgba(255,255,255,0.14)';
  const fabShadow = isDark ? '#000000' : ff.shadow;

  React.useEffect(() => {
    if (!animate || motionReduced) {
      breath.setValue(1);
      shimmer.setValue(0);
      return;
    }
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1.035,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 1,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(1200),
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    breathLoop.start();
    shimmerLoop.start();
    return () => {
      breathLoop.stop();
      shimmerLoop.stop();
    };
  }, [animate, breath, motionReduced, shimmer]);

  const shimmerX = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 140],
  });

  // bottom 走 JS driver；scale/shimmer 走 native driver —— 必须拆成两层，否则同节点混用会崩
  return (
    <Animated.View style={[styles.fabWrap, { bottom }, style]}>
      <Animated.View style={{ opacity: disabled ? 0.78 : 1, transform: [{ scale: breath }] }}>
        <Pressable
          onPress={onPress}
          onLongPress={onLongPress}
          delayLongPress={380}
          disabled={busy}
          style={({ pressed }) => [
            styles.fab,
            {
              backgroundColor: fabBg,
              borderColor: fabBorder,
              shadowColor: fabShadow,
              shadowOpacity: isDark ? 0.45 : 0.28,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="记一笔"
          accessibilityHint="长按可从相册识图记账">
          <Animated.View
            pointerEvents="none"
            style={[
              styles.fabShimmer,
              {
                backgroundColor: fabShimmerBg,
                transform: [{ translateX: shimmerX }, { skewX: '-18deg' }],
              },
            ]}
          />
          <View style={[styles.fabPlus, { backgroundColor: fabPlusBg }]}>
            {busy ? (
              <ActivityIndicator size="small" color={fabFg} />
            ) : (
              <MaterialIcons name="add" size={18} color={fabFg} />
            )}
          </View>
          <Text style={[styles.fabText, { color: fabFg }]}>记一笔</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}
