import {
  ensureLocalRowPresent,
  readLocalRowForWrite,
  requireLocalRowForWrite,
} from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { sortBySortOrderAsc, sortByUpdatedDesc } from '@/lib/api-read-helpers';
import {
  clampPriorityForDeadline,
  resolveProjectDueYmdForPriority,
} from '@/lib/tasks/due-soon-priority-bump';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { getDatabase } from '../../database.native';
import {
  INBOX_PROJECT_CATEGORY_ID,
  isBuiltinProjectCategoryId,
  isProjectInInboxCategory,
  LIFE_ROAD_PROJECT_CATEGORY_ID,
  LIFE_ROAD_PROJECT_CATEGORY_NAME,
} from './constants';
import type {
  CreateProjectCategoryInput,
  CreateProjectInput,
  ProjectCategoryRow,
  ProjectPriority,
  ProjectRow,
  ProjectStatus,
  UpdateProjectCategoryInput,
  UpdateProjectInput,
} from './project.types';
import {
  isProjectActiveStatus,
  normalizeProjectStatus,
} from './project.types';
import { normalizeTaskPriority } from '@/lib/repositories/tasks/task.types';

function normalizeProjectRow(row: ProjectRow): ProjectRow {
  return { ...row, status: normalizeProjectStatus(row.status) };
}

function sqlLocalNow(): string {
  return formatTaskAuditDatetimeLocal();
}

export type ProjectWriteOptions = {
  /** @deprecated P4：脏表推送已退役；保留字段以免旧调用方类型报错，忽略 */
  deferSync?: boolean;
};

/** 活跃项目：临期/过期写库强制紧急 */
function resolveWritableProjectPriority(params: {
  priority: unknown;
  due_date: string | null;
  extra_data: string | null;
  status: string;
}): ProjectPriority {
  const current = normalizeTaskPriority(params.priority) as ProjectPriority;
  if (!isProjectActiveStatus(params.status)) return current;
  const todayYmd = getLogicalLocalYmd(new Date(), getDayBoundarySync());
  const dueYmd = resolveProjectDueYmdForPriority({
    due_date: params.due_date,
    extra_data: params.extra_data,
  });
  return clampPriorityForDeadline(current, todayYmd, dueYmd) as ProjectPriority;
}

async function resolveProjectForeignKeys(fields: {
  category_id?: string | null;
  life_bet_id?: string | null;
  life_month_goal_id?: string | null;
}): Promise<{
  category_id: string | null;
  life_bet_id: string | null;
  life_month_goal_id: string | null;
}> {
  let categoryId = fields.category_id ?? null;
  if (categoryId) {
    await ensureLocalRowPresent('project_categories', categoryId);
  }
  let lifeBetId = fields.life_bet_id ?? null;
  if (lifeBetId) {
    const betReady = await ensureLocalRowPresent('life_bets', lifeBetId);
    if (!betReady) {
      throw new Error('所选道路赌注尚未同步，请稍后重试或清空归属');
    }
  }
  let lifeMonthGoalId = fields.life_month_goal_id ?? null;
  if (lifeMonthGoalId) {
    const nodeReady = await ensureLocalRowPresent('life_road_nodes', lifeMonthGoalId);
    if (!nodeReady) {
      throw new Error('所选月目标尚未同步，请稍后重试或清空归属');
    }
  }
  return {
    category_id: categoryId,
    life_bet_id: lifeBetId,
    life_month_goal_id: lifeMonthGoalId,
  };
}

async function purgeLocalProjectCascade(id: string): Promise<void> {
  const db = await getDatabase();
  const taskRows =
    (await db.getAllAsync<{ id: string }>(`SELECT id FROM tasks WHERE project_id = ?`, [id])) ?? [];
  for (const task of taskRows) {
    await db.runAsync(
      `DELETE FROM tag_links WHERE entity_type = 'task' AND entity_id = ?`,
      [task.id],
    );
  }
  await db.runAsync(
    `DELETE FROM tag_links WHERE entity_type = 'project' AND entity_id = ?`,
    [id],
  );
  await db.runAsync(`DELETE FROM tasks WHERE project_id = ?`, [id]);
  await db.runAsync(`DELETE FROM projects WHERE id = ?`, [id]);
}

