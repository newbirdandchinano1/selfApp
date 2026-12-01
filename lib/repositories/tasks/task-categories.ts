/**
 * 任务分类 CRUD（3.C.2）
 * 对外仍经 `@/lib/repositories/tasks/task` 或 `@/lib/repositories/tasks` 再导出。
 */

import { requireLocalRowForWrite } from '@/lib/api-local-row';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { getDatabase } from '../../database.native';
import type {
  CreateTaskCategoryInput,
  TaskCategoryRow,
  UpdateTaskCategoryInput,
} from './task.types';
import { readLocalTaskCategoriesVisible } from './task-local';

export async function createTaskCategory(input: CreateTaskCategoryInput) {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO task_categories (
      id, name, sort_order, created_at, updated_at, sync_status, extra_data
    ) VALUES (
      ?, ?,
      (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM task_categories),
      datetime('now'), datetime('now'), 'pending_create', ?
    )`,
    [input.id, input.name, input.extra_data ?? null]
  );
}

/** 任务分类列表：仅读本地 SQLite（后端拉取逻辑待重写） */
export async function getTaskCategories() {
  const rows = await readLocalTaskCategoriesVisible();
  return sortBySortOrderAsc(rows);
}

export async function reorderTaskCategories(orderedIds: string[]) {
  const db = await getDatabase();
  const ids = orderedIds.filter(Boolean);
  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i];
    await requireLocalRowForWrite('task_categories', id);
    await db.runAsync(
      `UPDATE task_categories
       SET sort_order = ?, updated_at = datetime('now'),
           sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
       WHERE id = ?`,
      [i + 1, id]
    );
  }
}

export async function updateTaskCategory(id: string, input: UpdateTaskCategoryInput) {
  const db = await getDatabase();
  const current = await requireLocalRowForWrite<TaskCategoryRow>('task_categories', id);
  const result = await db.runAsync(
    `UPDATE task_categories
     SET name = ?, extra_data = ?, updated_at = datetime('now'),
         sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
     WHERE id = ?`,
    [input.name ?? current.name, input.extra_data ?? current.extra_data, id]
  );
  if ((result.changes ?? 0) === 0) {
    throw new Error('分类保存失败，请返回列表刷新后重试');
  }
}

export async function deleteTaskCategory(id: string) {
  await requireLocalRowForWrite('task_categories', id);
  const db = await getDatabase();
  const result = await db.runAsync(
    `UPDATE task_categories
     SET updated_at = datetime('now'), sync_status = 'pending_delete'
     WHERE id = ?`,
    [id]
  );
  if ((result.changes ?? 0) === 0) {
    throw new Error('分类删除失败，请返回列表刷新后重试');
  }
}
