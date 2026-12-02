/**
 * 项目进度燃料 · 绑定解析 / 合并（3.C.4）。
 * 口径与计入窗口见同目录 project-progress-habits.ts 门面头注释。
 */
import { ymdFromDatetime } from '@/lib/api-mysql-datetime';
import { isValidYmd } from '@/lib/date';
import type { HabitKind } from '@/lib/repositories/habits/habit-kind';
import {
  parseProjectExtraData,
  type ProjectExtraDataBag,
} from './project-extra-data';

export const PROGRESS_HABIT_BINDINGS_KEY = 'progress_habit_bindings';

/** target_days 合法范围；解析时非法条目丢弃（作快照/回退） */
export const PROGRESS_HABIT_TARGET_DAYS_MIN = 1;
export const PROGRESS_HABIT_TARGET_DAYS_MAX = 365;

export type ProjectProgressHabitBinding = {
  habitId: string;
  /** 绑定时快照或回退目标；评价时优先用习惯自身目标 */
  targetDays: number;
  /** 计入打卡的起始逻辑日（含当日）；首次绑定写入 */
  sinceYmd?: string;
};

export type ProgressFuelMode =
  | 'build_days'
  | 'build_times'
  | 'build_consecutive'
  | 'break_consecutive'
  | 'fallback_days';

export type ProjectProgressHabitBindingCheck = {
  habitId: string;
  title: string;
  kind: HabitKind | 'unknown';
  mode: ProgressFuelMode;
  /** 展示用：养成 / 戒除 */
  kindLabel: string;
  /** 展示用短说明，如「养成 12/21 天」「戒除连续 5/30 天」 */
  progressCaption: string;
  unitLabel: string;
  targetDays: number;
  doneDays: number;
  /** 习惯已删除或不存在 */
  missing: boolean;
  ratio: number;
};

export type ProjectProgressHabitsEvaluation = {
  bindings: ProjectProgressHabitBinding[];
  checks: ProjectProgressHabitBindingCheck[];
  /** 兼容旧字段：各轨 done 之和（单位可能混杂，仅作摘要） */
  doneDays: number;
  targetDays: number;
  /** 无有效 binding 时为 null（不展示习惯轨） */
  ratio: number | null;
  full: boolean;
};

export type ProjectProgressHabitsNotifyUpdate = {
  projectId: string;
  projectName: string;
  evaluation: ProjectProgressHabitsEvaluation;
  /** 相对会话内上次缓存，是否刚变为满进度 */
  becameFull: boolean;
};

export type ProjectProgressHabitsNotifyResult = {
  updates: ProjectProgressHabitsNotifyUpdate[];
};

export function clampTargetDays(raw: unknown): number | null {
  let n: number | null = null;
  if (typeof raw === 'number' && Number.isFinite(raw)) n = raw;
  else if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) n = parsed;
  }
  if (n == null) return null;
  const rounded = Math.round(n);
  if (rounded < PROGRESS_HABIT_TARGET_DAYS_MIN || rounded > PROGRESS_HABIT_TARGET_DAYS_MAX) {
    return null;
  }
  return rounded;
}

export function parseSinceYmd(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const t = raw.trim();
  return isValidYmd(t) ? t : undefined;
}

function normalizeBindingList(raw: unknown): ProjectProgressHabitBinding[] {
  if (!Array.isArray(raw)) return [];
  const byHabit = new Map<string, ProjectProgressHabitBinding>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const habitRaw = row.habit_id ?? row.habitId;
    if (typeof habitRaw !== 'string') continue;
    const habitId = habitRaw.trim();
    if (!habitId) continue;
    const targetDays = clampTargetDays(row.target_days ?? row.targetDays);
    if (targetDays == null) continue;
    const sinceYmd = parseSinceYmd(row.since_ymd ?? row.sinceYmd);
    // 同一 habit_id 后写覆盖
    byHabit.set(habitId, {
      habitId,
      targetDays,
      ...(sinceYmd ? { sinceYmd } : {}),
    });
  }
  return [...byHabit.values()];
}

/** 首次绑定写入 sinceYmd；已有绑定保留原 sinceYmd */
export function stampProgressHabitBindingsSinceYmd(
  bindings: readonly ProjectProgressHabitBinding[],
  sinceYmd: string,
  previous?: readonly ProjectProgressHabitBinding[] | null,
): ProjectProgressHabitBinding[] {
  const anchor = parseSinceYmd(sinceYmd);
  const prevById = new Map((previous ?? []).map((b) => [b.habitId, b]));
  return bindings.map((b) => {
    const prev = prevById.get(b.habitId);
    const kept = prev?.sinceYmd || b.sinceYmd || anchor;
    return kept ? { ...b, sinceYmd: kept } : { ...b };
  });
}

/** 仅保留 sinceYmd（含）之后的打卡 */
export function filterCheckInsSinceYmd(
  checkIns: Record<string, number>,
  sinceYmd: string | null | undefined,
): Record<string, number> {
  const since = parseSinceYmd(sinceYmd ?? undefined);
  if (!since) return checkIns;
  const out: Record<string, number> = {};
  for (const [ymd, count] of Object.entries(checkIns)) {
    if (ymd >= since) out[ymd] = count;
  }
  return out;
}

export function resolveBindingSinceYmd(
  binding: ProjectProgressHabitBinding,
  projectCreatedAt?: string | null,
): string | undefined {
  if (binding.sinceYmd) return binding.sinceYmd;
  return ymdFromDatetime(projectCreatedAt) ?? undefined;
}

export function parseProgressHabitBindings(
  extraData: string | null | undefined,
): ProjectProgressHabitBinding[] {
  const extra = parseProjectExtraData(extraData ?? null);
  return normalizeBindingList(extra[PROGRESS_HABIT_BINDINGS_KEY]);
}

export function projectHasProgressHabit(
  extraData: string | null | undefined,
  habitId: string,
): boolean {
  const trimmed = habitId.trim();
  if (!trimmed) return false;
  return parseProgressHabitBindings(extraData).some((b) => b.habitId === trimmed);
}

export function mergeProgressHabitBindingsIntoExtraData(
  extra: ProjectExtraDataBag | string | null | undefined,
  bindings: readonly ProjectProgressHabitBinding[] | null | undefined,
): ProjectExtraDataBag {
  const base: ProjectExtraDataBag =
    typeof extra === 'string' || extra == null
      ? parseProjectExtraData(typeof extra === 'string' ? extra : null)
      : { ...extra };
  const normalized = normalizeBindingList(
    (bindings ?? []).map((b) => ({
      habit_id: b.habitId,
      target_days: b.targetDays,
      since_ymd: b.sinceYmd,
    })),
  );
  if (normalized.length === 0) {
    delete base[PROGRESS_HABIT_BINDINGS_KEY];
  } else {
    base[PROGRESS_HABIT_BINDINGS_KEY] = normalized.map((b) => ({
      habit_id: b.habitId,
      target_days: b.targetDays,
      ...(b.sinceYmd ? { since_ymd: b.sinceYmd } : {}),
    }));
  }
  return base;
}

export function mergeProgressHabitBindingsIntoExtraDataString(
  extraData: string | null | undefined,
  bindings: readonly ProjectProgressHabitBinding[] | null | undefined,
): string | null {
  const next = mergeProgressHabitBindingsIntoExtraData(extraData, bindings);
  if (Object.keys(next).length === 0) return null;
  return JSON.stringify(next);
}

