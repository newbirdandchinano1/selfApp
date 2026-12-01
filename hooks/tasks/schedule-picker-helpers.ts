/**
 * schedule-picker 纯工具与常量（1.G.3b/3c）
 */
import {
  startOfDay,
  type DateLimit,
  type DateRange,
} from '@/hooks/tasks/schedule-picker-calendar-helpers';
import type { SchedulePickerTabMode } from '@/components/tasks/schedule-picker-date-chrome';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import { addDays } from '@/lib/date';
import type { SchedulePickerResult } from '@/lib/tasks/schedule-picker-bridge';
import {
  TASK_REMINDER_ADVANCED_OPTIONS,
  TASK_REMINDER_OPTIONS,
  TASK_REMINDER_PRIMARY_OPTIONS,
  type TaskReminderOption,
} from '@/lib/tasks/task-reminder-schedule';

export type TabMode = SchedulePickerTabMode;
export type TimeRangeKey = '本周' | '下周' | '本月' | '下月' | '未来半年';
export type ReminderOption = TaskReminderOption;
export type RepeatOption = '不重复' | '每天' | '每周' | '每月' | '每年';
export type SettingPickerType = 'reminder' | 'repeat' | 'timeStart' | 'timeEnd' | null;
export type SettingModalStage = 'options' | 'repeatDetail';

export type SchedulePickerReturnParams = {
  source?: string;
  initial?: string;
  dateLimit?: string;
};

export type SchedulePickerInitialValue = Omit<SchedulePickerResult, 'source'>;

export const DATE_QUICK_CHIPS = ['今天', '今晚', '明天', '本周六', '下周一'];
export const TIME_QUICK_CHIPS = ['本周', '下周', '本月', '下月', '未来半年'];

export const REMINDER_OPTIONS: ReminderOption[] = TASK_REMINDER_OPTIONS;
export const REMINDER_PRIMARY: ReminderOption[] = TASK_REMINDER_PRIMARY_OPTIONS;
export const REMINDER_ADVANCED: ReminderOption[] = TASK_REMINDER_ADVANCED_OPTIONS;
export const SLOT_ADVANCE_OPTIONS = [5, 10, 15, 20, 30, 45, 60] as const;
export const REPEAT_OPTIONS: RepeatOption[] = ['不重复', '每天', '每周', '每月', '每年'];

export const WEEKDAY_OPTIONS = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 7 },
];
export const MONTH_DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => i + 1);

/** 周一=1 … 周日=7，与重复规则存储一致 */
export function getLocalWeekdayMon1(date = new Date()): number {
  return ((date.getDay() + 6) % 7) + 1;
}

export function getMonthDiff(from: Date, to: Date): number {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

export function getWeekdayMonAs1(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

export function getCurrentWeekStart(date: Date): Date {
  return addDays(startOfDay(date), -(getWeekdayMonAs1(date) - 1));
}

export function getUpcomingWeekday(date: Date, targetMonAs1: number): Date {
  const current = getWeekdayMonAs1(date);
  const delta = targetMonAs1 - current;
  return addDays(startOfDay(date), delta);
}

export function getTimeRange(key: TimeRangeKey, today: Date): DateRange {
  const currentWeekStart = getCurrentWeekStart(today);
  switch (key) {
    case '本周':
      return { start: currentWeekStart, end: addDays(currentWeekStart, 6) };
    case '下周':
      return { start: addDays(currentWeekStart, 7), end: addDays(currentWeekStart, 13) };
    case '本月':
      return {
        start: new Date(today.getFullYear(), today.getMonth(), 1),
        end: new Date(today.getFullYear(), today.getMonth() + 1, 0),
      };
    case '下月':
      return {
        start: new Date(today.getFullYear(), today.getMonth() + 1, 1),
        end: new Date(today.getFullYear(), today.getMonth() + 2, 0),
      };
    case '未来半年':
      return { start: startOfDay(today), end: addDays(startOfDay(today), 180) };
  }
}

export function formatTime(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/** 日历日期的本地年月日，避免 toISOString() 在 UTC 下截断后错一天。 */
export function toLocalYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatRepeatSummary(
  option: RepeatOption,
  weeklyDays: number[],
  monthlyDays: number[],
  yearlyDate: Date,
): string {
  if (option === '每周') {
    if (!weeklyDays.length) return '每周';
    const labels = WEEKDAY_OPTIONS.filter((item) => weeklyDays.includes(item.value)).map(
      (item) => item.label,
    );
    return `每周 ${labels.join('、')}`;
  }

  if (option === '每月') {
    if (!monthlyDays.length) return '每月';
    const sortedDays = [...monthlyDays].sort((a, b) => a - b);
    if (sortedDays.length > 3) {
      return `每月 ${sortedDays.slice(0, 3).join('、')}...`;
    }
    return `每月 ${sortedDays.join('、')}日`;
  }

  if (option === '每年') {
    return `每年 ${yearlyDate.getMonth() + 1}月${yearlyDate.getDate()}日`;
  }

  return option;
}

export function parseDateFromYMD(value: string | undefined): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return startOfDay(date);
}

export function parseDateLimit(raw: string | undefined): DateLimit | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { start?: string; end?: string };
    const start = parseDateFromYMD(parsed?.start);
    const end = parseDateFromYMD(parsed?.end);
    if (!start && !end) return null;
    if (start && end && start.getTime() > end.getTime()) return { start, end: start };
    return { start: start ?? undefined, end: end ?? undefined };
  } catch {
    return null;
  }
}

export function clampDateInLimit(date: Date, limit: DateLimit | null): Date {
  if (!limit) return startOfDay(date);
  const normalized = startOfDay(date);
  if (limit.start && normalized.getTime() < limit.start.getTime()) return new Date(limit.start);
  if (limit.end && normalized.getTime() > limit.end.getTime()) return new Date(limit.end);
  return normalized;
}

export function clampRangeInLimit(range: DateRange, limit: DateLimit | null): DateRange {
  if (!limit) return range;
  let start = startOfDay(range.start);
  let end = startOfDay(range.end);
  if (limit.start && start.getTime() < limit.start.getTime()) start = new Date(limit.start);
  if (limit.end && end.getTime() > limit.end.getTime()) end = new Date(limit.end);
  if (start.getTime() > end.getTime()) {
    start = new Date(end);
  }
  return { start, end };
}

export function parseDateTime(value: string | undefined, fallbackDate: Date): Date {
  if (value) {
    const parsed = parseStoredDatetime(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(fallbackDate);
}

export function formatLimitLabel(d: Date): string {
  return `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, '0')}`;
}

export function formatSelectedDayLabel(d: Date | null): string {
  if (!d) return '未选日期';
  const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return `${d.getMonth() + 1}月${d.getDate()}日 周${wd}`;
}

export type { DateLimit, DateRange };