export async function createProject(input: CreateProjectInput, opts?: ProjectWriteOptions) {
  const existing = await readLocalRowForWrite<ProjectRow>('projects', input.id);
  if (existing) return;

  const foreignKeys = await resolveProjectForeignKeys({
    category_id: input.category_id ?? null,
    life_bet_id: input.life_bet_id ?? null,
    life_month_goal_id: input.life_month_goal_id ?? null,
  });
  const categoryId = foreignKeys.category_id;
  const lifeBetId = foreignKeys.life_bet_id;
  const lifeMonthGoalId = foreignKeys.life_month_goal_id;
  const inStrictInbox = categoryId === INBOX_PROJECT_CATEGORY_ID;
  const status = normalizeProjectStatus(input.status ?? 'todo');
  const dueDate = input.due_date ?? null;
  const extraData = input.extra_data ?? null;
  const priority = resolveWritableProjectPriority({
    priority: input.priority ?? 0,
    due_date: dueDate,
    extra_data: extraData,
    status,
  });
  const nowLocal = sqlLocalNow();
  const inboxEnteredAt = inStrictInbox ? nowLocal : null;

  void opts;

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
    category_id: categoryId,
    life_bet_id: lifeBetId,
    life_month_goal_id: lifeMonthGoalId,
    name: input.name,
    status,
    priority,
    note: input.note ?? null,
    due_date: dueDate,
    created_at: nowLocal,
    updated_at: nowLocal,
    extra_data: extraData,
    inbox_entered_at: inboxEnteredAt,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    // 道路页默认分类：服务端未跑启动 seed 时先兜底写入内置行
    if (categoryId === LIFE_ROAD_PROJECT_CATEGORY_ID) {
      try {
        const catPayload = attachPushOccFields({
          id: LIFE_ROAD_PROJECT_CATEGORY_ID,
          name: LIFE_ROAD_PROJECT_CATEGORY_NAME,
          sort_order: 1,
          created_at: nowLocal,
          updated_at: nowLocal,
          extra_data: null,
        });
        delete catPayload.sync_status;
        const catRow = await apiCreateRecord<Record<string, unknown>>(
          'project_categories',
          catPayload,
        );
        assertCrudRowPersisted(catRow, '项目分类');
        await hydrateLocalFromServerRow('project_categories', catRow);
      } catch (catErr) {
        if (!isDuplicateRecordApiError(catErr)) throw catErr;
      }
    }
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('projects', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('projects', input.id, payload);
    }
    assertCrudRowPersisted(serverRow, '项目');
    await hydrateLocalFromServerRow('projects', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('项目', e);
  }

  invalidateInflightApiTableFetch('projects');
}

async function readLocalProjectsVisible(): Promise<ProjectRow[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ProjectRow>(
    `SELECT * FROM projects WHERE sync_status != 'pending_delete'`,
  );
  return (rows ?? []).map(normalizeProjectRow);
}

async function readLocalProjectCategoriesVisible(): Promise<ProjectCategoryRow[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ProjectCategoryRow>(
    `SELECT * FROM project_categories WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

export async function getProjectById(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ProjectRow>(
    `SELECT * FROM projects WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [id],
  );
  return row ? normalizeProjectRow(row) : null;
}

/** 按 id 批量读项目（去重）；用于日程提醒等避免 N+1 */
export async function getProjectsByIds(ids: string[]): Promise<ProjectRow[]> {
  const unique = [...new Set(ids.map(id => id.trim()).filter(Boolean))];
  if (unique.length === 0) return [];
  const db = await getDatabase();
  const placeholders = unique.map(() => '?').join(',');
  const rows = await db.getAllAsync<ProjectRow>(
    `SELECT * FROM projects WHERE id IN (${placeholders}) AND sync_status != 'pending_delete'`,
    unique,
  );
  return (rows ?? []).map(normalizeProjectRow);
}

/** 项目列表：仅读本地 SQLite（后端拉取逻辑待重写） */
export async function getProjects() {
  const rows = await readLocalProjectsVisible();
  return sortByUpdatedDesc(rows);
}

/** 分类键：无分类与内置收集箱视为同一桶 */
function projectCategoryKey(categoryId: string | null | undefined): string {
  if (isProjectInInboxCategory(categoryId)) return INBOX_PROJECT_CATEGORY_ID;
  return String(categoryId ?? '').trim();
}

export type ProjectNameDuplicateScope = {
  /** 正在创建/改名的目标状态；缺省按 todo */
  status?: ProjectStatus | string | null;
  /** 正在创建/改名的目标分类；null/空 = 收集箱 */
  category_id?: string | null;
  excludeId?: string;
};

/**
 * 软重名：仅当存在同名且（同状态 或 同分类）的项目时视为冲突。
 * 状态不同且分类不同（如收集箱已完成 vs 其他分类新建）不拦。
 */
