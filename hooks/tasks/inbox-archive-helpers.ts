/** 5.B.2 Domain：收集箱过滤/留存纯函数 */
import { addDaysToYmd, parseYmd, ymdPrefix } from '@/lib/date';
import { INBOX_PROJECT_FULL_RETENTION_DAYS } from '@/lib/repositories/projects/constants';
import {
  normalizeProjectStatus,
  type ProjectRow,
} from '@/lib/repositories/projects/project.types';

export type InboxInnerFilter = 'all' | 'done' | 'no' | 'log';

export const INNER_TABS: Array<{ key: InboxInnerFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'done', label: '已完成' },
  { key: 'no', label: '已放弃' },
  { key: 'log', label: '已压缩' },
];

const MONTH_SHORT = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export function isInboxAbandonedProject(project: ProjectRow): boolean {
  return normalizeProjectStatus(project.status) === 'cancelled';
}

export function inboxEnteredYmd(project: ProjectRow): string | null {
  return (
    ymdPrefix(project.inbox_entered_at) ||
    ymdPrefix(project.updated_at) ||
    ymdPrefix(project.created_at)
  );
}

/** 距自动压缩还剩几天；未知入箱日按满保留期估算 */
export function getInboxRetentionDaysLeft(
  project: ProjectRow,
  todayYmd: string,
  retentionDays = INBOX_PROJECT_FULL_RETENTION_DAYS,
): number {
  const entered = inboxEnteredYmd(project);
  if (!entered) return retentionDays;
  const expire = addDaysToYmd(entered, retentionDays);
  const a = parseYmd(todayYmd);
  const b = parseYmd(expire);
  if (!a || !b) return retentionDays;
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
}

export function formatRelativeDaysAgo(ymdOrDatetime: string | null | undefined, todayYmd: string): string {
  const ymd = ymdPrefix(ymdOrDatetime);
  if (!ymd) return '不久前';
  const a = parseYmd(ymd);
  const b = parseYmd(todayYmd);
  if (!a || !b) return ymd;
  const days = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  if (days <= 0) return '今天';
  if (days === 1) return '1 天前';
  return `${days} 天前`;
}

export function formatLogDateParts(completedYmd: string): { day: string; mon: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(completedYmd.trim());
  if (!m) return { day: '—', mon: '' };
  const monthIdx = Number(m[2]) - 1;
  return {
    day: String(Number(m[3])),
    mon: MONTH_SHORT[monthIdx] ?? m[2],
  };
}

export function projectMatchesInboxInnerFilter(
  project: ProjectRow,
  filter: InboxInnerFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'log') return false;
  if (filter === 'no') return isInboxAbandonedProject(project);
  return !isInboxAbandonedProject(project);
}


