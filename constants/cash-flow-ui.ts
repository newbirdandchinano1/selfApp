/**
 * 现金流子页补充色（4.A.2 自 cash-flow-fold-* 内联下沉）。
 * 主色板仍用 finance-fold-theme；此处仅标签 / 图标洗色等重复字面量。
 */
import { FINANCE_FOLD_LIGHT } from '@/constants/finance-fold-theme';

const L = FINANCE_FOLD_LIGHT;

/** 详情页分类标签色 */
export const CASH_FLOW_TAG_TONES = {
  clay: { bg: L.clay2, fg: L.clayInk },
  sage: { bg: L.sage2, fg: '#3E7057' },
  amber: { bg: L.amber2, fg: L.amberInk },
  pine: { bg: '#E8EFE8', fg: L.pine },
} as const;

/** 台账行图标洗色 */
export const CASH_FLOW_ICON_TONES = {
  pineBg: '#E8EFE8',
  amberBg: '#F4E9D7',
} as const;
