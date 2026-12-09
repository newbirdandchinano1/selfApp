/**
 * ATELIER 衣橱视觉令牌：对齐 `衣橱-UI重构.html` 的 :root。
 * 仅衣橱页消费，不改动全局主题。夜间随 `useAppTheme`（同财务 / 复盘折页）。
 *
 * 字族复用全局 `appFonts`（Noto Serif/Sans SC + Roboto Mono 字体包）。
 * Native 必须用「字重内嵌于 fontFamily」的面名，不可再叠 fontWeight。
 *
 * 色板约定：`pine` 作标题 / 描边强调（夜间变浅）；实心底（FAB / Dock / 主按钮）用 `pineSolid`。
 */
import { Platform, type TextStyle } from 'react-native';

import { appFonts, face } from '@/constants/app-fonts';
import {
  BRAND_AMBER_DARK,
  BRAND_INK2_DARK,
  BRAND_INK_DARK,
  BRAND_MUTED_DARK,
  BRAND_PAPER_DARK,
  BRAND_PINE_DARK,
  BRAND_WHITE,
} from '@/constants/brand-shared';

export const WARDROBE_LIGHT = {
  paper: '#F3EFE6',
  paper2: '#E9E2D4',
  paper3: '#E1D8C7',
  card: '#FBF8F1',
  card2: '#FFFCF5',
  white: BRAND_WHITE,
  ink: '#1D2A24',
  ink2: '#46564D',
  ink3: '#627269',
  muted: '#8B958C',
  muted2: '#A6AEA5',
  pine: '#21453A',
  pine2: '#2D5949',
  pine3: '#3D6B58',
  pine4: '#173229',
  /** 实心松绿填充（FAB / Dock / 主按钮）；夜间保持偏深以保证 onPine 对比 */
  pineSolid: '#21453A',
  pineSolid2: '#2D5949',
  sage: '#8CAD9C',
  sage2: '#DCE7DF',
  sage3: '#C5D6C8',
  amber: '#D39A55',
  amber2: '#F3E3C7',
  amber3: '#E6B878',
  clay: '#BF6F52',
  clay2: '#F1DCD2',
  rose: '#C48C8C',
  sky: '#8AA8B1',
  sky2: '#DDE8EB',
  line: '#E3DACB',
  line2: '#D5C9B6',
  line3: '#EDE6D9',
  onPine: '#F7F2E5',
  screenTop: '#F8F4EA',
  screenMid: '#F4F0E7',
  screenBot: '#F1ECE1',
  weekCard0: '#2E594A',
  weekCard1: '#1C3A30',
  weekCard2: '#234438',
  shadow: 'rgba(31,48,39,0.10)',
  /** 顶栏图标钮 / 操作簇半透底 */
  glass: 'rgba(252,249,241,0.66)',
  glassStrong: 'rgba(252,249,241,0.92)',
  glassBorder: 'rgba(255,255,255,0.72)',
  pineWash: 'rgba(33,69,58,0.06)',
  dim: 'rgba(25,34,28,0.45)',
  amberMark: 'rgba(211,154,85,0.24)',
} as const;

export type WardrobePalette = { readonly [K in keyof typeof WARDROBE_LIGHT]: string };

export const WARDROBE_DARK: WardrobePalette = {
  paper: BRAND_PAPER_DARK,
  paper2: '#1A2320',
  paper3: '#222B26',
  card: '#1B2420',
  card2: '#1F2A25',
  white: BRAND_WHITE,
  ink: BRAND_INK_DARK,
  ink2: BRAND_INK2_DARK,
  ink3: '#9AABA2',
  muted: BRAND_MUTED_DARK,
  muted2: '#6F7A73',
  pine: BRAND_PINE_DARK,
  pine2: '#8DB5A3',
  pine3: '#6D9482',
  pine4: '#3D6B58',
  pineSolid: '#2F5A4C',
  pineSolid2: '#254A3D',
  sage: '#8CAD9C',
  sage2: 'rgba(140,173,156,0.22)',
  sage3: 'rgba(140,173,156,0.32)',
  amber: BRAND_AMBER_DARK,
  amber2: 'rgba(224,176,114,0.18)',
  amber3: '#E6B878',
  clay: '#E08B6D',
  clay2: 'rgba(224,139,109,0.2)',
  rose: '#D4A0A0',
  sky: '#8AA8B1',
  sky2: 'rgba(138,168,177,0.22)',
  line: 'rgba(230,221,206,0.12)',
  line2: 'rgba(230,221,206,0.22)',
  line3: 'rgba(230,221,206,0.08)',
  onPine: '#F7F2E5',
  screenTop: '#141C18',
  screenMid: BRAND_PAPER_DARK,
  screenBot: '#0F1613',
  weekCard0: '#2E594A',
  weekCard1: '#1C3A30',
  weekCard2: '#234438',
  shadow: '#000000',
  glass: 'rgba(255,255,255,0.06)',
  glassStrong: 'rgba(22,32,28,0.94)',
  glassBorder: 'rgba(230,221,206,0.14)',
  pineWash: 'rgba(169,199,185,0.12)',
  dim: 'rgba(0,0,0,0.55)',
  amberMark: 'rgba(224,176,114,0.28)',
};

