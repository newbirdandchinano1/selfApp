import { MOTTOS, DIM_GLYPH } from './constants';
import type { FoldSemanticPalette } from '@/constants/review-fold-theme';

export function foldDayMotto(ymd: string): string {
  const n = Number(ymd.slice(8, 10)) + Number(ymd.slice(5, 7)) * 31;
  return MOTTOS[Math.abs(n) % MOTTOS.length] ?? MOTTOS[0]!;
}

export function moneyText(n: number): string {
  const rounded = Math.round(Math.abs(n) * 100) / 100;
  return `¥${Number.isInteger(rounded) ? Math.round(rounded) : rounded.toFixed(2)}`;
}

export function dimensionGlyph(title: string): { glyph: string; tint: keyof FoldSemanticPalette } {
  const hit = DIM_GLYPH.find(item => title.includes(item.match));
  return hit ? { glyph: hit.glyph, tint: hit.tint } : { glyph: '✎', tint: 'paperAlt' };
}

