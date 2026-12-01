/**
 * finance-stats-detail 纯派生（2.G.5）：无 React / 无 JSX。
 */
import { ymdPrefix } from '@/lib/date';
import { formatMoneyPlain, formatSignedMoney } from '@/lib/money';

export { formatMoneyPlain, formatSignedMoney };

export const PAGE_API_KEY = 'finance-stats-detail';
export const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
export const INITIAL_VISIBLE_DAYS = 8;
export const ANALYSIS_CACHE_KEY = 'finance-stats-analysis-summary';

export function formatRankMoney(value: number, side: 'income' | 'expense') {
  const sign = side === 'income' ? '+' : '−';
  return `${sign}¥${Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDayLabel(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(y, m - 1, d);
  return `${m}.${d} ${WEEKDAY_CN[dt.getDay()]}`;
}

export function formatRankMeta(happenedAt: string, categoryName: string | null, note: string | null) {
  const ymd = ymdPrefix(happenedAt) ?? happenedAt.slice(0, 10);
  const md = ymd.length >= 10 ? `${Number(ymd.slice(5, 7))}.${Number(ymd.slice(8, 10))}` : ymd;
  const parts = [md, categoryName?.trim() || null, note?.trim() || null].filter(Boolean);
  return parts.join(' · ');
}

export function formatFallbackStart() {
  const d = new Date();
  d.setDate(1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export function formatFallbackEnd() {
  const d = new Date();
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
}
