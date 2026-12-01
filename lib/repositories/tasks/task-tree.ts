/**
 * 任务树 / 项目归属 / 父任务联动 / 完成度统计（3.C.2）
 * 对外仍经 `@/lib/repositories/tasks/task` 或 `@/lib/repositories/tasks` 再导出。
 */

import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { persistTaskPatchToApi } from '@/lib/tasks/task-api-write';
import { getDatabase } from '../../database.native';
import type { TaskRow } from './task.types';
import { isTaskShelvedStatus, isTaskTerminalStatus } from './task.types';
import {
  buildTaskTree,
  collectSubtreeIds,
  loadAllTasks,
  sortTasksForProjectList,
  sqlLocalNow,
  type TaskTreeNode,
} from './task-local';
import { getTaskById } from './task-reads';

export type { TaskTreeNode } from './task-local';

export async function countIncompleteDescendantTasks(rootTaskId: string): Promise<number> {
  const all = await loadAllTasks();
  const subtree = collectSubtreeIds(all, rootTaskId);
  subtree.delete(rootTaskId);
  return all.filter(
    t => subtree.has(String(t.id)) && t.status !== 'done' && t.status !== 'cancelled',
  ).length;
}

/** 可选为父任务的任务：同项目内、排除自身及其全部子孙（防环） */
export async function getEligibleParentTaskCandidates(taskId: string): Promise<TaskRow[]> {
  const current = await getTaskById(taskId);
  if (!current) return [];

  const all = await loadAllTasks();
  const excluded = collectSubtreeIds(all, taskId);

  const pool = current.project_id
    ? collectTasksForProject(all, current.project_id.trim())
    : all.filter(t => t.project_id || t.parent_task_id);

  return sortTasksForProjectList(pool.filter(t => !excluded.has(String(t.id))));
}

export type ParentTaskCascadeChange = Pick<TaskRow, 'id' | 'status' | 'completed_at' | 'title' | 'extra_data'>;

function areAllDirectChildrenTerminal(rows: TaskRow[], parentId: string): boolean {
  const children = rows.filter(t => t.parent_task_id === parentId);
  if (children.length === 0) return false;
  return children.every(t => isTaskTerminalStatus(t.status));
}

/**
 * 子任务勾选完成/恢复后，沿父链自动完成或恢复父任务（仅看直接子任务）。
 */
export async function cascadeParentTaskStatusAfterChildChange(
  childTaskId: string,
  childMarkedDone: boolean,
): Promise<ParentTaskCascadeChange[]> {
  const all = await loadAllTasks();
  const byId = new Map(all.map(t => [t.id, t]));
  const child = byId.get(childTaskId);
  if (!child?.parent_task_id) return [];

  const changes: ParentTaskCascadeChange[] = [];
  let parentId: string | null = child.parent_task_id;

  while (parentId) {
    const parent = byId.get(parentId);
    if (!parent) break;

    if (childMarkedDone) {
      if (isTaskShelvedStatus(parent.status)) break;
      if (isTaskTerminalStatus(parent.status)) {
        parentId = parent.parent_task_id;
        continue;
      }
      if (!areAllDirectChildrenTerminal(all, parentId)) break;

      const completedAt = formatTaskAuditDatetimeLocal();
      await persistTaskPatchToApi(
        parentId,
        { status: 'done', completed_at: completedAt },
        parent as Record<string, unknown>,
      );
      const nextParent = { ...parent, status: 'done' as const, completed_at: completedAt };
      byId.set(parentId, nextParent);
      const idx = all.findIndex(t => t.id === parentId);
      if (idx >= 0) all[idx] = nextParent;
      changes.push({
        id: parentId,
        status: 'done',
        completed_at: completedAt,
        title: parent.title,
        extra_data: parent.extra_data,
      });
      parentId = parent.parent_task_id;
      continue;
    }

    if (!isTaskTerminalStatus(parent.status)) break;

    await persistTaskPatchToApi(
      parentId,
      { status: 'todo', completed_at: null },
      parent as Record<string, unknown>,
    );
    const nextParent = { ...parent, status: 'todo' as const, completed_at: null };
    byId.set(parentId, nextParent);
    const idx = all.findIndex(t => t.id === parentId);
    if (idx >= 0) all[idx] = nextParent;
    changes.push({
      id: parentId,
      status: 'todo',
      completed_at: null,
      title: parent.title,
      extra_data: parent.extra_data,
    });
    parentId = parent.parent_task_id;
  }

  return changes;
}

export async function countIncompleteTasksByProjectId(projectId: string): Promise<number> {
  const all = await loadAllTasks();
  return all.filter(
    t => t.project_id === projectId && t.status !== 'done' && t.status !== 'cancelled',
  ).length;
}

