/**
 * useWishBoardRedeemedScreen（2.G.7）：无 JSX。
 */
import { useWishBoxTheme } from '@/hooks/use-wish-box-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { resolveWishBoardIconOption } from '@/lib/constants/wish-board-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
function formatNowAt(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}

export type WishBoardRedeemedScreenModel = Record<string, any>;

export function useWishBoardRedeemedScreen(): WishBoardRedeemedScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c } = useWishBoxTheme();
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
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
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
