/**
 * 自定义日界 · 纯函数（4.B.1）。
 * 无 app-settings / 缓存 / 订阅；持久化与 sync 门面仍在 `@/lib/tasks-logical-day`。
 */

import { addDaysToYmd, formatYmd, ymdToLocalNoon } from './ymd';

/**
 * 自定义日界时刻：对「已勾选」的页面，打卡/完成/日期归属从该时刻起算新一天。
 * 未勾选的页面始终按本地 0:00 自然日。
 */
export type TasksDayBoundary = { hour: number; minute: number };

/** @deprecated 使用 `TasksDayBoundary` */
export type AppDayBoundary = TasksDayBoundary;

export const DEFAULT_TASKS_DAY_BOUNDARY: TasksDayBoundary = { hour: 0, minute: 0 };

/** 可独立开关日界影响的页面（与底部 Tab 对齐） */
export type DayBoundaryPageId = 'health' | 'tasks' | 'finance' | 'review';

export const DAY_BOUNDARY_PAGE_OPTIONS: ReadonlyArray<{
  id: DayBoundaryPageId;
  label: string;
  hint: string;
}> = [
  { id: 'tasks', label: '任务与习惯', hint: '完成统计、打卡、青蛙与热力图' },
  { id: 'review', label: '复盘', hint: '日/周/月复盘「今天」与提醒归属日' },
  { id: 'health', label: '健康', hint: '首页日期与摄入统计归属日' },
  { id: 'finance', label: '财务', hint: '记账列表与流水日期归属日' },
];

/**
 * 默认仅任务与复盘受自定义日界影响（与此前行为一致）；
 * 健康 / 财务默认自然日 0:00。
 */
export const DEFAULT_DAY_BOUNDARY_PAGES: readonly DayBoundaryPageId[] = ['tasks', 'review'];

const PAGE_ID_SET = new Set<DayBoundaryPageId>(DAY_BOUNDARY_PAGE_OPTIONS.map((o) => o.id));

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function normalizeTasksDayBoundary(raw: unknown): TasksDayBoundary {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEFAULT_TASKS_DAY_BOUNDARY };
  const o = raw as Record<string, unknown>;
  const hour =
    typeof o.hour === 'number' && Number.isFinite(o.hour) ? Math.round(o.hour) : DEFAULT_TASKS_DAY_BOUNDARY.hour;
  const minute =
    typeof o.minute === 'number' && Number.isFinite(o.minute)
      ? Math.round(o.minute)
      : DEFAULT_TASKS_DAY_BOUNDARY.minute;
  const h = Math.min(23, Math.max(0, hour));
  const m = Math.min(59, Math.max(0, minute));
  return { hour: h, minute: m };
}

export function normalizeDayBoundaryPages(raw: unknown): DayBoundaryPageId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_DAY_BOUNDARY_PAGES];
  const seen = new Set<DayBoundaryPageId>();
  const out: DayBoundaryPageId[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    if (!PAGE_ID_SET.has(item as DayBoundaryPageId)) continue;
    const id = item as DayBoundaryPageId;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** 与 `formatYmd` 一致：本地日历日的 YYYY-MM-DD */
export function formatLocalYmdFromDate(date: Date): string {
  return formatYmd(date);
}

/**
 * 给定当前时刻与「日界」时刻，返回逻辑上的「今天」YMD。
 * 若当前本地时间早于日界，则仍算作前一自然日的逻辑日。
 */
export function getLogicalLocalYmd(now: Date, boundary: TasksDayBoundary): string {
  const { hour: bh, minute: bm } = boundary;
  const y = now.getFullYear();
  const mo = now.getMonth();
  const d = now.getDate();
  const mins = now.getHours() * 60 + now.getMinutes();
  const startMins = bh * 60 + bm;
  const logical = new Date(y, mo, d);
  if (mins < startMins) {
    logical.setDate(logical.getDate() - 1);
  }
  return formatYmd(logical);
}

export function formatTasksDayBoundaryLabel(b: TasksDayBoundary): string {
  const x = normalizeTasksDayBoundary(b);
  return `${pad2(x.hour)}:${pad2(x.minute)}`;
}

/** 逻辑日 YMD → 本地日历日中午，便于展示星期与月日标签 */
export function logicalYmdToLocalDate(ymd: string): Date {
  return ymdToLocalNoon(ymd);
}

export function addDaysToLogicalYmd(ymd: string, deltaDays: number): string {
  return addDaysToYmd(ymd, deltaDays);
}

/**
 * 逻辑日翻页后同步锚定日期/时间：若仍停留在旧「今天 / 昨天」视图，则跳到新逻辑日的当前时刻。
 */
export function refreshAnchorAfterLogicalDayChange(
  value: Date,
  boundary: TasksDayBoundary,
  logicalTodayYmd: string,
  previousLogicalTodayYmd: string,
): Date {
  if (previousLogicalTodayYmd === logicalTodayYmd) return value;
  const valueYmd = getLogicalLocalYmd(value, boundary);
  const staleFromYmd = addDaysToLogicalYmd(previousLogicalTodayYmd, -1);
  if (valueYmd >= staleFromYmd) {
    return new Date();
  }
  return value;
}

/** 逻辑日 YMD 翻页后：若选中的是旧「今天 / 昨天」，则切到新逻辑日 */
export function refreshYmdFocusAfterLogicalDayChange(
  focusYmd: string,
  logicalTodayYmd: string,
  previousLogicalTodayYmd: string,
): string {
  if (previousLogicalTodayYmd === logicalTodayYmd) return focusYmd;
  const staleFromYmd = addDaysToLogicalYmd(previousLogicalTodayYmd, -1);
  if (focusYmd >= staleFromYmd) {
    return logicalTodayYmd;
  }
  return focusYmd;
}