/** 统计项目下任务完成度（不含已取消）；用于愿景「目标」关联项目进度 */
export async function getTaskCompletionStatsByProjectId(
  projectId: string
): Promise<{ total: number; completed: number }> {
  const all = await loadAllTasks().then(rows => rows.filter(t => t.project_id === projectId));
  let total = 0;
  let completed = 0;
  for (const t of all) {
    if (t.status === 'cancelled') continue;
    total += 1;
    if (t.status === 'done') completed += 1;
  }
  return { total, completed };
}

/** 多个项目任务完成度汇总（愿景「目标」多项目关联） */
export async function getTaskCompletionStatsByProjectIds(
  projectIds: string[]
): Promise<{ total: number; completed: number }> {
  const unique = [...new Set(projectIds.map(id => id.trim()).filter(Boolean))];
  if (unique.length === 0) return { total: 0, completed: 0 };
  const stats = await Promise.all(unique.map(id => getTaskCompletionStatsByProjectId(id)));
  return stats.reduce(
    (acc, s) => ({ total: acc.total + s.total, completed: acc.completed + s.completed }),
    { total: 0, completed: 0 },
  );
}

export async function deleteTasksByProjectId(projectId: string) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE tasks
     SET updated_at = ?, sync_status = 'pending_delete'
     WHERE project_id = ?`,
    [sqlLocalNow(), projectId],
  );
}

function buildProjectTaskTree(rows: TaskRow[]): TaskTreeNode[] {
  return buildTaskTree(sortTasksForProjectList(rows));
}

/** 由扁平任务行按 parent_task_id 重组树（父缺失时该节点升为根） */
export function buildTaskTreeFromRows(rows: TaskRow[]): TaskTreeNode[] {
  return buildProjectTaskTree(rows);
}

export function countTaskTreeNodes(nodes: TaskTreeNode[]): number {
  let n = 0;
  const walk = (list: TaskTreeNode[]) => {
    for (const node of list) {
      n += 1;
      const ch = Array.isArray(node.children) ? node.children : [];
      if (ch.length > 0) walk(ch);
    }
  };
  walk(nodes);
  return n;
}

function normalizeTaskProjectId(projectId: string | null | undefined): string {
  return typeof projectId === 'string' ? projectId.trim() : '';
}

/** 含 project_id 直接归属 + 向下子树 + 向上祖先链（父任务可能缺 project_id 但仍被子女引用） */
export function collectTasksForProject(all: TaskRow[], projectId: string): TaskRow[] {
  const pid = projectId.trim();
  if (!pid) return [];

  const byId = new Map<string, TaskRow>();
  for (const t of all) {
    byId.set(String(t.id), t);
  }

  const included = new Set<string>();
  for (const t of all) {
    if (normalizeTaskProjectId(t.project_id) === pid) {
      included.add(String(t.id));
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const t of all) {
      const id = String(t.id);
      if (included.has(id)) continue;
      const parentId = t.parent_task_id ? String(t.parent_task_id).trim() : '';
      if (parentId && included.has(parentId)) {
        included.add(id);
        changed = true;
      }
    }
  }

  for (const id of [...included]) {
    let parentId = byId.get(id)?.parent_task_id
      ? String(byId.get(id)!.parent_task_id).trim()
      : '';
    while (parentId) {
      if (!included.has(parentId)) {
        included.add(parentId);
      }
      const parent = byId.get(parentId);
      parentId = parent?.parent_task_id ? String(parent.parent_task_id).trim() : '';
    }
  }

  return all.filter(t => included.has(String(t.id)));
}

export async function getTasksByProjectId(projectId: string, opts?: { forceRefresh?: boolean }) {
  const all = await loadAllTasks(opts);
  return buildProjectTaskTree(collectTasksForProject(all, projectId));
}

/** 一次拉取全表任务，再按项目 id 批量构建任务树（避免 N 次并发全量读导致 reconcile 竞态） */
export async function getProjectTaskTreeMap(
  projectIds: string[],
  opts?: { forceRefresh?: boolean; preloadedTasks?: TaskRow[] },
): Promise<Record<string, TaskTreeNode[]>> {
  const uniqueIds = [...new Set(projectIds.map(id => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const all = opts?.preloadedTasks ?? (await loadAllTasks(opts));
  const map: Record<string, TaskTreeNode[]> = {};
  for (const id of uniqueIds) {
    map[id] = buildProjectTaskTree(collectTasksForProject(all, id));
  }
  return map;
}

export async function getChildTasksByParentTaskId(parentTaskId: string): Promise<TaskTreeNode[]> {
  const all = await loadAllTasks();
  const rows = sortTasksForProjectList(all.filter(t => t.parent_task_id === parentTaskId));
  const children = await Promise.all(
    rows.map(async row => ({ ...row, children: await getChildTasksByParentTaskId(row.id) }))
  );
  return children;
}

export async function getTaskTreeByRootTaskId(rootTaskId: string): Promise<TaskTreeNode | null> {
  const root = await getTaskById(rootTaskId);
  if (!root) return null;
  return { ...root, children: await getChildTasksByParentTaskId(root.id) };
}