export async function isProjectNameDuplicate(
  name: string,
  scope?: ProjectNameDuplicateScope | string,
) {
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedName) return false;

  const opts: ProjectNameDuplicateScope =
    typeof scope === 'string' ? { excludeId: scope } : scope ?? {};
  const targetStatus = normalizeProjectStatus(opts.status ?? 'todo');
  const targetCategoryKey = projectCategoryKey(opts.category_id);

  const rows = await readLocalProjectsVisible();
  return rows.some(p => {
    if (opts.excludeId && p.id === opts.excludeId) return false;
    if (
      String(p.name ?? '')
        .trim()
        .toLowerCase() !== normalizedName
    ) {
      return false;
    }
    const sameStatus = normalizeProjectStatus(p.status) === targetStatus;
    const sameCategory = projectCategoryKey(p.category_id) === targetCategoryKey;
    return sameStatus || sameCategory;
  });
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput,
  opts?: ProjectWriteOptions,
) {
  const db = await getDatabase();
  const current = await requireLocalRowForWrite<ProjectRow>('projects', id);

  let nextCategoryId = input.category_id !== undefined ? input.category_id : current.category_id;
  if (input.category_id !== undefined && nextCategoryId) {
    const categoryReady = await ensureLocalRowPresent('project_categories', nextCategoryId);
    if (!categoryReady) {
      // 分类尚未同步到本地时不应静默清空，保留数据库中的原分类
      nextCategoryId = current.category_id;
    }
  }
  let nextLifeBetId =
    input.life_bet_id !== undefined ? input.life_bet_id : (current.life_bet_id ?? null);
  if (input.life_bet_id !== undefined && nextLifeBetId) {
    const betReady = await ensureLocalRowPresent('life_bets', nextLifeBetId);
    if (!betReady) {
      throw new Error('所选道路赌注尚未同步，请稍后重试或清空归属');
    }
  }
  let nextMonthGoalId =
    input.life_month_goal_id !== undefined
      ? input.life_month_goal_id
      : (current.life_month_goal_id ?? null);
  if (input.life_month_goal_id !== undefined && nextMonthGoalId) {
    const nodeReady = await ensureLocalRowPresent('life_road_nodes', nextMonthGoalId);
    if (!nodeReady) {
      throw new Error('所选月目标尚未同步，请稍后重试或清空归属');
    }
  }

  const wasStrictInbox = current.category_id === INBOX_PROJECT_CATEGORY_ID;
  const willStrictInbox = nextCategoryId === INBOX_PROJECT_CATEGORY_ID;
  const nowLocal = sqlLocalNow();

  let nextInboxEnteredAt: string | null;
  if (!willStrictInbox) {
    nextInboxEnteredAt = null;
  } else if (!wasStrictInbox && willStrictInbox) {
    nextInboxEnteredAt = nowLocal;
  } else {
    nextInboxEnteredAt = current.inbox_entered_at ?? null;
  }

  const nextStatus = normalizeProjectStatus(
    input.status !== undefined ? input.status : current.status,
  );
  const nextDueDate = input.due_date !== undefined ? input.due_date : current.due_date;
  const nextExtraData = input.extra_data !== undefined ? input.extra_data : current.extra_data;
  const nextPriority = resolveWritableProjectPriority({
    priority: input.priority !== undefined ? input.priority : (current.priority ?? 0),
    due_date: nextDueDate,
    extra_data: nextExtraData,
    status: nextStatus,
  });
  const nextName = input.name ?? current.name;
  const nextNote = input.note !== undefined ? input.note : current.note;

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
  }>(`SELECT server_rev, sync_status FROM projects WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    category_id: nextCategoryId,
    life_bet_id: nextLifeBetId,
    life_month_goal_id: nextMonthGoalId,
    name: nextName,
    status: nextStatus,
    priority: nextPriority,
    note: nextNote,
    due_date: nextDueDate,
    extra_data: nextExtraData,
    inbox_entered_at: nextInboxEnteredAt,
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
        serverRow = await apiCreateRecord<Record<string, unknown>>('projects', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('projects', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('projects', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('projects', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '项目');
    await hydrateLocalFromServerRow('projects', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('项目', e);
  }
  invalidateInflightApiTableFetch('projects');

  if (input.status !== undefined && input.status !== current.status) {
    void import('@/lib/notifications/notification-center')
      .then(({ resyncAppNotificationsAfterPreferenceChange }) =>
        resyncAppNotificationsAfterPreferenceChange(),
      )
      .catch(() => {});
  }
}

export async function deleteProject(id: string) {
  const current = await requireLocalRowForWrite<ProjectRow>('projects', id);
  const db = await getDatabase();
  const neverSynced = current.sync_status === 'pending_create';

  if (!neverSynced) {
    const {
      ensureApiLoggedIn,
      apiDeleteRecord,
      ApiRequestError,
    } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

    try {
      await ensureApiLoggedIn();

      // 后端删 projects 不级联 tasks：先删根任务（服务端会级联子树）
      const rootTasks =
        (await db.getAllAsync<{ id: string; sync_status: string | null }>(
          `SELECT id, sync_status FROM tasks
           WHERE project_id = ?
             AND (parent_task_id IS NULL OR parent_task_id = '')`,
          [id],
        )) ?? [];
      for (const task of rootTasks) {
        if (task.sync_status === 'pending_create') continue;
        try {
          await apiDeleteRecord('tasks', task.id);
        } catch (e) {
          if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
          throw e;
        }
      }

      const tagLinks =
        (await db.getAllAsync<{ id: string; sync_status: string | null }>(
          `SELECT id, sync_status FROM tag_links
           WHERE entity_type = 'project' AND entity_id = ?`,
          [id],
        )) ?? [];
      for (const link of tagLinks) {
        if (link.sync_status === 'pending_create') continue;
        try {
          await apiDeleteRecord('tag_links', link.id);
        } catch (e) {
          if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
          throw e;
        }
      }

      try {
        await apiDeleteRecord('projects', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('项目删除', e);
    }
  }

  await purgeLocalProjectCascade(id);
  invalidateInflightApiTableFetch('projects');
  invalidateInflightApiTableFetch('tasks');
  invalidateInflightApiTableFetch('tag_links');
}

/** 收集箱内超过保留期的项目：先确保完成履历，再软删实体（含下属任务）。 */
export async function compressInboxProjectsPastRetentionDays(retentionDays: number): Promise<number> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM projects
     WHERE category_id = ?
       AND inbox_entered_at IS NOT NULL
       AND sync_status != 'pending_delete'
       AND datetime(inbox_entered_at) <= datetime('now', ?)`,
    [INBOX_PROJECT_CATEGORY_ID, `-${retentionDays} days`],
  );
  if (rows.length === 0) return 0;

  const { ensureProjectCompletionLogFromProject } = await import('./project-completion-logs');
  const { getTasksByProjectId, countTaskTreeNodes } = await import('@/lib/repositories/tasks/task');
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const todayYmd = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  for (const r of rows) {
    const project = await getProjectById(r.id);
    if (!project) continue;
    try {
      let taskCount = 0;
      let doneTaskCount = 0;
      try {
        const tree = await getTasksByProjectId(project.id, { forceRefresh: false });
        taskCount = countTaskTreeNodes(tree);
        const walkDone = (nodes: typeof tree) => {
          for (const n of nodes) {
            if (n.status === 'done' || n.status === 'cancelled') doneTaskCount += 1;
            if (n.children?.length) walkDone(n.children);
          }
        };
        walkDone(tree);
      } catch {
        /* 统计失败仍写履历 */
      }
      const completedYmd =
        (project.updated_at && /^\d{4}-\d{2}-\d{2}/.test(project.updated_at)
          ? project.updated_at.slice(0, 10)
          : null) ||
        (project.inbox_entered_at && /^\d{4}-\d{2}-\d{2}/.test(project.inbox_entered_at)
          ? project.inbox_entered_at.slice(0, 10)
          : null) ||
        todayYmd;
      await ensureProjectCompletionLogFromProject(project, {
        completedYmd,
        taskCount,
        doneTaskCount,
        source: 'compress',
        skipIfExists: true,
      });
    } catch (e) {
      console.warn('写入项目完成履历失败，仍将压缩删除', project.id, e);
    }
    await deleteProject(r.id);
  }
  return rows.length;
}

