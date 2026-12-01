/**
 * 月历格网纯工具（4.B.1）。
 * 任务日历 / schedule-picker 共用；不含业务文案（状态/优先级等留在 components）。
 */

import { formatYmd } from './ymd';

/** 周一起始周标题 */
export const WEEK_TITLES = ['一', '二', '三', '四', '五', '六', '日'] as const;
/** @alias WEEK_TITLES — schedule-picker 历史命名 */
export const WEEK_LABELS = WEEK_TITLES;

export const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export type MonthInfo = {
  year: number;
  month: number;
  daysInMonth: number;
  firstDayOffset: number;
};

export type CalendarCell = {
  key: string;
  year: number;
  /** 0–11，与 Date#getMonth 一致 */
  month: number;
  day: number;
  inCurrentMonth: boolean;
};

export type DateLimit = {
  start?: Date;
  end?: Date;
};

export function monthStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addMonths(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function isDateInLimit(date: Date, limit: DateLimit | null): boolean {
  if (!limit) return true;
  const normalized = startOfDay(date).getTime();
  if (limit.start && normalized < limit.start.getTime()) return false;
  if (limit.end && normalized > limit.end.getTime()) return false;
  return true;
}

export function getMonthInfo(year: number, month: number): MonthInfo {
  // Date 会自动进位（如 month=12 → 次年 1 月），这里必须写回归一化后的 year/month，
  // 否则跨年格子会把 month=12 再 +1 传给农历库，触发 "wrong month 13"。
  const first = new Date(year, month, 1);
  const normalizedYear = first.getFullYear();
  const normalizedMonth = first.getMonth();
  const daysInMonth = new Date(normalizedYear, normalizedMonth + 1, 0).getDate();
  const jsDay = first.getDay(); // 0 = Sun
  const firstDayOffset = (jsDay + 6) % 7; // 0 = Mon
  return { year: normalizedYear, month: normalizedMonth, daysInMonth, firstDayOffset };
}

/** 任务月历：42 格（含相邻月），附本地 YMD */
export function buildGridCellsForMonth(monthDate: Date) {
  const first = monthStart(monthDate);
  const mondayOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - mondayOffset);
  return Array.from({ length: 42 }).map((_, idx) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + idx);
    const ymd = formatYmd(d);
    return {
      key: ymd,
      date: d,
      ymd,
      inCurrentMonth: d.getMonth() === monthDate.getMonth(),
    };
  });
}

export type TasksCalendarGridCell = ReturnType<typeof buildGridCellsForMonth>[number];

export function chunkWeeks<T>(cells: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7));
  }
  return rows;
}

/** schedule-picker：由相邻三月 MonthInfo 拼 42 格 */
export function buildCalendarCells(
  current: MonthInfo,
  previous: MonthInfo,
  next: MonthInfo,
): CalendarCell[] {
  const totalCells = 42;
  const cells: CalendarCell[] = [];
  const prevMonthVisibleCount = current.firstDayOffset;

  for (let i = 0; i < totalCells; i += 1) {
    if (i < prevMonthVisibleCount) {
      const day = previous.daysInMonth - prevMonthVisibleCount + i + 1;
      cells.push({
        key: `prev-${previous.year}-${previous.month}-${day}`,
        year: previous.year,
        month: previous.month,
        day,
        inCurrentMonth: false,
      });
      continue;
    }

    const currentDayIndex = i - prevMonthVisibleCount + 1;
    if (currentDayIndex <= current.daysInMonth) {
      cells.push({
        key: `curr-${current.year}-${current.month}-${currentDayIndex}`,
        year: current.year,
        month: current.month,
        day: currentDayIndex,
        inCurrentMonth: true,
      });
      continue;
    }

    const day = i - (prevMonthVisibleCount + current.daysInMonth) + 1;
    cells.push({
      key: `next-${next.year}-${next.month}-${day}`,
      year: next.year,
      month: next.month,
      day,
      inCurrentMonth: false,
    });
  }

  return cells;
}

export function formatTopDate(d: Date): string {
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatWeekday(d: Date): string {
  return WEEKDAY_LABELS[d.getDay()];
}
