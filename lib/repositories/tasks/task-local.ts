/**
 * 任务仓库本地读与写辅助（3.C.2）
 * 对外仍经 `@/lib/repositories/tasks/task` 或 `@/lib/repositories/tasks` 再导出。
 */

import {
  formatTaskAuditDatetimeLocal,
} from '@/lib/api-mysql-datetime';
import {
  clampPriorityForDeadline,
  resolveTaskDueYmdForPriority,
} from '@/lib/tasks/due-soon-priority-bump';
import {
  frogAssignedBlocksChildMessage,
  hasFrogAssignment,
} from '@/lib/tasks/frog-assignment';
import { ensureLocalRowForWrite } from '@/lib/api-local-row';
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import { isTaskOverdueForList } from '@/lib/tasks/standalone-todo-visibility';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import { getDatabase } from '../../database.native';
import type { TaskCategoryRow, TaskPriority, TaskRow } from './task.types';
import { isTaskShelvedStatus, isTaskTerminalStatus, normalizeTaskPriority } from './task.types';

/**
 * 已指派为青蛙的项目/任务不可再挂子级。
 * 有 parent_task_id 时只校验父任务；否则若挂在项目下则校验项目。
 */
export async function assertHostAllowsNewChild(opts: {
  parentTaskId: string | null;
  projectId: string | null;
}): Promise<void> {
  const parentId = opts.parentTaskId?.trim() || '';
  if (parentId) {
    const parent = await ensureLocalRowForWrite<TaskRow>('tasks', parentId);
    if (parent && hasFrogAssignment(parent.extra_data)) {
      throw new Error(frogAssignedBlocksChildMessage('task'));
    }
    return;
  }
  const projectId = opts.projectId?.trim() || '';
  if (!projectId) return;
  const project = await ensureLocalRowForWrite<{ extra_data: string | null } & Record<string, unknown>>(
    'projects',
    projectId,
  );
  if (project && hasFrogAssignment(project.extra_data)) {
    throw new Error(frogAssignedBlocksChildMessage('project'));
  }
}

/** 临期/过期写库强制紧急（保留重要轴）；搁置/终态不改 */
export function resolveWritableTaskPriority(params: {
  priority: unknown;
  due_date: string | null;
  extra_data: string | null;
  status: string;
  id?: string;
}): TaskPriority {
  const current = normalizeTaskPriority(params.priority);
  if (isTaskShelvedStatus(params.status) || isTaskTerminalStatus(params.status)) return current;
  const todayYmd = getLogicalLocalYmd(new Date(), getDayBoundarySync());
  const dueYmd = resolveTaskDueYmdForPriority({
    due_date: params.due_date,
    extra_data: params.extra_data,
  });
  const probe: TaskRow = {
    id: params.id ?? '_priority_probe',
    project_id: null,
    category_id: null,
    parent_task_id: null,
    title: '',
    description: null,
    note: null,
    status: params.status as TaskRow['status'],
    priority: current,
    due_date: params.due_date,
    completed_at: null,
    created_at: '',
    updated_at: '',
    sync_status: 'synced',
    extra_data: params.extra_data,
    sort_order: 0,
  };
  return clampPriorityForDeadline(current, todayYmd, dueYmd, {
    overdue: isTaskOverdueForList(probe, todayYmd),
  });
}

export type TaskTreeNode = TaskRow & { children: TaskTreeNode[] };

export function sqlLocalNow(): string {
  return formatTaskAuditDatetimeLocal();
}

export async function readLocalTasksVisible(): Promise<TaskRow[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TaskRow>(
    `SELECT * FROM tasks WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

export async function readLocalTaskCategoriesVisible(): Promise<TaskCategoryRow[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TaskCategoryRow>(
    `SELECT * FROM task_categories WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

/** 任务列表：仅读本地 SQLite（后端拉取逻辑待重写） */
export async function loadAllTasks(_opts?: { forceRefresh?: boolean }): Promise<TaskRow[]> {
  return readLocalTasksVisible();
}

export function sortTasksForProjectList(rows: TaskRow[]): TaskRow[] {
  return [...rows].sort((a, b) => {
    const sa = a.sort_order ?? 0;
    const sb = b.sort_order ?? 0;
    if (sa !== sb) return sa - sb;
    const pa = a.priority ?? 0;
    const pb = b.priority ?? 0;
    if (pa !== pb) return pb - pa;
    const da = a.due_date ? Date.parse(a.due_date) : Number.POSITIVE_INFINITY;
    const db = b.due_date ? Date.parse(b.due_date) : Number.POSITIVE_INFINITY;
    if (da !== db) return da - db;
    return compareDatetimeDesc(a.updated_at, b.updated_at);
  });
}

export function collectSubtreeIds(all: TaskRow[], rootId: string): Set<string> {
  const ids = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of all) {
      const parent = row.parent_task_id;
      if (parent && ids.has(String(parent)) && !ids.has(String(row.id))) {
        ids.add(String(row.id));
        changed = true;
      }
    }
  }
  return ids;
}

export async function getNextTaskSortOrderForSiblings(
  db: Awaited<ReturnType<typeof getDatabase>>,
  projectId: string | null,
  parentTaskId: string | null
): Promise<number> {
  const row = await db.getFirstAsync<{ m: number | null }>(
    `SELECT COALESCE(MAX(sort_order), 0) + 1 AS m
       FROM tasks
       WHERE IFNULL(project_id, '') = IFNULL(?, '')
        AND IFNULL(parent_task_id, '') = IFNULL(?, '')`,
    [projectId ?? '', parentTaskId ?? '']
  );
  return Number(row?.m ?? 1);
}

export function buildTaskTree(rows: TaskRow[]) {
  const map = new Map<string, TaskTreeNode>();
  const roots: TaskTreeNode[] = [];

  rows.forEach(row => map.set(String(row.id), { ...row, children: [] }));

  rows.forEach(row => {
    const node = map.get(String(row.id))!;
    const parentId = row.parent_task_id ? String(row.parent_task_id).trim() : '';
    if (parentId && map.has(parentId)) {
      map.get(parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}
