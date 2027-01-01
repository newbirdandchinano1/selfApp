/**
 * 上传前表族父行补齐（项目分类 / 财务账户 / 习惯 / 任务分类镜像）（3.A.4）。
 */
import { getDatabase } from '@/lib/database';
import {
  INBOX_PROJECT_CATEGORY_ID,
  INBOX_PROJECT_CATEGORY_NAME,
  LIFE_ROAD_PROJECT_CATEGORY_ID,
  LIFE_ROAD_PROJECT_CATEGORY_NAME,
} from '@/lib/repositories/projects/constants';
import { quoteIdent } from '@/lib/cloud-sql-sync-util';

function makeInboxProjectCategoryRow(
  source?: Record<string, unknown>,
): Record<string, unknown> {
  const now = new Date().toISOString();
  return {
    id: INBOX_PROJECT_CATEGORY_ID,
    name:
      typeof source?.name === 'string' && source.name.trim()
        ? source.name
        : INBOX_PROJECT_CATEGORY_NAME,
    sort_order: 0,
    created_at: typeof source?.created_at === 'string' ? source.created_at : now,
    updated_at: typeof source?.updated_at === 'string' ? source.updated_at : now,
    sync_status: typeof source?.sync_status === 'string' ? source.sync_status : 'synced',
    extra_data: source?.extra_data ?? null,
  };
}

function makeLifeRoadProjectCategoryRow(
  source?: Record<string, unknown>,
): Record<string, unknown> {
  const now = new Date().toISOString();
  return {
    id: LIFE_ROAD_PROJECT_CATEGORY_ID,
    name:
      typeof source?.name === 'string' && source.name.trim()
        ? source.name
        : LIFE_ROAD_PROJECT_CATEGORY_NAME,
    sort_order:
      typeof source?.sort_order === 'number' && source.sort_order > 0
        ? source.sort_order
        : 1,
    created_at: typeof source?.created_at === 'string' ? source.created_at : now,
    updated_at: typeof source?.updated_at === 'string' ? source.updated_at : now,
    sync_status: typeof source?.sync_status === 'string' ? source.sync_status : 'synced',
    extra_data: source?.extra_data ?? null,
  };
}

function makeProjectCategoryStubRow(
  id: string,
  source?: Record<string, unknown>,
): Record<string, unknown> {
  const now = new Date().toISOString();
  return {
    id,
    name: typeof source?.name === 'string' && source.name.trim() ? source.name : '未命名分类',
    sort_order: typeof source?.sort_order === 'number' ? source.sort_order : 1000,
    created_at: typeof source?.created_at === 'string' ? source.created_at : now,
    updated_at: typeof source?.updated_at === 'string' ? source.updated_at : now,
    sync_status: typeof source?.sync_status === 'string' ? source.sync_status : 'synced',
    extra_data: source?.extra_data ?? null,
  };
}

async function fetchLocalTableRowById(
  table: string,
  id: string,
): Promise<Record<string, unknown> | null> {
  const db = await getDatabase();
  if (!db) return null;
  const row = await db.getFirstAsync<Record<string, unknown>>(
    `SELECT * FROM ${quoteIdent(table)} WHERE id = ? LIMIT 1`,
    [id],
  );
  return row ?? null;
}

/**
 * REST 上传前补齐 project_categories：
 * - 内置收集箱 / 我的道路（服务端空库无种子数据时必须带客户端 id 写入）
 * - projects 引用的全部分类 id
 * - 优先从本地 SQLite 读取真实分类名，避免占位「未命名分类」覆盖服务端
 */
