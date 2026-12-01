/**
 * 日程/青蛙/矩阵纯函数（无 React）：
 * 矩阵分桶、subjects 组装、青蛙会话 extra 变更、入格预选构造、完成切换决策。
 */
import type { SchedulePendingPlace } from '@/components/tasks/WeeklyFrogSchedule';
import {
  mergeFrogAssignedOn,
  removeFrogAssignedOn,
} from '@/lib/tasks/frog-assignment';
import {
  clearFrogSessionAbandonedOn,
  clearFrogSessionCompletedOn,
  getFrogSessionCompletedOn,
  getIsLongTermProject,
  getIsLongTermTask,
  isFrogAbandonedOn,
  isFrogDoneForToday,
  setFrogSessionAbandonedOn,
  setFrogSessionCompletedOn,
} from '@/lib/tasks/long-term-task';
import {
  isLeafProjectWithoutTasks,
  isMatrixProjectInCurrentWeek,
  projectToFrogTaskRow,
} from '@/lib/tasks/project-frog';
import { isProjectScheduleExpired } from '@/lib/repositories/projects/project-schedule-status';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import {
  isFrogSubjectDeleted,
} from '@/lib/repositories/tasks/frog-completion-events';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  isTaskShelvedStatus,
  isTaskTerminalStatus,
} from '@/lib/repositories/tasks/task.types';
import { getCurrentWeekRange } from '@/lib/repositories/insights/weekly-review';
import { parseRewardPointsFromExtraData } from '@/lib/reward-points';
import { isStandaloneTodoTask } from '@/lib/tasks/standalone-todo-task';
import {
  isMatrixTaskInCurrentWeek,
  isStandaloneTodoOverdue,
  isTaskDueOverdue,
} from '@/lib/tasks/standalone-todo-visibility';
import { logicalYmdToLocalDate } from '@/lib/tasks/tasks-logical-day';
import {
  bucketMatrixTaskByPriority,
  flattenProjectTaskTreeMap,
  getEffectiveTaskPriority,
  trimTaskAcceptanceCriteria,
} from '@/hooks/tasks/tasks-screen-helpers';

export type MatrixGroups = {
  q11: TaskRow[];
  q10: TaskRow[];
  q01: TaskRow[];
  q00: TaskRow[];
};

export type ScheduleSubjects = {
  tasks: TaskRow[];
  projects: ProjectRow[];
  projectFrogIds: Set<string>;
};

export type FrogToggleDecision =
  | { type: 'noop' }
  | { type: 'alert_deleted' }
  | { type: 'reopen_session'; assignYmd: string }
  | { type: 'reopen_entity'; isProjectFrog: boolean }
  | {
      type: 'confirm_long_term';
      titleLabel: string;
      isProjectFrog: boolean;
      assignYmd: string;
    }
  | { type: 'complete_entity'; isProjectFrog: boolean };

function sortMatrixBucket(arr: TaskRow[]): TaskRow[] {
  return arr.slice().sort((a, b) => {
    const doneA = a.status === 'done' || a.status === 'cancelled';
    const doneB = b.status === 'done' || b.status === 'cancelled';
    if (doneA !== doneB) return doneA ? 1 : -1;
    const dueA = a.due_date ? Date.parse(a.due_date) : Number.POSITIVE_INFINITY;
    const dueB = b.due_date ? Date.parse(b.due_date) : Number.POSITIVE_INFINITY;
    if (dueA !== dueB) return dueA - dueB;
    const updA = a.updated_at ? Date.parse(a.updated_at) : 0;
    const updB = b.updated_at ? Date.parse(b.updated_at) : 0;
    return updB - updA;
  });
}