/** @deprecated 请用 compressInboxProjectsPastRetentionDays */
export async function deleteInboxProjectsPastRetentionDays(retentionDays: number): Promise<number> {
  return compressInboxProjectsPastRetentionDays(retentionDays);
}

export async function createProjectCategory(input: CreateProjectCategoryInput) {
  const existing = await readLocalRowForWrite<ProjectCategoryRow>('project_categories', input.id);
  if (existing) return;

  const db = await getDatabase();
  const maxRow = await db.getFirstAsync<{ m: number | null }>(
    `SELECT COALESCE(MAX(sort_order), 0) AS m FROM project_categories`,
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
      serverRow = await apiCreateRecord<Record<string, unknown>>('project_categories', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>(
        'project_categories',
        input.id,
        payload,
      );
    }
    assertCrudRowPersisted(serverRow, '项目分类');
    await hydrateLocalFromServerRow('project_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('项目分类', e);
  }
  invalidateInflightApiTableFetch('project_categories');
}

/** 项目分类列表：仅读本地 SQLite（后端拉取逻辑待重写） */
export async function getProjectCategories() {
  const rows = await readLocalProjectCategoriesVisible();
  return sortBySortOrderAsc(rows);
}

export async function reorderProjectCategories(orderedIds: string[]) {
  const db = await getDatabase();
  const ids = orderedIds.filter((id) => id && id !== INBOX_PROJECT_CATEGORY_ID);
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
      const current = await requireLocalRowForWrite<ProjectCategoryRow>('project_categories', id);
      const nowLocal = sqlLocalNow();
      const localOcc = await db.getFirstAsync<{
        server_rev?: number | null;
        sync_status?: string | null;
      }>(`SELECT server_rev, sync_status FROM project_categories WHERE id = ? LIMIT 1`, [id]);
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
          serverRow = await apiCreateRecord<Record<string, unknown>>('project_categories', payload);
        } catch (createErr) {
          if (!isDuplicateRecordApiError(createErr)) throw createErr;
          serverRow = await apiUpdateRecord<Record<string, unknown>>(
            'project_categories',
            id,
            payload,
          );
        }
      } else {
        try {
          serverRow = await apiUpdateRecord<Record<string, unknown>>(
            'project_categories',
            id,
            payload,
          );
        } catch (updateErr) {
          if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
            throw updateErr;
          }
          serverRow = await apiCreateRecord<Record<string, unknown>>('project_categories', payload);
        }
      }
      assertCrudRowPersisted(serverRow, '项目分类');
      await hydrateLocalFromServerRow('project_categories', serverRow);
    }
  } catch (e) {
    throw formatServerFirstWriteError('项目分类排序', e);
  }

  // 收集箱固定 sort_order=0：仅本地缓存，不走通用写（内置行）
  await db.runAsync(
    `UPDATE project_categories
     SET sort_order = 0, updated_at = ?
     WHERE id = ?`,
    [sqlLocalNow(), INBOX_PROJECT_CATEGORY_ID],
  );
  invalidateInflightApiTableFetch('project_categories');
}

