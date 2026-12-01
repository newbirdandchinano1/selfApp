/** 日复盘网格纯工具（1.F.1c）：时钟/日期拆解、提醒文案、填充维度统计。 */
import {
  formatDailyReviewReminderClock,
} from '@/hooks/bridges/daily-review-reminder-settings';
import { formatYmd } from '@/lib/date';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function clockNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function parseYmdParts(ymd: string): { year: number; month: number; day: number; dow: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return { year, month, day, dow: new Date(year, month - 1, day).getDay() };
}

export function countFilledDimensions(template: ReviewDimensionTemplate[], fields: ReviewFieldValues): number {
  return template.filter(dim => dim.columns.some(col => (fields[col.id] ?? '').trim().length > 0)).length;
}

export function formatNextReminderShort(fireAt: Date): string {
  const clock = formatDailyReviewReminderClock(fireAt.getHours(), fireAt.getMinutes());
  const today = formatYmd(new Date());
  const fireYmd = formatYmd(fireAt);
  if (fireYmd === today) return `今日 ${clock}`;
  return `周${WEEKDAY_LABELS[fireAt.getDay()]} ${clock}`;
}