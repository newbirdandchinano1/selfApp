/**
 * 菜谱模块色（4.A.2 自 lib/recipe-theme 下沉）。
 * 直接消费健康页令牌；菜谱挂在健康域下。
 */
import { HEALTH_HOME_DARK, HEALTH_HOME_LIGHT } from '@/constants/health-home-theme';
import { PaletteDark, PaletteLight } from '@/constants/design-tokens';

export type RecipePalette = {
  bg: string;
  text: string;
  textSecondary: string;
  outline: string;
  outlineMuted: string;
  primary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  border: string;
  card: string;
  header: string;
  inputBg: string;
  placeholderBg: string;
  danger: string;
  overlay: string;
  isDark: boolean;
};

export function getRecipePalette(
  colorScheme: 'light' | 'dark' | null | undefined,
): RecipePalette {
  const isDark = (colorScheme ?? 'light') === 'dark';
  const h = isDark ? HEALTH_HOME_DARK : HEALTH_HOME_LIGHT;
  const p = isDark ? PaletteDark : PaletteLight;

  return {
    bg: h.paper,
    text: h.ink,
    textSecondary: h.inkSoft,
    outline: h.inkSoft,
    outlineMuted: h.muted,
    primary: h.pine,
    // 选中底：sageSoft，比 track 更实，筛选/入篮状态清楚
    primarySoft: h.sageSoft,
    accent: h.sage,
    accentSoft: isDark ? h.sageSoft : 'rgba(127,166,149,0.28)',
    border: h.lineStrong,
    card: h.card,
    header: isDark ? h.paper : 'rgba(245,243,232,0.94)',
    inputBg: h.cardMuted,
    placeholderBg: h.track,
    danger: isDark ? p.dangerSoft : '#b91c1c',
    overlay: p.overlay,
    isDark,
  };
}
