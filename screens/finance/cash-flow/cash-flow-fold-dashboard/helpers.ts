import {
  FINANCE_FOLD_DARK,
  financeFoldFonts,
} from '@/constants/finance-fold-theme';

export const ff = FINANCE_FOLD_DARK;
export const mono = financeFoldFonts.mono;
export const serif = financeFoldFonts.serif;

export const CASH_FLOW_AI_CACHE_KEY = 'cash_flow_dashboard_ai_v2';

export type NavTab = 'entry' | 'ledger' | 'simulator' | 'detail_active' | 'detail_passive' | 'detail_asset' | 'detail_liability' | 'detail_expense';

export function formatMoney(value: number) {
  return `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatSignedMoney(value: number) {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}¥${Math.abs(value).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatCompactK(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1000) {
    const k = abs / 1000;
    const s = k >= 10 ? k.toFixed(0) : k.toFixed(1);
    return `${value < 0 ? '-' : ''}¥${s}k`;
  }
  return formatMoney(value);
}

