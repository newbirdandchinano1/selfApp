/**
 * 项目进度燃料 · 打卡后通知 / 校验 / 文案（3.C.4）。
 */
import { getCheckInsMapByHabitId } from '@/lib/repositories/habits/habit-check-in';
import { parseHabitKind } from '@/lib/repositories/habits/habit-kind';
import { getHabitById } from '@/lib/repositories/habits/habit';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import { getLogicalLocalYmd, loadTasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import { getProjects } from './project';
import type { ProjectRow } from './project.types';
import {
  clampTargetDays,
  parseProgressHabitBindings,
  parseSinceYmd,
  projectHasProgressHabit,
  type ProjectProgressHabitBinding,
  type ProjectProgressHabitsEvaluation,
  type ProjectProgressHabitsNotifyResult,
  type ProjectProgressHabitsNotifyUpdate,
} from './project-progress-habits-bindings';
import { evaluateProjectProgressHabits } from './project-progress-habits-evaluate';

/** 会话内上次评价缓存：用于判断「刚满」；撤销导致未满时清除 */
const lastFullByProjectId = new Map<string, boolean>();

export function formatProjectProgressHabitsFullMessage(
  updates: readonly ProjectProgressHabitsNotifyUpdate[],
): string {
  const full = updates.filter((u) => u.becameFull);
  if (full.length === 0) return '';
  if (full.length === 1) {
    return `「${full[0].projectName}」习惯进度已满，可考虑结案`;
  }
  const names = full.map((u) => `「${u.projectName}」`).join('、');
  return `${names}习惯进度已满，可考虑结案`;
}

function isActiveProject(project: ProjectRow): boolean {
  const s = String(project.status ?? '');
  return (
    s === 'todo' ||
    s === 'doing' ||
    s === 'blocked' ||
    s === 'active'
  );
}

/**
 * 习惯打卡（或撤销）后：重算绑定了该习惯的活跃项目进度。
 * 不归档、不写履历。silent 时只更新缓存（撤销回落），不标 becameFull。
 */
export async function notifyProjectsProgressHabitsAfterCheckIn(
  habitId: string,
  options?: {
    logicalTodayYmd?: string;
    /** 撤销打卡等：只重算，不产生「刚满」提示 */
    silent?: boolean;
  },
): Promise<ProjectProgressHabitsNotifyResult> {
  const trimmed = habitId.trim();
  if (!trimmed) return { updates: [] };

  const boundary = await loadTasksDayBoundary();
  const logicalTodayYmd =
    options?.logicalTodayYmd ?? getLogicalLocalYmd(new Date(), boundary);

  const projects = await getProjects();
  const candidates = projects.filter(
    (p) => isActiveProject(p) && projectHasProgressHabit(p.extra_data, trimmed),
  );
  if (candidates.length === 0) return { updates: [] };

  const habitIds = new Set<string>();
  for (const project of candidates) {
    for (const b of parseProgressHabitBindings(project.extra_data)) {
      habitIds.add(b.habitId);
    }
  }

  const habitById = new Map<string, HabitRow | null>();
  const checkInsByHabitId = new Map<string, Record<string, number>>();
  await Promise.all(
    [...habitIds].map(async (id) => {
      habitById.set(id, await getHabitById(id));
      checkInsByHabitId.set(id, await getCheckInsMapByHabitId(id));
    }),
  );

  const updates: ProjectProgressHabitsNotifyUpdate[] = [];
  for (const project of candidates) {
    try {
      const evaluation = await evaluateProjectProgressHabits(project.extra_data, {
        logicalTodayYmd,
        habitById,
        checkInsByHabitId,
        projectCreatedAt: project.created_at,
      });
      if (evaluation.ratio == null && evaluation.checks.length === 0) continue;

      const wasFull = lastFullByProjectId.get(project.id) === true;
      let becameFull = false;
      if (options?.silent) {
        lastFullByProjectId.set(project.id, evaluation.full);
      } else if (evaluation.full && !wasFull) {
        becameFull = true;
        lastFullByProjectId.set(project.id, true);
      } else {
        lastFullByProjectId.set(project.id, evaluation.full);
      }

      updates.push({
        projectId: project.id,
        projectName: project.name.trim() || '未命名项目',
        evaluation,
        becameFull,
      });
    } catch (err) {
      console.warn('项目习惯进度重算失败', project.id, err);
    }
  }

  return { updates };
}

/** 测试或登出时可清「刚满」缓存 */
export function clearProjectProgressHabitsFullCache(): void {
  lastFullByProjectId.clear();
}

/** 可否作为项目进度燃料：养成 / 戒除均可（有无自身目标走双轨）；周期配额不纳入 */
export function isHabitEligibleForProjectProgress(habit: Pick<HabitRow, 'extra_data'>): boolean {
  const kind = parseHabitKind(habit.extra_data);
  return kind === 'build' || kind === 'break';
}

/** 供选择器：全部养成/戒除；已选中的仍保留以便取消（含已改成配额的） */
export function filterHabitsForProjectProgressPicker(
  habits: HabitRow[],
  selectedIds: readonly string[],
): HabitRow[] {
  const selected = new Set(selectedIds);
  return habits.filter((h) => selected.has(h.id) || isHabitEligibleForProjectProgress(h));
}

export type ProgressHabitBindingsSaveValidation =
  | { ok: true; bindings: ProjectProgressHabitBinding[] }
  | { ok: false; message: string };

/** 保存前校验：须有合法快照天数；空列表合法；保留 sinceYmd */
export function validateProgressHabitBindingsForSave(
  bindings: readonly {
    habitId: string;
    targetDays: number | string;
    sinceYmd?: string;
  }[],
): ProgressHabitBindingsSaveValidation {
  if (bindings.length === 0) return { ok: true, bindings: [] };
  const seen = new Set<string>();
  const next: ProjectProgressHabitBinding[] = [];
  for (const row of bindings) {
    const habitId = typeof row.habitId === 'string' ? row.habitId.trim() : '';
    if (!habitId) {
      return { ok: false, message: '推进进度习惯无效，请重新选择。' };
    }
    if (seen.has(habitId)) continue;
    seen.add(habitId);
    const targetDays = clampTargetDays(row.targetDays);
    if (targetDays == null) {
      return {
        ok: false,
        message: '推进进度的目标天数须为 1～365 的整数。',
      };
    }
    const sinceYmd = parseSinceYmd(row.sinceYmd);
    next.push({
      habitId,
      targetDays,
      ...(sinceYmd ? { sinceYmd } : {}),
    });
  }
  return { ok: true, bindings: next };
}

export function formatProjectProgressHabitsRemainMessage(
  evaluation: ProjectProgressHabitsEvaluation,
): string {
  if (evaluation.ratio == null || evaluation.full) return '';
  const parts = evaluation.checks
    .filter((c) => !c.missing && c.ratio < 1)
    .map((c) => {
      const remain = Math.max(0, c.targetDays - c.doneDays);
      if (c.mode === 'break_consecutive' || c.mode === 'build_consecutive') {
        return `${c.title}连续 ${remain}${c.unitLabel}`;
      }
      return `${c.title} ${remain}${c.unitLabel}`;
    });
  if (parts.length === 0) return '';
  return `任务已齐，推进进度还差：${parts.join('、')}`;
}
