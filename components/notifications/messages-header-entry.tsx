/**
 * 一级页右上角消息入口：打开 /messages；未读角标 + 新未读轻抖。
 * 与 AgentHeaderEntry 同级，各 Tab 顶栏 trailing 复用。
 */
import { AppIcon } from '@/components/ui/app-icon';
import {
  formatInboxBadgeCount,
  useNotificationInboxBadges,
} from '@/hooks/use-notification-inbox-badges';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type MessagesHeaderEntryProps = {
  color: string;
  /** 角标底色（默认粘土红，贴近 fold.clay） */
  badgeColor?: string;
  /** 角标描边（贴近页底色） */
  badgeBorderColor?: string;
  /** 外层按钮样式（各页顶栏视觉对齐用） */
  style?: StyleProp<ViewStyle>;
  size?: number;
  accessibilityLabel?: string;
};

const DEFAULT_BADGE = '#C4785A';

export function MessagesHeaderEntry({
  color,
  badgeColor = DEFAULT_BADGE,
  badgeBorderColor = '#fff',
  style,
  size = 18,
  accessibilityLabel,
}: MessagesHeaderEntryProps) {
  const inboxBadges = useNotificationInboxBadges();
  const badgeLabel = formatInboxBadgeCount(inboxBadges.total);
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const bellShake = useRef(new Animated.Value(0)).current;
  const prevBadgeRef = useRef(0);

  useEffect(() => {
    const total = inboxBadges.total;
    if (total > prevBadgeRef.current && motionReady && !reduceMotion) {
      bellShake.setValue(0);
      Animated.sequence([
        Animated.timing(bellShake, {
          toValue: 1,
          duration: 120,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bellShake, {
          toValue: -1,
          duration: 140,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bellShake, {
          toValue: 0,
          duration: 160,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start();
    }
    prevBadgeRef.current = total;
  }, [bellShake, inboxBadges.total, motionReady, reduceMotion]);

  const bellRotate = bellShake.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-8deg', '0deg', '8deg'],
  });

  const label =
    accessibilityLabel ?? (badgeLabel ? `消息，${badgeLabel} 条未读` : '消息');

  return (
    <Animated.View style={{ transform: [{ rotate: bellRotate }] }}>
      <Pressable
        onPress={() => router.push('/messages')}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={6}
        style={({ pressed }) => [styles.hit, style, pressed && styles.pressed]}>
        <AppIcon name="notifications-none" size={size} color={color} />
        {badgeLabel ? (
          <View
            pointerEvents="none"
            style={[
              styles.bellBadge,
              { backgroundColor: badgeColor, borderColor: badgeBorderColor },
            ]}>
            <Text style={styles.bellBadgeText}>{badgeLabel}</Text>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.82,
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
});
