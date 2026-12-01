/**
 * useWishBoardRedeemedScreen（2.G.7）：无 JSX。
 */
import { formatWishBoxPoints, type WishBoxPalette, type WishBoxShadowSet } from '@/constants/wish-box-ui';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { resolveWishBoardIconOption } from '@/lib/constants/wish-board-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);
function paramText(raw: string | string[] | undefined, fallback = ''): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}
function paramNumber(raw: string | string[] | undefined, fallback = 0): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** 设计稿：10-20 21:08 */
/** 设计稿：10-20 21:08 */
function formatNowAt(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}
const CONFETTI = [{
  emoji: '✨',
  left: 36,
  top: 118,
  size: 18
}, {
  emoji: '🎉',
  right: 30,
  top: 84,
  size: 18
}, {
  emoji: '⭐',
  left: 22,
  top: 286,
  size: 19
}, {
  emoji: '💫',
  right: 18,
  top: 330,
  size: 18
}, {
  emoji: '🎊',
  left: 88,
  top: 56,
  size: 13
}, {
  emoji: '✨',
  right: 96,
  top: 236,
  size: 12
}] as const;
function makeStyles(c: WishBoxPalette, shadows: WishBoxShadowSet) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: c.successBg
    },
    scroll: {
      flexGrow: 1
    },
    hero: {
      alignItems: 'center',
      position: 'relative',
      paddingHorizontal: 18
    },
    confetti: {
      position: 'absolute'
    },
    pill: {
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 99,
      paddingVertical: 7,
      paddingHorizontal: 16,
      marginTop: 2,
      ...shadows.soft
    },
    pillText: {
      fontSize: 12,
      fontWeight: '800',
      color: c.pri,
      letterSpacing: 0.6
    },
    ringWrap: {
      width: 120,
      height: 120,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 26,
      marginBottom: 20
    },
    ringDashed: {
      position: 'absolute',
      width: 146,
      height: 146,
      borderRadius: 73,
      borderWidth: 2.5,
      borderStyle: 'dashed',
      borderColor: 'rgba(63,161,132,0.45)'
    },
    okRing: {
      width: 120,
      height: 120,
      borderRadius: 60,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      shadowColor: '#2F8A6C',
      shadowOffset: {
        width: 0,
        height: 14
      },
      shadowOpacity: 0.4,
      shadowRadius: 18,
      elevation: 10
    },
    heading: {
      fontSize: 30,
      fontWeight: '800',
      color: c.ink,
      letterSpacing: 1,
      textAlign: 'center'
    },
    subtitle: {
      marginTop: 6,
      fontSize: 14,
      fontWeight: '600',
      color: c.ink2,
      textAlign: 'center',
      lineHeight: 22
    },
    receipt: {
      alignSelf: 'stretch',
      backgroundColor: c.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.line,
      paddingVertical: 8,
      paddingHorizontal: 18,
      marginTop: 22,
      ...shadows.card
    },
    receiptRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 8,
      gap: 10
    },
    receiptRowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.divider,
      borderStyle: 'dashed'
    },
    receiptLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: c.ink2
    },
    receiptValue: {
      fontSize: 13.5,
      fontWeight: '800',
      color: c.ink,
      fontVariant: ['tabular-nums']
    },
    note: {
      marginTop: 14,
      fontSize: 11,
      fontWeight: '600',
      lineHeight: 18,
      color: c.muted,
      textAlign: 'center'
    },
    cta: {
      paddingHorizontal: 20,
      paddingTop: 10,
      gap: 10
    },
    primaryBtn: {
      height: 54,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden'
    },
    primaryText: {
      fontSize: 16,
      fontWeight: '800',
      color: '#fff',
      letterSpacing: 1
    },
    ghostBtn: {
      height: 52,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.card,
      borderWidth: 1.5,
      borderColor: c.line
    },
    ghostText: {
      fontSize: 16,
      fontWeight: '800',
      color: c.ink,
      letterSpacing: 1
    }
  });
}

export type WishBoardRedeemedScreenModel = Record<string, any>;

export function useWishBoardRedeemedScreen(): WishBoardRedeemedScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  c
} = useWishBoxTheme();
const styles = useWishStyles(makeStyles);
const params = useLocalSearchParams<{
  title?: string;
  icon?: string;
  cost?: string;
  balance?: string;
  times?: string;
  type?: string;
}>();
const title = paramText(params.title, '心愿');
const icon = resolveWishBoardIconOption(paramText(params.icon, ''));
const cost = Math.abs(paramNumber(params.cost));
const balance = Math.max(0, paramNumber(params.balance));
const times = Math.max(1, Math.round(paramNumber(params.times, 1)));
const wishType = paramText(params.type, 'once') === 'repeat' ? 'repeat' : 'once';
const [timeText] = useState(() => formatNowAt());
const {
  enabled: reduceMotion,
  ready: motionReady
} = useReducedMotionState();
const animate = motionReady && !reduceMotion;

  return {
    animate,
    balance,
    c,
    cost,
    icon,
    insets,
    motionReady,
    params,
    reduceMotion,
    router,
    timeText,
    times,
    title,
    wishType,
  };
}
