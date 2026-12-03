/**
 * 任务分类 CRUD（3.C.2）
 * 对外仍经 `@/lib/repositories/tasks/task` 或 `@/lib/repositories/tasks` 再导出。
 * P3.5：服务器优先；成功态不再写 pending_*。
 */

import { requireLocalRowForWrite, readLocalRowForWrite } from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { getDatabase } from '../../database.native';
import type {
  CreateTaskCategoryInput,
  TaskCategoryRow,
  UpdateTaskCategoryInput,
} from './task.types';
import { readLocalTaskCategoriesVisible } from './task-local';

function sqlLocalNow(): string {
  return formatTaskAuditDatetimeLocal();
}

export async function createTaskCategory(input: CreateTaskCategoryInput) {
  const existing = await readLocalRowForWrite<TaskCategoryRow>('task_categories', input.id);
  if (existing) return;

  const db = await getDatabase();
  const maxRow = await db.getFirstAsync<{ m: number | null }>(
    `SELECT COALESCE(MAX(sort_order), 0) AS m FROM task_categories`,
  );
  const sortOrder = (Number(maxRow?.m) || 0) + 1;
  const nowLocal = sqlLocalNow();

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id: input.id,
    name: input.name,
    sort_order: sortOrder,
    created_at: nowLocal,
    updated_at: nowLocal,
    extra_data: input.extra_data ?? null,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('task_categories', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>(
        'task_categories',
        input.id,
        payload,
      );
    }
    assertCrudRowPersisted(serverRow, '任务分类');
    await hydrateLocalFromServerRow('task_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('任务分类', e);
  }
  invalidateInflightApiTableFetch('task_categories');
}

/** 任务分类列表：仅读本地 SQLite（后端拉取逻辑待重写） */
export async function getTaskCategories() {
  const rows = await readLocalTaskCategoriesVisible();
  return sortBySortOrderAsc(rows);
}

export async function reorderTaskCategories(orderedIds: string[]) {
  const db = await getDatabase();
  const ids = orderedIds.filter(Boolean);
  const {
    ensureApiLoggedIn,
    apiUpdateRecord,
    apiCreateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();
    for (let i = 0; i < ids.length; i += 1) {
      const id = ids[i];
      const current = await requireLocalRowForWrite<TaskCategoryRow>('task_categories', id);
      const nowLocal = sqlLocalNow();
      const localOcc = await db.getFirstAsync<{
        server_rev?: number | null;
        sync_status?: string | null;
      }>(`SELECT server_rev, sync_status FROM task_categories WHERE id = ? LIMIT 1`, [id]);
      const payload = attachPushOccFields({
        id,
        name: current.name,
        sort_order: i + 1,
        extra_data: current.extra_data,
        created_at: current.created_at,
        updated_at: nowLocal,
        expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
      });
      delete payload.sync_status;

      let serverRow: Record<string, unknown>;
      const neverSynced = localOcc?.sync_status === 'pending_create';
      if (neverSynced) {
        try {
          serverRow = await apiCreateRecord<Record<string, unknown>>('task_categories', payload);
        } catch (createErr) {
          if (!isDuplicateRecordApiError(createErr)) throw createErr;
          serverRow = await apiUpdateRecord<Record<string, unknown>>(
            'task_categories',
            id,
            payload,
          );
        }
      } else {
        try {
          serverRow = await apiUpdateRecord<Record<string, unknown>>(
            'task_categories',
            id,
            payload,
          );
        } catch (updateErr) {
          if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
            throw updateErr;
          }
          serverRow = await apiCreateRecord<Record<string, unknown>>('task_categories', payload);
        }
      }
      assertCrudRowPersisted(serverRow, '任务分类');
      await hydrateLocalFromServerRow('task_categories', serverRow);
    }
  } catch (e) {
    throw formatServerFirstWriteError('任务分类排序', e);
  }
  invalidateInflightApiTableFetch('task_categories');
}

export async function updateTaskCategory(id: string, input: UpdateTaskCategoryInput) {
  const db = await getDatabase();
  const current = await requireLocalRowForWrite<TaskCategoryRow>('task_categories', id);
  const nowLocal = sqlLocalNow();
  const nextName = input.name ?? current.name;
  const nextExtra = input.extra_data !== undefined ? input.extra_data : current.extra_data;

  const {
    ensureApiLoggedIn,
    apiUpdateRecord,
    apiCreateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM task_categories WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    name: nextName,
    sort_order: current.sort_order,
    extra_data: nextExtra,
    created_at: current.created_at,
    updated_at: nowLocal,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('task_categories', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'task_categories',
          id,
          payload,
        );
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'task_categories',
          id,
          payload,
        );
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('task_categories', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '任务分类');
    await hydrateLocalFromServerRow('task_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('任务分类', e);
  }
  invalidateInflightApiTableFetch('task_categories');
}

export async function deleteTaskCategory(id: string) {
  const current = await requireLocalRowForWrite<TaskCategoryRow>('task_categories', id);
  const db = await getDatabase();

  if (current.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord('task_categories', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('任务分类删除', e);
    }
  }

  const {
    beginCloudSqliteDirtyIgnoreBatch,
    endCloudSqliteDirtyIgnoreBatch,
  } = await import('@/lib/cloud-sql-dirty-track');
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.runAsync(`DELETE FROM task_categories WHERE id = ?`, [id]);
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
  invalidateInflightApiTableFetch('task_categories');
}