export async function updateProjectCategory(id: string, input: UpdateProjectCategoryInput) {
  if (isBuiltinProjectCategoryId(id)) return;
  const db = await getDatabase();
  const current = await requireLocalRowForWrite<ProjectCategoryRow>('project_categories', id);
  const nextName = input.name ?? current.name;
  const nextExtra = input.extra_data !== undefined ? input.extra_data : current.extra_data;
  const nowLocal = sqlLocalNow();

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
  }>(`SELECT server_rev, sync_status FROM project_categories WHERE id = ? LIMIT 1`, [id]);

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
        serverRow = await apiCreateRecord<Record<string, unknown>>('project_categories', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'project_categories',
          id,
          payload,
        );
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'project_categories',
          id,
          payload,
        );
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('project_categories', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '项目分类');
    await hydrateLocalFromServerRow('project_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('项目分类', e);
  }
  invalidateInflightApiTableFetch('project_categories');
}

export async function deleteProjectCategory(id: string) {
  if (isBuiltinProjectCategoryId(id)) return;
  const current = await requireLocalRowForWrite<ProjectCategoryRow>('project_categories', id);
  const db = await getDatabase();

  if (current.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord('project_categories', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('项目分类删除', e);
    }
  }

  await db.runAsync(`DELETE FROM project_categories WHERE id = ?`, [id]);
  invalidateInflightApiTableFetch('project_categories');
}

/** 已挂到月目标的活跃/暂停项目（供 profile 道路 hub 组树） */
export async function listActiveProjectsLinkedToMonthGoals(): Promise<
  { id: string; name: string; status: string; life_month_goal_id: string }[]
> {
  const db = await getDatabase();
  if (!db) return [];
  const linked = await db.getAllAsync<{
    id: string;
    name: string;
    status: string;
    life_month_goal_id: string;
  }>(
    `SELECT id, name, status, life_month_goal_id FROM projects
     WHERE life_month_goal_id IS NOT NULL
       AND life_month_goal_id != ''
       AND sync_status != 'pending_delete'
       AND status IN ('active', 'paused')`,
  );
  return (linked ?? []).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    status: String(p.status),
    life_month_goal_id: String(p.life_month_goal_id),
  }));
}
