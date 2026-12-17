import {
  getFrogAssignedDates,
  removeFrogAssignedOn,
} from '@/lib/tasks/frog-assignment';
import { setFrogSessionAbandonedOn } from '@/lib/tasks/long-term-task';
import {
  compareYmd,
  projectHasScheduleBounds,
} from '@/lib/repositories/projects/project-schedule-status';
import {
  isProjectActiveStatus,
  normalizeProjectStatus,
  type ProjectStatus,
  type ProjectRow,
} from '@/lib/repositories/projects/project.types';
import {
  isTaskShelvedStatus,
  isTaskTerminalStatus,
  type TaskStatus,
} from '@/lib/repositories/tasks/task.types';
import { parseScheduleMetaFromExtra, scheduleMetaToYmdBounds } from '@/lib/schedule';

/** 放弃时间：写入 extra_data.cancelled_at（YYYY-MM-DD） */
export const CANCELLED_AT_KEY = 'cancelled_at';

export type WorkflowAutoStatus = 'todo' | 'doing' | 'blocked';

function parseExtraObject(extraData: string | null | undefined): Record<string, unknown> {
  if (!extraData) return {};
  try {
    const parsed = JSON.parse(extraData) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function getCancelledAtYmd(extraData: string | null | undefined): string | null {
  const raw = parseExtraObject(extraData)[CANCELLED_AT_KEY];
  if (typeof raw !== 'string') return null;
  const ymd = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : null;
}

export function mergeCancelledAt(extraData: string | null | undefined, ymd: string): string {
  const current = parseExtraObject(extraData);
  return JSON.stringify({ ...current, [CANCELLED_AT_KEY]: ymd });
}

/**
 * 放弃待办：写入 cancelled_at，清掉当日及未来青蛙指派；
 * 若当日曾指派则标 abandoned（课表占用保留，避免再冒出「任务」虚块）。
 */
export function nextExtraForCancelStandaloneTodo(
  extraData: string | null | undefined,
  todayYmd: string,
): string {
  let extra: string | null = mergeCancelledAt(extraData, todayYmd);
  const dates = getFrogAssignedDates(extra);
  const hadToday = dates.includes(todayYmd);
  for (const d of dates) {
    if (d >= todayYmd) {
      extra = removeFrogAssignedOn(extra, d);
    }
  }
  if (hadToday) {
    extra = setFrogSessionAbandonedOn(extra, todayYmd);
  }
  return extra ?? mergeCancelledAt(null, todayYmd);
}

export function clearCancelledAt(extraData: string | null | undefined): string | null {
  const current = parseExtraObject(extraData);
  if (!(CANCELLED_AT_KEY in current)) return extraData ?? null;
  const { [CANCELLED_AT_KEY]: _removed, ...rest } = current;
  return Object.keys(rest).length === 0 ? null : JSON.stringify(rest);
}

export function hasFrogAssignment(extraData: string | null | undefined): boolean {
  return getFrogAssignedDates(extraData ?? null).length > 0;
}

/**
 * 自动推导活跃态：受阻 > 已指派(进行中) > 待办。
 * 终态 / 搁置由用户手控，不自动改写。
 */
export function deriveAutoWorkflowStatus(params: {
  assigned: boolean;
  blocked: boolean;
}): WorkflowAutoStatus {
  if (params.blocked) return 'blocked';
  if (params.assigned) return 'doing';
  return 'todo';
}

export function deriveTaskStatusAfterWorkflow(params: {
  current: TaskStatus | string;
  assigned: boolean;
  blocked: boolean;
}): TaskStatus {
  if (isTaskTerminalStatus(params.current) || isTaskShelvedStatus(params.current)) {
    return params.current as TaskStatus;
  }
  return deriveAutoWorkflowStatus(params);
}

export function deriveProjectStatusAfterWorkflow(params: {
  current: ProjectStatus | string;
  assigned: boolean;
  blocked: boolean;
}): ProjectStatus {
  const current = normalizeProjectStatus(params.current);
  if (current === 'done' || current === 'cancelled' || current === 'shelved') {
    return current;
  }
  return deriveAutoWorkflowStatus(params);
}

function entityHasScheduleOrDue(params: {
  due_date: string | null | undefined;
  extra_data: string | null | undefined;
}): boolean {
  if (params.due_date?.trim()) return true;
  const bounds = scheduleMetaToYmdBounds(
    parseScheduleMetaFromExtra(params.extra_data ?? null),
    params.due_date ?? null,
  );
  return !!(bounds.startYmd || bounds.endYmd);
}

/**
 * 已放弃实体是否应收进收集箱：
 * - 有放弃日（cancelled_at，缺省可回退 fallbackCancelledYmd）：次日即归档（不要求日程）
 * - 无放弃日但有截止/区间：结束日过后也可归档（兼容旧数据）
 */
export function shouldArchiveCancelledEntity(params: {
  status: string;
  due_date: string | null | undefined;
  extra_data: string | null | undefined;
  todayYmd: string;
  /** 项目可用现成过期判断；任务不传 */
  project?: ProjectRow | null;
  /** 无 cancelled_at 时回退（通常取 updated_at 的 ymd） */
  fallbackCancelledYmd?: string | null;
}): boolean {
  const status = String(params.status ?? '');
  const isCancelled =
    status === 'cancelled' || normalizeProjectStatus(status) === 'cancelled';
  if (!isCancelled) return false;

  const cancelledAtRaw = getCancelledAtYmd(params.extra_data);
  const fallbackYmd =
    typeof params.fallbackCancelledYmd === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.fallbackCancelledYmd.trim())
      ? params.fallbackCancelledYmd.trim()
      : null;
  const cancelledAt = cancelledAtRaw ?? fallbackYmd;

  // 有放弃日：只按「次日」归档，当天即使日程已过期也留在列表
  if (cancelledAt != null) {
    return compareYmd(params.todayYmd, cancelledAt) > 0;
  }

  // 无放弃日（旧数据）：有日程且已过结束日才归档
  if (!entityHasScheduleOrDue(params)) return false;
  const bounds = params.project
    ? scheduleMetaToYmdBounds(
        parseScheduleMetaFromExtra(params.project.extra_data),
        params.project.due_date,
      )
    : scheduleMetaToYmdBounds(
        parseScheduleMetaFromExtra(params.extra_data ?? null),
        params.due_date ?? null,
      );
  return !!(bounds.endYmd && compareYmd(params.todayYmd, bounds.endYmd) > 0);
}

export function projectRowHasScheduleOrDue(project: ProjectRow): boolean {
  if (project.due_date?.trim()) return true;
  return projectHasScheduleBounds(project);
}

/** 临期优先级 bump：仅活跃项目 */
export function isProjectPriorityBumpEligible(status: string): boolean {
  return isProjectActiveStatus(status);
}
