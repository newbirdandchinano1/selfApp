/**
 * scheduled-expenses 纯派生（2.G.5）：无 React / 无 JSX。
 */
import { FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_AUTO } from '@/hooks/finance/scheduled-expenses-entity-writes';
import { ymdFromDatetime } from '@/lib/api-mysql-datetime';
import { describeScheduledFinanceExpense, type ScheduledFinanceExpense } from '@/lib/finance/finance-scheduled-expense';
import { formatMoney0, formatMoney2 } from '@/lib/money';
import type { FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import { MaterialIcons } from '@expo/vector-icons';

export { formatMoney0, formatMoney2 };

export const PAGE_API_KEY = 'scheduled-expenses';

export const TEMPLATES = [
  { key: 'rent', label: '房租', sub: '每月 1 日', icon: 'home' as const },
  { key: 'membership', label: '会员', sub: '每月自动续', icon: 'notifications-none' as const },
  { key: 'insurance', label: '保险', sub: '年度折月', icon: 'verified-user' as const },
];

export type ItemVisual = {
  icon: keyof typeof MaterialIcons.glyphMap;
  bg: string;
  fg: string;
};

export function itemVisual(name: string, enabled: boolean, isDark: boolean): ItemVisual {
  const n = name.toLowerCase();
  if (!enabled) {
    return {
      icon: 'notifications-none',
      bg: isDark ? 'rgba(235,219,189,0.1)' : '#EEEAE1',
      fg: isDark ? '#8E938C' : '#8E938C',
    };
  }
  if (/房|租|home|rent/.test(n)) {
    return { icon: 'home', bg: isDark ? 'rgba(216,154,77,0.18)' : '#F4E9D7', fg: '#9D6D2D' };
  }
  if (/健身|gym|flame|运动/.test(n)) {
    return { icon: 'local-fire-department', bg: isDark ? 'rgba(86,121,130,0.22)' : '#E7EEF0', fg: '#567982' };
  }
  if (/音乐|云|会员|subscribe|icloud|apple/.test(n)) {
    return { icon: 'notifications-none', bg: isDark ? 'rgba(121,100,126,0.22)' : '#EDE8F1', fg: '#79647E' };
  }
  return { icon: 'event-repeat', bg: isDark ? 'rgba(134,167,149,0.2)' : '#E8EFE9', fg: '#4A6B59' };
}

export function metaLine(
  item: ScheduledFinanceExpense,
  accountName: string,
): string {
  const base = describeScheduledFinanceExpense(item)
    .replace(/\s+/g, ' ')
    .trim();
  const withhold = item.includeInBudget ? '预扣' : '不预扣';
  return `${base} · ${accountName} · ${withhold}`;
}

export function isAutoScheduledTxn(txn: FinanceTransactionRow): boolean {
  if (!txn.extra_data) return false;
  try {
    const raw = JSON.parse(txn.extra_data) as Record<string, unknown>;
    return raw[FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_AUTO] === true;
  } catch {
    return false;
  }
}

export function formatTriggeredWhen(happenedAt: string): string {
  const ymd = ymdFromDatetime(happenedAt);
  if (!ymd) return happenedAt;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const d = happenedAt.match(/(\d{2}):(\d{2})/);
  const time = d ? `${d[1]}:${d[2]}` : '';
  return `${Number(m[2])}.${m[3]}${time ? ` ${time}` : ''}`;
}