/** 本周四象限矩阵派生（项目树叶子 + API 周任务） */
export function buildMatrixGroups(input: {
  matrixWeekTasks: TaskRow[];
  projectTaskTreeMap: Record<string, TaskTreeNode[]>;
  projects: ProjectRow[];
  logicalTodayYmd: string;
}): MatrixGroups {
  const { matrixWeekTasks, projectTaskTreeMap, projects, logicalTodayYmd } = input;
  const q11: TaskRow[] = [];
  const q10: TaskRow[] = [];
  const q01: TaskRow[] = [];
  const q00: TaskRow[] = [];

  const weekRange = getCurrentWeekRange(logicalYmdToLocalDate(logicalTodayYmd));
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const byId = new Map<string, TaskRow>();

  for (const t of matrixWeekTasks) {
    if (t.status === 'done' || t.status === 'cancelled') continue;
    if (!t.project_id && !t.parent_task_id) continue;
    byId.set(t.id, t);
  }

  for (const t of flattenProjectTaskTreeMap(projectTaskTreeMap)) {
    if (t.status === 'done' || t.status === 'cancelled') continue;
    if (!t.project_id && !t.parent_task_id) continue;
    const projectExtraData = t.project_id ? projectById.get(t.project_id)?.extra_data ?? null : null;
    if (
      !isMatrixTaskInCurrentWeek(t, weekRange.startYmd, weekRange.endYmd, logicalTodayYmd, {
        projectExtraData,
      })
    ) {
      continue;
    }
    byId.set(t.id, t);
  }

  for (const project of projects) {
    const taskCount = (projectTaskTreeMap[project.id] ?? []).length;
    if (!isLeafProjectWithoutTasks(project, taskCount)) continue;
    if (!isMatrixProjectInCurrentWeek(project, weekRange.startYmd, weekRange.endYmd, logicalTodayYmd)) {
      continue;
    }
    byId.set(project.id, projectToFrogTaskRow(project));
  }

  for (const t of byId.values()) {
    bucketMatrixTaskByPriority(t, getEffectiveTaskPriority(t, logicalTodayYmd), {
      q11,
      q10,
      q01,
      q00,
    });
  }

  return {
    q11: sortMatrixBucket(q11),
    q10: sortMatrixBucket(q10),
    q01: sortMatrixBucket(q01),
    q00: sortMatrixBucket(q00),
  };
}

/** 日程表 subjects 查找表 */
export function buildScheduleSubjects(input: {
  standaloneTodos: TaskRow[];
  matrixWeekTasks: TaskRow[];
  projectTaskTreeMap: Record<string, TaskTreeNode[]>;
  projects: ProjectRow[];
}): ScheduleSubjects {
  const map = new Map<string, TaskRow>();
  for (const t of input.standaloneTodos) map.set(t.id, t);
  for (const t of input.matrixWeekTasks) map.set(t.id, t);
  for (const t of flattenProjectTaskTreeMap(input.projectTaskTreeMap)) map.set(t.id, t);
  return {
    tasks: [...map.values()],
    projects: input.projects,
    projectFrogIds: new Set<string>(),
  };
}

export function nextExtraForCompleteFrogSession(
  extra: string | null,
  assignYmd: string,
): string | null {
  return setFrogSessionCompletedOn(extra, assignYmd);
}

export function nextExtraForReopenFrogSession(
  extra: string | null,
  assignYmd: string,
): string | null {
  return getFrogSessionCompletedOn(extra) === assignYmd
    ? clearFrogSessionCompletedOn(extra)
    : extra;
}

export function nextExtraForAbandonFrogDay(
  extra: string | null,
  assignYmd: string,
): string | null {
  const withAbandoned = setFrogSessionAbandonedOn(extra, assignYmd);
  return removeFrogAssignedOn(withAbandoned, assignYmd);
}

export function nextExtraForUnabandonFrogDay(
  extra: string | null,
  assignYmd: string,
): string | null {
  const cleared = clearFrogSessionAbandonedOn(extra);
  return mergeFrogAssignedOn(cleared, assignYmd);
}

export function nextExtraForFrogAssignChange(
  extra: string | null,
  assignYmd: string,
  action: 'assign' | 'unassign',
): string | null {
  return action === 'assign'
    ? mergeFrogAssignedOn(extra, assignYmd)
    : removeFrogAssignedOn(extra, assignYmd);
}

