/**
 * 任务写路径（CRUD / 排序 / 子树挂项目）（3.C.2）
 * 对外仍经 `@/lib/repositories/tasks/task` 或 `@/lib/repositories/tasks` 再导出。
 */

import {
  ensureLocalRowForWrite,
  ensureLocalRowPresent,
  readLocalRowForWrite,
  requireLocalRowForWrite,
} from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { getDatabase } from '../../database.native';
import type {
  CreateTaskInput,
  TaskRow,
  UpdateTaskInput,
} from './task.types';
import { ensureTaskCategoryMirrorLocally } from './task-category-mirror';
import {
  assertHostAllowsNewChild,
  collectSubtreeIds,
  getNextTaskSortOrderForSiblings,
  loadAllTasks,
  resolveWritableTaskPriority,
  sqlLocalNow,
} from './task-local';

export async function reorderProjectTaskSiblings(
  projectId: string,
  parentTaskId: string | null,
  orderedTaskIds: string[]
): Promise<void> {
  const db = await getDatabase();
  const pKey = parentTaskId ?? '';
  for (let i = 0; i < orderedTaskIds.length; i += 1) {
    const id = orderedTaskIds[i];
    await requireLocalRowForWrite('tasks', id);
    const found = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM tasks
        WHERE id = ?
         
          AND project_id = ?
          AND IFNULL(parent_task_id, '') = ?`,
      [id, projectId, pKey]
    );
    if (!found) {
      throw new Error(`任务 ${id} 不属于该项目下的该层级，无法调整顺序`);
    }
    await db.runAsync(
      `UPDATE tasks
          SET sort_order = ?,
              updated_at = ?,
              sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
        WHERE id = ?`,
      [i + 1, sqlLocalNow(), id]
    );
  }
}

async function resolveTaskForeignKeys(
  fields: {
    project_id?: string | null;
    category_id?: string | null;
    parent_task_id?: string | null;
  },
  opts?: { preserveCategoryId?: string | null },
): Promise<{
  project_id: string | null;
  category_id: string | null;
  parent_task_id: string | null;
}> {
  let projectId = fields.project_id ?? null;
  let categoryId = fields.category_id ?? null;
  const parentTaskId = fields.parent_task_id ?? null;

  if (parentTaskId) {
    const parentReady = await ensureLocalRowPresent('tasks', parentTaskId);
    if (!parentReady) {
      throw new Error('父任务尚未同步到本地，请返回任务列表刷新后重试');
    }
  }

  if (projectId) {
    const projectReady = await ensureLocalRowPresent('projects', projectId);
    if (!projectReady) {
      throw new Error('所属项目尚未同步到本地，请返回任务列表刷新后重试');
    }
  }

  if (categoryId) {
    let categoryReady = await ensureLocalRowPresent('task_categories', categoryId);
    if (!categoryReady) {
      categoryReady = await ensureTaskCategoryMirrorLocally(categoryId);
    }
    if (!categoryReady) {
      // 与 updateProject 一致：分类尚未同步到本地时不应静默清空
      categoryId = opts?.preserveCategoryId ?? categoryId;
    }
  }

  return {
    project_id: projectId,
    category_id: categoryId,
    parent_task_id: parentTaskId,
  };
}

async function resolveCreateTaskForeignKeys(input: CreateTaskInput): Promise<CreateTaskInput> {
  const foreignKeys = await resolveTaskForeignKeys(input);
  return { ...input, ...foreignKeys };
}

export type TaskWriteOptions = {
  /** 批量保存时延后推送，由调用方在事务提交后统一 requestPush */
  deferSync?: boolean;
};

/** 项目改分类后清空任务冗余 category_id，展示与筛选回落到 projects.category_id */
export async function clearProjectTasksCategoryIds(
  projectId: string,
  opts?: TaskWriteOptions,
): Promise<void> {
  const db = await getDatabase();
  if (!db) return;
  await db.runAsync(
    `UPDATE tasks
     SET category_id = NULL,
         updated_at = ?,
         sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
     WHERE project_id = ?
       AND category_id IS NOT NULL`,
    [sqlLocalNow(), projectId],
  );
  if (!opts?.deferSync) {
    const { requestPush } = await import('@/lib/sync-manager');
    // SQL 脏标已会 requestPush；此处仅兜底后台推，勿 awaitSync 阻塞 UI
    void requestPush();
  }
}

export async function createTask(input: CreateTaskInput, opts?: TaskWriteOptions) {
  const db = await getDatabase();
  const resolved = await resolveCreateTaskForeignKeys(input);

  const existing = await readLocalRowForWrite<TaskRow>('tasks', resolved.id);
  if (existing) return;

  await assertHostAllowsNewChild({
    parentTaskId: resolved.parent_task_id ?? null,
    projectId: resolved.project_id ?? null,
  });

  const sortOrder = await getNextTaskSortOrderForSiblings(
    db,
    resolved.project_id ?? null,
    resolved.parent_task_id ?? null,
  );
  const nowLocal = sqlLocalNow();
  const status = resolved.status ?? 'todo';
  const dueDate = resolved.due_date ?? null;
  const extraData = resolved.extra_data ?? null;
  const priority = resolveWritableTaskPriority({
    priority: resolved.priority ?? 0,
    due_date: dueDate,
    extra_data: extraData,
    status,
    id: resolved.id,
  });

  // 批量 defer：仍可先落本地；常规待办路径必须先打后端再灌本地
  if (opts?.deferSync) {
    await db.runAsync(
      `INSERT INTO tasks (
        id, project_id, category_id, parent_task_id, title, description, note, status, priority, due_date, completed_at,
        sort_order, created_at, updated_at, sync_status, extra_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 'pending_create', ?)`,
      [
        resolved.id,
        resolved.project_id ?? null,
        resolved.category_id ?? null,
        resolved.parent_task_id ?? null,
        resolved.title,
        resolved.description ?? null,
        resolved.note ?? null,
        status,
        priority,
        dueDate,
        sortOrder,
        nowLocal,
        nowLocal,
        extraData,
      ],
    );
    return;
  }

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    apiPatchRecord,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id: resolved.id,
    project_id: resolved.project_id ?? null,
    category_id: resolved.category_id ?? null,
    parent_task_id: resolved.parent_task_id ?? null,
    title: resolved.title,
    description: resolved.description ?? null,
    note: resolved.note ?? null,
    status,
    priority,
    due_date: dueDate,
    completed_at: null,
    sort_order: sortOrder,
    created_at: nowLocal,
    updated_at: nowLocal,
    extra_data: extraData,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('tasks', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('tasks', resolved.id, payload);
    }
    assertCrudRowPersisted(serverRow, '待办');
    await hydrateLocalFromServerRow('tasks', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('待办', e);
  }

  invalidateInflightApiTableFetch('tasks');

  const projectId = resolved.project_id ? String(resolved.project_id).trim() : '';
  const parentTaskId = resolved.parent_task_id ? String(resolved.parent_task_id).trim() : '';
  if (parentTaskId && projectId) {
    const parent = await readLocalRowForWrite<TaskRow>('tasks', parentTaskId);
    const parentProjectId = parent?.project_id ? String(parent.project_id).trim() : '';
    if (parent && !parentProjectId) {
      try {
        const patched = await apiPatchRecord<Record<string, unknown>>('tasks', parentTaskId, {
          project_id: projectId,
          updated_at: nowLocal,
        });
        if (patched) {
          assertCrudRowPersisted(patched, '父任务');
          await hydrateLocalFromServerRow('tasks', patched);
        }
      } catch (e) {
        if (__DEV__) console.warn('[createTask] 父任务挂项目失败', e);
      }
    }
  }
}

export async function updateTask(id: string, input: UpdateTaskInput, opts?: TaskWriteOptions) {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法保存任务');
  }
  const current = await requireLocalRowForWrite<TaskRow>('tasks', id);
  const foreignKeys = await resolveTaskForeignKeys(
    {
      project_id: input.project_id ?? current.project_id,
      category_id: input.category_id ?? current.category_id,
      parent_task_id: input.parent_task_id ?? current.parent_task_id,
    },
    { preserveCategoryId: current.category_id },
  );
  const nextParentId = foreignKeys.parent_task_id ?? null;
  const prevParentId = current.parent_task_id ?? null;
  const nextProjectId = foreignKeys.project_id ?? null;
  const prevProjectId = current.project_id ?? null;
  // 挂到新的父任务，或从未挂项目改为挂在已指派项目下（作为项目根任务）
  if (nextParentId && nextParentId !== prevParentId) {
    await assertHostAllowsNewChild({ parentTaskId: nextParentId, projectId: null });
  } else if (!nextParentId && nextProjectId && nextProjectId !== prevProjectId) {
    await assertHostAllowsNewChild({ parentTaskId: null, projectId: nextProjectId });
  }
  const nowLocal = sqlLocalNow();
  const nextStatus = input.status ?? current.status;
  const nextDueDate = input.due_date !== undefined ? input.due_date : current.due_date;
  const nextExtraData = input.extra_data !== undefined ? input.extra_data : current.extra_data;
  const nextPriority = resolveWritableTaskPriority({
    priority: input.priority !== undefined ? input.priority : current.priority,
    due_date: nextDueDate,
    extra_data: nextExtraData,
    status: nextStatus,
    id,
  });
  const nextCompletedAt =
    input.completed_at !== undefined ? input.completed_at : current.completed_at;
  const nextSortOrder = input.sort_order ?? current.sort_order ?? 1000;
  const nextTitle = input.title ?? current.title;
  const nextDescription = input.description ?? current.description;
  const nextNote = input.note ?? current.note;

  if (opts?.deferSync) {
    const result = await db.runAsync(
      `UPDATE tasks
       SET project_id = ?, category_id = ?, parent_task_id = ?, title = ?, description = ?, note = ?, status = ?, priority = ?, due_date = ?,
           completed_at = ?, extra_data = ?, sort_order = ?, updated_at = ?,
           sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
       WHERE id = ?`,
      [
        foreignKeys.project_id,
        foreignKeys.category_id,
        foreignKeys.parent_task_id,
        nextTitle,
        nextDescription,
        nextNote,
        nextStatus,
        nextPriority,
        nextDueDate,
        nextCompletedAt,
        nextExtraData,
        nextSortOrder,
        nowLocal,
        id,
      ],
    );
    if ((result.changes ?? 0) === 0) {
      throw new Error('任务保存失败，请返回列表刷新后重试');
    }
  } else {
    const { ensureApiLoggedIn, apiUpdateRecord, apiCreateRecord, isDuplicateRecordApiError, ApiRequestError } =
      await import('@/lib/api-client');
    const { attachPushOccFields } = await import('@/lib/sync-write-meta');
    const {
      assertCrudRowPersisted,
      hydrateLocalFromServerRow,
      formatServerFirstWriteError,
    } = await import('@/lib/api/server-first-write');

    const localOcc = await db.getFirstAsync<{ server_rev?: number | null; sync_status?: string | null }>(
      `SELECT server_rev, sync_status FROM tasks WHERE id = ? LIMIT 1`,
      [id],
    );
    const payload = attachPushOccFields({
      id,
      project_id: foreignKeys.project_id,
      category_id: foreignKeys.category_id,
      parent_task_id: foreignKeys.parent_task_id,
      title: nextTitle,
      description: nextDescription,
      note: nextNote,
      status: nextStatus,
      priority: nextPriority,
      due_date: nextDueDate,
      completed_at: nextCompletedAt,
      extra_data: nextExtraData,
      sort_order: nextSortOrder,
      updated_at: nowLocal,
      created_at: current.created_at,
      expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
    });
    delete payload.sync_status;

    try {
      await ensureApiLoggedIn();
      let serverRow: Record<string, unknown>;
      const neverSynced = localOcc?.sync_status === 'pending_create';
      if (neverSynced) {
        try {
          serverRow = await apiCreateRecord<Record<string, unknown>>('tasks', payload);
        } catch (createErr) {
          if (!isDuplicateRecordApiError(createErr)) throw createErr;
          serverRow = await apiUpdateRecord<Record<string, unknown>>('tasks', id, payload);
        }
      } else {
        try {
          serverRow = await apiUpdateRecord<Record<string, unknown>>('tasks', id, payload);
        } catch (updateErr) {
          if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
            throw updateErr;
          }
          serverRow = await apiCreateRecord<Record<string, unknown>>('tasks', payload);
        }
      }
      assertCrudRowPersisted(serverRow, '待办');
      await hydrateLocalFromServerRow('tasks', serverRow);
    } catch (e) {
      throw formatServerFirstWriteError('待办', e);
    }
    invalidateInflightApiTableFetch('tasks');
  }

  if (input.status !== undefined && input.status !== current.status) {
    void import('@/lib/notifications/notification-center')
      .then(({ resyncAppNotificationsAfterPreferenceChange }) =>
        resyncAppNotificationsAfterPreferenceChange(),
      )
      .catch(() => {});
  }
}

/** 将根任务及其所有子任务挂到同一项目（用于待办升级为项目等场景） */
export async function assignProjectIdToTaskSubtree(rootTaskId: string, projectId: string): Promise<void> {
  await requireLocalRowForWrite('tasks', rootTaskId);
  const projectReady = await ensureLocalRowPresent('projects', projectId);
  if (!projectReady) {
    throw new Error('所属项目尚未同步到本地，请返回任务列表刷新后重试');
  }
  const db = await getDatabase();
  const nowLocal = sqlLocalNow();
  const result = await db.runAsync(
    `WITH RECURSIVE subtree(id) AS (
        SELECT id FROM tasks WHERE id = ?
        UNION ALL
        SELECT t.id
          FROM tasks t
          JOIN subtree s ON t.parent_task_id = s.id
     )
     UPDATE tasks
        SET project_id = ?,
            updated_at = ?,
            sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
      WHERE id IN (SELECT id FROM subtree)`,
    [rootTaskId, projectId, nowLocal],
  );
  if ((result.changes ?? 0) === 0) {
    throw new Error('任务尚未同步到本地，请返回列表刷新后重试');
  }
}

export async function deleteTask(id: string) {
  await requireLocalRowForWrite('tasks', id);

  const all = await loadAllTasks();
  const subtreeIds = collectSubtreeIds(all, id);
  for (const tid of subtreeIds) {
    if (tid === id) continue;
    await ensureLocalRowForWrite('tasks', tid);
  }

  const db = await getDatabase();
  const nowLocal = sqlLocalNow();
  const result = await db.runAsync(
    `WITH RECURSIVE subtree(id) AS (
        SELECT id FROM tasks WHERE id = ?
        UNION ALL
        SELECT t.id
          FROM tasks t
          JOIN subtree s ON t.parent_task_id = s.id
     )
     UPDATE tasks
        SET updated_at = ?,
            sync_status = 'pending_delete'
      WHERE id IN (SELECT id FROM subtree)`,
    [id, nowLocal],
  );
  if ((result.changes ?? 0) === 0) {
    throw new Error('任务尚未同步到本地，请返回列表刷新后重试');
  }
  invalidateInflightApiTableFetch('tasks');

  try {
    const { softDeleteTagLinksForEntity } = await import('@/lib/repositories/tags/tag');
    for (const tid of subtreeIds) {
      await softDeleteTagLinksForEntity('task', tid);
    }
  } catch {
    /* 标签表尚未迁移时可忽略 */
  }

  const rootRow = await db.getFirstAsync<{ sync_status: string | null }>(
    `SELECT sync_status FROM tasks WHERE id = ? LIMIT 1`,
    [id],
  );
  const rootWasNeverSynced = rootRow?.sync_status === 'pending_create';

  if (!rootWasNeverSynced) {
    const { apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    try {
      await apiDeleteRecord('tasks', id);
    } catch (e) {
      if (e instanceof ApiRequestError && e.httpStatus === 404) {
        // 服务端已删除，继续清理本地子树
      } else {
        const { requestPush } = await import('@/lib/sync-manager');
        await requestPush({ awaitSync: true });
        throw e;
      }
    }
  }

  const idList = [...subtreeIds];
  const placeholders = idList.map(() => '?').join(', ');
  await db.runAsync(`DELETE FROM tasks WHERE id IN (${placeholders})`, idList);
}
