/**
 * 首页浮动层：快捷飞字 / 解析 toast / 记录 FAB（纯展示壳）。
 */
import { Radius, Shadows, Spacing } from '@/constants/design-tokens';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const FLOATING_CTA_SIZE = 62;
const FLOATING_CTA_MARGIN = 12;

export type HomeFloatingChromeProps = {
  hh: HealthHomePalette;
  bottomInset: number;
  motionReduced: boolean;
  intakeParseLocked: boolean;
  parseToastLabel: string;
  parseElapsedLabel: string;
  quickFloatChip: { left: number; top: number; label: string } | null;
  quickFloatAnim: Animated.Value;
  ctaCombinedScale: Animated.AnimatedMultiplication | Animated.Value | Animated.AnimatedInterpolation<number>;
  ctaPressAnim: Animated.Value;
  onPressCta: () => void;
  onLockedCta: () => void;
};

export function HomeFloatingChrome({
  hh,
  bottomInset,
  motionReduced,
  intakeParseLocked,
  parseToastLabel,
  parseElapsedLabel,
  quickFloatChip,
  quickFloatAnim,
  ctaCombinedScale,
  ctaPressAnim,
  onPressCta,
  onLockedCta,
}: HomeFloatingChromeProps) {
  return (
    <>
      {quickFloatChip ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.quickFloatChip,
            {
              left: quickFloatChip.left,
              top: quickFloatChip.top,
              opacity: quickFloatAnim.interpolate({
                inputRange: [0, 0.25, 1],
                outputRange: [0, 1, 0],
              }),
              transform: [
                { translateX: -28 },
                {
                  translateY: quickFloatAnim.interpolate({
                    inputRange: [0, 0.25, 1],
                    outputRange: [4, -4, -42],
                  }),
                },
                {
                  scale: quickFloatAnim.interpolate({
                    inputRange: [0, 0.25, 1],
                    outputRange: [0.9, 1, 0.96],
                  }),
                },
              ],
            },
          ]}>
          <Text style={styles.quickFloatChipText}>{quickFloatChip.label}</Text>
        </Animated.View>
      ) : null}

      {intakeParseLocked ? (
        <View
          pointerEvents="none"
          style={[
            styles.parseToastBar,
            {
              backgroundColor: hh.pine,
              bottom: bottomInset + 78,
              shadowColor: hh.shadow,
            },
          ]}>
          <MaterialIcons name="auto-awesome" size={16} color={hh.amber} />
          <Text style={[styles.parseToastText, { color: hh.onPine }]} numberOfLines={1}>
            {parseToastLabel}
          </Text>
          <Text style={[styles.parseToastTimer, { color: hh.amber }]}>{parseElapsedLabel}</Text>
        </View>
      ) : null}

      <Animated.View
        style={[
          styles.floatingCtaWrap,
          {
            right: FLOATING_CTA_MARGIN,
            bottom: bottomInset + 8,
            transform: [{ scale: ctaCombinedScale as Animated.Value }],
          },
        ]}>
        <TouchableOpacity
          style={[
            styles.floatingCtaBtn,
            {
              backgroundColor: hh.pine,
              shadowColor: hh.shadow,
              opacity: intakeParseLocked ? 0.42 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="记录新摄入"
          onPress={() => {
            if (intakeParseLocked) {
              onLockedCta();
              return;
            }
            onPressCta();
          }}
          onPressIn={() => {
            if (motionReduced) {
              ctaPressAnim.setValue(1);
              return;
            }
            Animated.spring(ctaPressAnim, {
              toValue: 0.965,
              speed: 30,
              bounciness: 0,
              useNativeDriver: true,
            }).start();
          }}
          onPressOut={() => {
            if (motionReduced) {
              ctaPressAnim.setValue(1);
              return;
            }
            Animated.spring(ctaPressAnim, {
              toValue: 1,
              speed: 24,
              bounciness: 6,
              useNativeDriver: true,
            }).start();
          }}
          activeOpacity={0.9}>
          <MaterialIcons name="add" size={30} color={hh.onPine} />
          <View style={[styles.floatingCtaDot, { backgroundColor: hh.amber }]} />
        </TouchableOpacity>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  quickFloatChip: {
    position: 'absolute',
    zIndex: 80,
    elevation: 80,
    backgroundColor: '#2F5A4C',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    shadowColor: '#23443A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
  },
  quickFloatChipText: {
    color: '#F7F0E2',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  parseToastBar: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md + 64,
    zIndex: 20,
    minHeight: 44,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  parseToastText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  parseToastTimer: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  floatingCtaWrap: {
    position: 'absolute',
    zIndex: 60,
  },
  floatingCtaBtn: {
    width: FLOATING_CTA_SIZE,
    height: FLOATING_CTA_SIZE,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.composer,
  },
  floatingCtaDot: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