/** 任务入格预选；失败时返回中文原因 */
export function tryBuildSchedulePlaceFromTask(
  task: TaskRow,
  logicalTodayYmd: string,
  projectName?: string | null,
): { ok: true; place: SchedulePendingPlace } | { ok: false; reason: string } {
  if (isTaskShelvedStatus(task.status)) {
    return { ok: false, reason: '已搁置的待办请先激活后再指派到日程表。' };
  }
  const ch = Array.isArray((task as TaskTreeNode).children)
    ? (task as TaskTreeNode).children
    : [];
  const hasOpenChild = ch.length > 0 && ch.some((c) => !isTaskTerminalStatus(c.status));
  if (hasOpenChild) {
    return {
      ok: false,
      reason: '该任务仍有未完成的子任务，请先完成子任务或选择叶子任务。',
    };
  }
  if (isTaskTerminalStatus(task.status)) {
    return { ok: false, reason: '已完成/已取消的任务不能指派为青蛙。' };
  }
  const dueDate = task.due_date?.slice(0, 10) ?? null;
  const standalone = isStandaloneTodoTask(task);
  return {
    ok: true,
    place: {
      kind: 'task',
      id: task.id,
      title: task.title,
      priority: task.priority ?? 0,
      dueDate,
      acceptanceCriteria: trimTaskAcceptanceCriteria(task),
      rewardPoints: parseRewardPointsFromExtraData(task.extra_data),
      projectId: task.project_id,
      projectName: projectName ?? null,
      tagNames: [],
      tags: [],
      isOverdue: standalone
        ? isStandaloneTodoOverdue(task, logicalTodayYmd)
        : isTaskDueOverdue(dueDate ?? '', false, logicalTodayYmd),
    },
  };
}

export function buildSchedulePlaceFromProject(project: ProjectRow, logicalTodayYmd: string): SchedulePendingPlace {
  return {
    kind: 'project',
    id: project.id,
    title: project.name,
    priority: project.priority ?? 0,
    dueDate: project.due_date?.slice(0, 10) ?? null,
    acceptanceCriteria: (project.note ?? '').trim(),
    rewardPoints: parseRewardPointsFromExtraData(project.extra_data),
    projectId: project.id,
    projectName: project.name,
    tagNames: [],
    tags: [],
    isOverdue: isProjectScheduleExpired(project, logicalTodayYmd),
  };
}

/** 青蛙完成切换决策（Alert / 写会话 / 实体完成由 Hook 编排） */
export function resolveFrogToggleDecision(input: {
  current: TaskRow;
  isProjectFrog: boolean;
  assignYmd: string;
  isAssignedOnDay: boolean;
}): FrogToggleDecision {
  const { current, isProjectFrog, assignYmd, isAssignedOnDay } = input;
  if (isTaskShelvedStatus(current.status)) return { type: 'noop' };
  if (isFrogSubjectDeleted(current.extra_data)) return { type: 'alert_deleted' };

  const frogDone = isFrogDoneForToday(current.extra_data, current.status, assignYmd);

  if (frogDone && !isTaskTerminalStatus(current.status)) {
    return { type: 'reopen_session', assignYmd };
  }
  if (frogDone) {
    return { type: 'reopen_entity', isProjectFrog };
  }

  const isLongTerm = isProjectFrog
    ? getIsLongTermProject(current.extra_data)
    : getIsLongTermTask(current.extra_data);
  if (isAssignedOnDay && isLongTerm) {
    const titleLabel =
      (current.title ?? '').trim() || (isProjectFrog ? '该项目' : '该任务');
    return { type: 'confirm_long_term', titleLabel, isProjectFrog, assignYmd };
  }

  return { type: 'complete_entity', isProjectFrog };
}

export function canAbandonFrogDay(current: TaskRow, assignYmd: string): boolean {
  if (isTaskTerminalStatus(current.status) || isTaskShelvedStatus(current.status)) return false;
  if (isFrogSubjectDeleted(current.extra_data)) return false;
  if (isFrogAbandonedOn(current.extra_data, assignYmd)) return false;
  return true;
}

export function canUnabandonFrogDay(current: TaskRow, assignYmd: string): boolean {
  return isFrogAbandonedOn(current.extra_data, assignYmd);
}
