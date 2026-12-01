/**
 * 习惯详情 · 纯工具与色板常量（1.G.5）
 */
import { addDaysToYmd } from '@/lib/date';
import {
  habitBoundToTask,
  isHabitDayGoalMet,
  isTaskTerminalStatus,
  loadProjectById,
  loadTasks,
  type HabitRow,
} from '@/hooks/tasks/habit-detail-entity-writes';

export const HEAT0 = '#EFEADD';
export const HEAT_ON = '#B7CC9B';
export const HEAT_MID = '#83A473';
export const HEAT_DEEP = '#4D7550';
export const HEAT_MISS = '#F3E7DF';
export const HEAT_LEGEND = [HEAT0, HEAT_ON, HEAT_MID, HEAT_DEEP] as const;

export const BG = '#F4F0E8';
export const CARD = '#FFFCF5';
export const CARD_BORDER = '#D8CDBB';
export const TEXT_MAIN = '#202A25';
export const TEXT_MUTED = '#7A857D';
export const BLUE = '#4F7C51';
export const GREEN_TEXT = '#4F7450';
export const CAL_DAY_EMPTY = HEAT0;
export const SUN_RING = '#D6974B';
export const BREAK_GOAL_MET = HEAT_MID;
export const BREAK_GOAL_FAIL = HEAT_MISS;

export type LinkedProjectInfo = {
  projectId: string;
  name: string;
  done: number;
  total: number;
  subtitle: string;
};

export function pickParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function checkInsMapsEqual(a: Record<string, number>, b: Record<string, number>): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const k of aKeys) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

export function habitOverviewEqual(a: HabitRow | null, b: HabitRow | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.icon === b.icon &&
    a.context === b.context &&
    a.note === b.note &&
    a.tag === b.tag &&
    a.extra_data === b.extra_data &&
    a.updated_at === b.updated_at
  );
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export function toYMD(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseExtra(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const p = JSON.parse(raw) as unknown;
    if (p && typeof p === 'object' && !Array.isArray(p)) return p as Record<string, unknown>;
  } catch {
    /* ignore */
  }
  return {};
}

export function normalizeCheckIns(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = Math.floor(v);
    else if (v === true) out[k] = 1;
  }
  return out;
}

export function monthMatrix(year: number, month0: number): { leadingBlank: number; daysInMonth: number } {
  const first = new Date(year, month0, 1);
  const dow = first.getDay();
  const leadingBlank = dow === 0 ? 6 : dow - 1;
  const daysInMonth = new Date(year, month0 + 1, 0).getDate();
  return { leadingBlank, daysInMonth };
}

export function completionHeat(count: number, emptyBackground: string): string {
  if (count <= 0) return emptyBackground;
  if (count === 1) return HEAT_ON;
  if (count === 2) return HEAT_MID;
  return HEAT_DEEP;
}

export function completionBreakDay(
  count: number,
  dailyGoal: number | null,
  emptyBackground: string,
  hasDayRecord: boolean,
  ymd: string,
  logicalTodayYmd: string,
): string {
  if (!hasDayRecord) {
    if (ymd === logicalTodayYmd) return emptyBackground;
    if (ymd < logicalTodayYmd) return BREAK_GOAL_FAIL;
    return emptyBackground;
  }
  if (isHabitDayGoalMet({ kind: 'break', todayCount: count, dailyGoal, hasDayRecord: true })) {
    return count <= 0 ? BREAK_GOAL_MET : HEAT_DEEP;
  }
  return BREAK_GOAL_FAIL;
}

export function needsLightTextOnHeat(fill: string): boolean {
  return fill === HEAT_MID || fill === HEAT_DEEP;
}

export function formatRecentDayLabel(ymd: string, logicalTodayYmd: string): string {
  if (ymd === logicalTodayYmd) return '今天';
  if (ymd === addDaysToYmd(logicalTodayYmd, -1)) return '昨天';
  return ymd.slice(5).replace('-', '/');
}

export async function loadLinkedProjectForHabit(habitId: string): Promise<LinkedProjectInfo | null> {
  const tasks = await loadTasks();
  const bound = tasks.filter((t) => habitBoundToTask(t.extra_data, habitId) && t.project_id);
  if (bound.length === 0) return null;
  const byProject = new Map<string, typeof bound>();
  for (const t of bound) {
    const pid = t.project_id!;
    const arr = byProject.get(pid) ?? [];
    arr.push(t);
    byProject.set(pid, arr);
  }
  let bestId = '';
  let bestLen = 0;
  for (const [pid, ts] of byProject) {
    if (ts.length > bestLen) {
      bestId = pid;
      bestLen = ts.length;
    }
  }
  if (!bestId) return null;
  const project = await loadProjectById(bestId);
  if (!project) return null;
  const all = tasks.filter((t) => t.project_id === bestId);
  const done = all.filter((t) => t.status === 'done').length;
  const openBound = bound.filter((t) => t.project_id === bestId && !isTaskTerminalStatus(t.status)).length;
  return {
    projectId: bestId,
    name: project.name,
    done,
    total: all.length,
    subtitle: `${done} / ${all.length} 任务${openBound > 0 ? ` · ${openBound} 项绑定进行中` : ''}`,
  };
}
