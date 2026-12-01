import type { FinanceFoldPalette } from '@/constants/finance-fold-theme';
import type { FinanceFoldSheetTab } from './types';

/** 设计稿 `.scan-preview` 高度；扫描行程对齐 `@keyframes scanMove` 的 17% → 79% */
export const SCAN_PREVIEW_H = 214;
export const SCAN_Y_TOP = Math.round(SCAN_PREVIEW_H * 0.17);
export const SCAN_Y_BOTTOM = Math.round(SCAN_PREVIEW_H * 0.79);

export const TAB_LABELS: { key: FinanceFoldSheetTab; label: string }[] = [
  { key: 'sentence', label: '一句话' },
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
  { key: 'transfer', label: '转账' },
];

export function softTrack(ff: FinanceFoldPalette) {
  return ff.paper2;
}
export function softField(ff: FinanceFoldPalette) {
  return ff.paper2;
}
export function softSage(ff: FinanceFoldPalette) {
  return ff.sage2;
}
export function isSoftPaper(ff: FinanceFoldPalette) {
  return ff.paper2;
}
export function isDarkPreview(ff: FinanceFoldPalette) {
  return ff.paper2;
}

