/**
 * 我的页 · 身份头（1.E.1）：头像呼吸环、昵称、资料进度、编辑入口；
 * 可与身体资料栏合并为一卡（children 接在头像行下方）。纯展示。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { getMinTouchTarget } from '@/constants/design-tokens';
import { foldFonts } from '@/constants/review-fold-theme';
import { useWeatherAwareFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import React, { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

const MIN_TOUCH = getMinTouchTarget(Platform.OS);

function monogramFromName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '我';
  return trimmed.slice(0, 1);
}

/** 头像呼吸光环（设计稿 avatarGlow） */
function BreathingAvatar({ label, animate }: { label: string; animate: boolean }) {
  const { fold } = useWeatherAwareFoldTheme();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animate) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animate, pulse]);

  const glowScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.42] });

  return (
    <View style={styles.avatarWrap}>
      {animate ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.avatarGlow,
            {
              backgroundColor: fold.sage,
              opacity: glowOpacity,
              transform: [{ scale: glowScale }],
            },
          ]}
        />
      ) : null}
      <View style={[styles.avatar, { backgroundColor: fold.pineButton }]}>
        <Text style={[styles.avatarGlyph, { color: fold.onPineButton, fontFamily: foldFonts.serif }]}>
          {label}
        </Text>
      </View>
      <View style={[styles.avatarDot, { backgroundColor: fold.sage, borderColor: fold.paper }]} />
    </View>
  );
}

export type ProfileHeroPaneProps = {
  displayName: string;
  hasRealName: boolean;
  completenessPercent: number;
  filledCount: number;
  totalCount: number;
  zodiacLabel?: string | null;
  animate: boolean;
  toolBtnBg?: string;
  onEdit: () => void;
  /** 合并进本卡的下半区（如身体资料） */
  children?: ReactNode;
};

export function ProfileHeroPane({
  displayName,
  hasRealName,
  completenessPercent,
  filledCount,
  totalCount,
  zodiacLabel,
  animate,
  toolBtnBg,
  onEdit,
  children,
}: ProfileHeroPaneProps) {
  const { fold, isDark } = useWeatherAwareFoldTheme();
  const idleBg = toolBtnBg ?? (isDark ? fold.cardSoft : 'rgba(255,252,245,0.62)');
  const hasBody = children != null;

  const heroRow = (
    <View style={[styles.hero, hasBody && styles.heroInCard]}>
      <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel="编辑资料">
        <BreathingAvatar
          label={monogramFromName(hasRealName ? displayName : '我')}
          animate={animate}
        />
      </Pressable>
      <Pressable style={styles.heroTxt} onPress={onEdit} accessibilityRole="button">
        <Text
          style={[styles.heroName, { color: fold.ink, fontFamily: foldFonts.serif }]}
          numberOfLines={1}>
          {displayName}
        </Text>
        <View style={styles.heroSubRow}>
          <View style={[styles.tagGreen, { backgroundColor: fold.sage2 }]}>
            <Text style={[styles.tagGreenText, { color: fold.pine2 }]}>
              资料 {completenessPercent}%
            </Text>
          </View>
          <Text style={[styles.heroMeta, { color: fold.muted }]} numberOfLines={1}>
            已完善 {filledCount} / {totalCount}
            {zodiacLabel ? ` · ${zodiacLabel}` : ''}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel="编辑"
        style={({ pressed }) => [
          styles.pillBtn,
          {
            borderColor: fold.line2,
            backgroundColor: pressed ? fold.paper2 : idleBg,
            minHeight: Math.max(28, MIN_TOUCH * 0.7),
          },
        ]}>
        <AppIcon name="edit" size={12} color={fold.ink2} />
        <Text style={[styles.pillBtnText, { color: fold.ink2 }]}>编辑</Text>
      </Pressable>
    </View>
  );

  if (!hasBody) return heroRow;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: fold.card,
          borderColor: fold.line,
        },
      ]}>
      {heroRow}
      <View style={[styles.divider, { backgroundColor: fold.line }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 11,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  heroInCard: {
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 10,
  },
  avatarWrap: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGlow: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 18,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGlyph: {
    fontSize: 20,
    fontWeight: '600',
  },
  avatarDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
  },
  heroTxt: { flex: 1, minWidth: 0 },
  heroName: { fontSize: 20, fontWeight: '600' },
  heroSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  heroMeta: { fontSize: 11, flexShrink: 1 },
  tagGreen: {
    height: 19,
    paddingHorizontal: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagGreenText: { fontSize: 10, fontWeight: '700' },
  pillBtn: {
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pillBtnText: { fontSize: 11, fontWeight: '700' },
});
