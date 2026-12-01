/**
 * 健康首页视觉令牌 — 对齐 `health-screens` 设计稿：奶油纸底、松墨绿、营养素分色。
 * 亦为 App 品牌色基准（全局 Palette / 菜谱模块同源）；财务等折页可另用 fold 令牌。
 */
import { appFonts } from '@/constants/app-fonts';
import {
  BRAND_AMBER_DARK,
  BRAND_INK2_DARK,
  BRAND_INK_DARK,
  BRAND_MUTED_DARK,
  BRAND_NUTRIENT_ACCENTS,
  BRAND_PAPER_DARK,
  BRAND_PINE_DARK,
  BRAND_SAGE,
} from '@/constants/brand-shared';

export const HEALTH_HOME_LIGHT = {
  paper: '#F5F3E8',
  paperAlt: '#EDEBD8',
  card: '#FFFEF8',
  cardMuted: '#F3F1E6',
  ink: '#1E2A24',
  inkSoft: '#4E5A54',
  muted: '#7E877F',
  faint: '#A3AAA4',
  pine: '#1E3932',
  pineSoft: '#2D463F',
  onPine: '#F7F5EC',
  sage: BRAND_SAGE,
  sageSoft: '#DDE6DF',
  amber: '#E0B35A',
  line: 'rgba(30, 57, 50, 0.09)',
  lineStrong: 'rgba(30, 57, 50, 0.14)',
  track: 'rgba(30, 57, 50, 0.08)',
  chartBand: 'rgba(30, 57, 50, 0.05)',
  shadow: '#2A322C',
  aiTagBg: 'rgba(30, 57, 50, 0.08)',
  aiTagText: '#3D524A',
} as const;

export type HealthHomePalette = { readonly [K in keyof typeof HEALTH_HOME_LIGHT]: string };

export const HEALTH_HOME_DARK: HealthHomePalette = {
  paper: BRAND_PAPER_DARK,
  paperAlt: '#1A2320',
  card: '#1B2420',
  cardMuted: 'rgba(148, 163, 152, 0.1)',
  ink: BRAND_INK_DARK,
  inkSoft: BRAND_INK2_DARK,
  muted: BRAND_MUTED_DARK,
  faint: '#6F7A73',
  pine: BRAND_PINE_DARK,
  pineSoft: '#2F5A4C',
  onPine: '#F7F2E7',
  sage: BRAND_SAGE,
  sageSoft: 'rgba(127, 166, 149, 0.22)',
  amber: BRAND_AMBER_DARK,
  line: 'rgba(230, 221, 206, 0.12)',
  lineStrong: 'rgba(230, 221, 206, 0.22)',
  track: 'rgba(230, 221, 206, 0.14)',
  chartBand: 'rgba(230, 221, 206, 0.08)',
  shadow: '#000000',
  aiTagBg: 'rgba(169, 199, 185, 0.16)',
  aiTagText: '#C6D8CE',
};

/** 营养素色单源 → brand-shared（与 design-tokens.HealthNutrientAccents 同源） */
export const HealthHomeNutrientAccents = BRAND_NUTRIENT_ACCENTS;

export const healthHomeFonts = {
  serif: appFonts.serif,
  serifBold: appFonts.serifBold,
  sans: appFonts.sans,
  mono: appFonts.mono,
  monoBold: appFonts.monoBold,
} as const;