export async function ensureProjectCategoryRefsForApiUpload(
  rowsByTable: Map<string, Record<string, unknown>[]>,
): Promise<void> {
  const existing = rowsByTable.get('project_categories') ?? [];
  const byId = new Map(
    existing
      .filter(r => r.id != null && r.id !== '')
      .map(r => [String(r.id), r]),
  );

  const neededIds = new Set<string>();
  const projectRows = rowsByTable.get('projects') ?? [];
  for (const row of projectRows) {
    const cid = row.category_id;
    if (cid != null && cid !== '') neededIds.add(String(cid));
  }

  if (
    neededIds.has(INBOX_PROJECT_CATEGORY_ID) ||
    projectRows.some(
      row =>
        row.category_id == null ||
        row.category_id === '' ||
        String(row.category_id) === INBOX_PROJECT_CATEGORY_ID,
    )
  ) {
    neededIds.add(INBOX_PROJECT_CATEGORY_ID);
  }
  if (neededIds.has(LIFE_ROAD_PROJECT_CATEGORY_ID)) {
    neededIds.add(LIFE_ROAD_PROJECT_CATEGORY_ID);
  }

  const merged = [...existing];
  for (const id of neededIds) {
    if (byId.has(id)) continue;
    if (id === INBOX_PROJECT_CATEGORY_ID) {
      const localInbox = await fetchLocalTableRowById('project_categories', id);
      const row = makeInboxProjectCategoryRow(localInbox ?? byId.get(id));
      merged.push(row);
      byId.set(id, row);
      continue;
    }
    if (id === LIFE_ROAD_PROJECT_CATEGORY_ID) {
      const localLifeRoad = await fetchLocalTableRowById('project_categories', id);
      const row = makeLifeRoadProjectCategoryRow(localLifeRoad ?? byId.get(id));
      merged.push(row);
      byId.set(id, row);
      continue;
    }
    const localRow = await fetchLocalTableRowById('project_categories', id);
    const row = localRow ?? makeProjectCategoryStubRow(id);
    merged.push(row);
    byId.set(id, row);
  }

  merged.sort((a, b) => {
    const aInbox = String(a.id) === INBOX_PROJECT_CATEGORY_ID ? 0 : 1;
    const bInbox = String(b.id) === INBOX_PROJECT_CATEGORY_ID ? 0 : 1;
    if (aInbox !== bInbox) return aInbox - bInbox;
    return Number(a.sort_order ?? 1000) - Number(b.sort_order ?? 1000);
  });

  rowsByTable.set('project_categories', merged);
}

/** 财务流水 account_id 引用 finance_accounts；补全待上传 bundle 中的账户行（含已 synced 但服务端缺失的账户） */
export async function ensureFinanceAccountRefsForApiUpload(
  rowsByTable: Map<string, Record<string, unknown>[]>,
): Promise<void> {
  const txnRows = rowsByTable.get('finance_transactions') ?? [];
  const scheduledRows = rowsByTable.get('finance_scheduled_expenses') ?? [];
  if (txnRows.length === 0 && scheduledRows.length === 0) return;

  const neededIds = new Set<string>();
  for (const row of [...txnRows, ...scheduledRows]) {
    const aid = row.account_id;
    if (aid != null && aid !== '') neededIds.add(String(aid));
  }
  if (neededIds.size === 0) return;

  const existing = rowsByTable.get('finance_accounts') ?? [];
  const byId = new Map(
    existing
      .filter(r => r.id != null && r.id !== '')
      .map(r => [String(r.id), r]),
  );

  const db = await getDatabase();
  if (!db) return;

  for (const id of neededIds) {
    if (byId.has(id)) continue;
    const row = await db.getFirstAsync<Record<string, unknown>>(
      'SELECT * FROM finance_accounts WHERE id = ? LIMIT 1',
      [id],
    );
    if (row) {
      existing.push(row);
      byId.set(id, row);
    }
  }

  if (existing.length > 0) {
    rowsByTable.set('finance_accounts', existing);
  }
}

/** habit_check_ins.habit_id 引用 habits；补全待上传 bundle 中的习惯行 */
export async function ensureHabitRefsForApiUpload(
  rowsByTable: Map<string, Record<string, unknown>[]>,
): Promise<void> {
  const checkInRows = rowsByTable.get('habit_check_ins') ?? [];
  if (checkInRows.length === 0) return;

  const neededIds = new Set<string>();
  for (const row of checkInRows) {
    const hid = row.habit_id;
    if (hid != null && hid !== '') neededIds.add(String(hid));
  }
  if (neededIds.size === 0) return;

  const existing = rowsByTable.get('habits') ?? [];
  const byId = new Map(
    existing
      .filter(r => r.id != null && r.id !== '')
      .map(r => [String(r.id), r]),
  );

  const db = await getDatabase();
  if (!db) return;

  for (const id of neededIds) {
    if (byId.has(id)) continue;
    const row = await db.getFirstAsync<Record<string, unknown>>(
      'SELECT * FROM habits WHERE id = ? LIMIT 1',
      [id],
    );
    if (row) {
      existing.push(row);
      byId.set(id, row);
    }
  }

  if (existing.length > 0) {
    rowsByTable.set('habits', existing);
  }
}