/** 浅色别名；新代码请用 `useWardrobeTheme().w` */
export const WARDROBE = WARDROBE_LIGHT;

/** 全局字族别名（兼容衣橱既有引用） */
export const wardrobeFonts = appFonts;

/** CSS `letter-spacing: Nem` → RN `letterSpacing`（逻辑像素） */
export function wardrobeEm(em: number, fontSize: number): number {
  return Math.round(em * fontSize * 100) / 100;
}

type WT = TextStyle;

/**
 * 衣橱排印角色：字族保留 ATELIER（衬线 / Mono），字号对齐全局 `Typography`
 *（label/kicker ≥11 · caption ≥12 · body ≥14 · title 16 · h3 18 · h2 22 · h1 28）。
 * 颜色与边距仍由各组件样式补充。
 */
export const wardrobeType = {
  kicker: {
    ...face(wardrobeFonts.monoBold, '700'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.12, 11),
    lineHeight: 14,
  } satisfies WT,

  appTitle: {
    ...face(wardrobeFonts.serifBold, '700'),
    fontSize: 16,
    letterSpacing: wardrobeEm(0.04, 16),
    lineHeight: 22,
  } satisfies WT,

  appSub: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.1, 11),
    lineHeight: 14,
  } satisfies WT,

  heroTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 28,
    // 略大于 1.1em，避免宋体顶部被裁切
    lineHeight: 34,
    letterSpacing: wardrobeEm(0.02, 28),
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  } satisfies WT,

  /** 设计稿 `.hero-title .q`：Georgia 斜体琥珀问号（半角，才能吃到 Latin 斜体面） */
  heroQ: {
    ...face(wardrobeFonts.displayItalic, '400'),
    fontStyle: 'italic' as const,
    fontSize: 26,
    lineHeight: 34,
    marginLeft: 1,
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  } satisfies WT,

  heroSub: {
    ...face(wardrobeFonts.sans, '400'),
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: wardrobeEm(0.01, 14),
  } satisfies WT,

  pageTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: wardrobeEm(0.02, 28),
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
  } satisfies WT,

  pageSub: {
    ...face(wardrobeFonts.sans, '400'),
    fontSize: 14,
    lineHeight: 20,
  } satisfies WT,

  sectionTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: wardrobeEm(0.02, 22),
  } satisfies WT,

  sectionMeta: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.06, 11),
    lineHeight: 14,
  } satisfies WT,

  sheetTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: wardrobeEm(0.03, 18),
  } satisfies WT,

  featureTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: wardrobeEm(0.03, 22),
  } satisfies WT,

  outfitTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: wardrobeEm(0.02, 16),
  } satisfies WT,

  detailTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: wardrobeEm(0.03, 22),
  } satisfies WT,

  profileName: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: wardrobeEm(0.03, 16),
  } satisfies WT,

  profileMeta: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.06, 11),
    lineHeight: 14,
  } satisfies WT,

  profileBadge: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.08, 11),
    lineHeight: 14,
  } satisfies WT,

  useTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: wardrobeEm(0.03, 16),
  } satisfies WT,

  emptyTitle: {
    ...face(wardrobeFonts.serif, '600'),
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: wardrobeEm(0.03, 18),
  } satisfies WT,

  foot: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.1, 11),
    lineHeight: 14,
  } satisfies WT,

  dockLabel: {
    ...face(wardrobeFonts.sansSemiBold, '600'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.06, 11),
    lineHeight: 14,
  } satisfies WT,

  itemName: {
    ...face(wardrobeFonts.sansSemiBold, '600'),
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: wardrobeEm(0.01, 14),
  } satisfies WT,

  itemSub: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: wardrobeEm(0.02, 12),
  } satisfies WT,

  popTitle: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.12, 11),
    lineHeight: 14,
  } satisfies WT,

  stampDay: {
    ...face(wardrobeFonts.monoBold, '700'),
    fontSize: 22,
    lineHeight: 22,
  } satisfies WT,

  stampMon: {
    ...face(wardrobeFonts.mono, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.12, 11),
    lineHeight: 14,
  } satisfies WT,

  wcBig: {
    ...face(wardrobeFonts.monoBold, '700'),
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: wardrobeEm(-0.02, 44),
  } satisfies WT,

  statNum: {
    ...face(wardrobeFonts.monoBold, '700'),
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: wardrobeEm(-0.01, 16),
  } satisfies WT,

  statLabel: {
    ...face(wardrobeFonts.sans, '400'),
    fontSize: 11,
    letterSpacing: wardrobeEm(0.08, 11),
    lineHeight: 14,
  } satisfies WT,

  body: face(wardrobeFonts.sans, '400'),
  mono: face(wardrobeFonts.mono, '400'),
} as const;

/** 设计稿 --ease / --spring */
export const WARDROBE_EASE = { x1: 0.22, y1: 1, x2: 0.36, y2: 1 } as const;
export const WARDROBE_SPRING = { x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 } as const;