export function filterHabitCheckInsForCloudUpload(
  rows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
): Record<string, unknown>[] {
  const habitIds = new Set(
    (rowsByTable.get('habits') ?? [])
      .filter(r => r.id != null && r.id !== '')
      .map(r => String(r.id)),
  );
  return rows.filter(row => {
    const hid = row.habit_id;
    if (hid == null || hid === '') return false;
    return habitIds.has(String(hid));
  });
}

/** 内置收集箱优先，供 REST 上传 project_categories 时使用 */
export function sortProjectCategoriesForApiUpload(
  rows: Record<string, unknown>[],
): Record<string, unknown>[] {
  return [...rows].sort((a, b) => {
    const aInbox = String(a.id) === INBOX_PROJECT_CATEGORY_ID ? 0 : 1;
    const bInbox = String(b.id) === INBOX_PROJECT_CATEGORY_ID ? 0 : 1;
    if (aInbox !== bInbox) return aInbox - bInbox;
    return Number(a.sort_order ?? 1000) - Number(b.sort_order ?? 1000);
  });
}

/** 任务 category_id 引用 task_categories；将 project_categories 镜像并入待上传的 task_categories */
export function mergeProjectCategoriesIntoTaskCategoriesForCloud(
  rowsByTable: Map<string, Record<string, unknown>[]>,
): void {
  const projectCategories = rowsByTable.get('project_categories');
  if (!projectCategories?.length) return;

  const existing = rowsByTable.get('task_categories') ?? [];
  const ids = new Set(
    existing.map(r => r.id).filter(v => v != null && v !== '').map(v => String(v)),
  );
  const merged = [...existing];
  for (const row of projectCategories) {
    const id = row.id;
    if (id == null || id === '') continue;
    const sid = String(id);
    if (ids.has(sid)) continue;
    ids.add(sid);
    merged.push({ ...row });
  }
  rowsByTable.set('task_categories', merged);
}

function makeTaskCategoryMirrorRow(
  id: string,
  source?: Record<string, unknown>,
): Record<string, unknown> {
  const now = new Date().toISOString();
  return {
    id,
    name: typeof source?.name === 'string' && source.name.trim() ? source.name : '未命名分类',
    sort_order: typeof source?.sort_order === 'number' ? source.sort_order : 1000,
    created_at: typeof source?.created_at === 'string' ? source.created_at : now,
    updated_at: typeof source?.updated_at === 'string' ? source.updated_at : now,
    sync_status: typeof source?.sync_status === 'string' ? source.sync_status : 'synced',
    extra_data: source?.extra_data ?? null,
  };
}

/**
 * 上传 REST 前补齐 task_categories：
 * - 镜像全部 project_categories（tasks.category_id 外键指向 task_categories）
 * - 补全 tasks/projects 引用但镜像中缺失的分类行（含 pc_ 前缀项目分类）
 * - 优先从本地 SQLite 读取，避免占位「未命名分类」覆盖服务端
 */
export async function ensureTaskCategoryMirrorForApiUpload(
  rowsByTable: Map<string, Record<string, unknown>[]>,
): Promise<void> {
  await ensureProjectCategoryRefsForApiUpload(rowsByTable);
  mergeProjectCategoriesIntoTaskCategoriesForCloud(rowsByTable);

  const existing = rowsByTable.get('task_categories') ?? [];
  const byId = new Map(
    existing
      .filter(r => r.id != null && r.id !== '')
      .map(r => [String(r.id), r]),
  );
  const projectById = new Map(
    (rowsByTable.get('project_categories') ?? [])
      .filter(r => r.id != null && r.id !== '')
      .map(r => [String(r.id), r]),
  );

  const neededIds = new Set<string>();
  for (const table of ['tasks', 'projects'] as const) {
    for (const row of rowsByTable.get(table) ?? []) {
      const cid = row.category_id;
      if (cid != null && cid !== '') neededIds.add(String(cid));
    }
  }

  const merged = [...existing];
  for (const id of neededIds) {
    if (byId.has(id)) continue;
    const localTaskCategory = await fetchLocalTableRowById('task_categories', id);
    if (localTaskCategory) {
      merged.push(localTaskCategory);
      byId.set(id, localTaskCategory);
      continue;
    }
    const projectSource =
      projectById.get(id) ?? (await fetchLocalTableRowById('project_categories', id)) ?? undefined;
    const row = makeTaskCategoryMirrorRow(id, projectSource);
    merged.push(row);
    byId.set(id, row);
  }
  rowsByTable.set('task_categories', merged);
}
