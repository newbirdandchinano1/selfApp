import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { getDatabase } from '../../database.native';
import {
  BUILTIN_REVIEW_CUSTOM_SORT_START,
  isBuiltinReviewColumnId,
  isBuiltinReviewDimensionId,
  LEGACY_MONTHLY_DEFAULT_DIMENSION_IDS,
  LEGACY_WEEKLY_DEFAULT_DIMENSION_IDS,
  pinBuiltinReviewDimensions,
  REVIEW_TEMPLATE_DEFAULTS,
} from './review-template-defaults';
import type {
  CreateReviewColumnInput,
  CreateReviewDimensionInput,
  ReviewColumnRow,
  ReviewDimensionRow,
  ReviewDimensionTemplate,
  ReviewTemplateScope,
  UpdateReviewColumnInput,
  UpdateReviewDimensionInput,
} from './review-template.types';

const DIM_TABLE = 'review_dimensions';
const COL_TABLE = 'review_columns';

function sqlLocalNow(): string {
  return formatTaskAuditDatetimeLocal();
}

function newReviewId(prefix: string): string {
  return makeTimestampEntityId(`${prefix}_`, 7);
}

export function createReviewDimensionId(): string {
  return newReviewId('rd');
}

export function createReviewColumnId(): string {
  return newReviewId('rc');
}

/** 读路径已改走 `/api/pages/review/*`；仓库层只读 SQLite，禁止 List。 */
async function readReviewDimensionsLocalVisible(scope?: ReviewTemplateScope): Promise<ReviewDimensionRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  if (scope) {
    const rows = await db.getAllAsync<ReviewDimensionRow>(
      `SELECT * FROM review_dimensions WHERE scope = ? AND sync_status != 'pending_delete'`,
      [scope],
    );
    return rows ?? [];
  }
  const rows = await db.getAllAsync<ReviewDimensionRow>(
    `SELECT * FROM review_dimensions WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

async function readReviewColumnsLocalVisible(dimensionId?: string): Promise<ReviewColumnRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  if (dimensionId) {
    const rows = await db.getAllAsync<ReviewColumnRow>(
      `SELECT * FROM review_columns WHERE dimension_id = ? AND sync_status != 'pending_delete'`,
      [dimensionId],
    );
    return rows ?? [];
  }
  const rows = await db.getAllAsync<ReviewColumnRow>(
    `SELECT * FROM review_columns WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

export async function countReviewDimensions(scope: ReviewTemplateScope): Promise<number> {
  const rows = await readReviewDimensionsLocalVisible(scope);
  return rows.length;
}

export async function listReviewDimensions(scope: ReviewTemplateScope): Promise<ReviewDimensionRow[]> {
  const rows = sortBySortOrderAsc(await readReviewDimensionsLocalVisible(scope));
  return pinBuiltinReviewDimensions(scope, rows, d => d.sort_order ?? 0);
}

export async function listReviewColumnsForDimension(dimensionId: string): Promise<ReviewColumnRow[]> {
  return sortBySortOrderAsc(await readReviewColumnsLocalVisible(dimensionId));
}

export async function listReviewTemplate(scope: ReviewTemplateScope): Promise<ReviewDimensionTemplate[]> {
  const dims = await listReviewDimensions(scope);
  const out: ReviewDimensionTemplate[] = [];
  for (const dim of dims) {
    const cols = await listReviewColumnsForDimension(dim.id);
    out.push({
      id: dim.id,
      scope: dim.scope,
      title: dim.title,
      sortOrder: dim.sort_order,
      columns: cols.map(c => ({
        id: c.id,
        dimensionId: c.dimension_id,
        title: c.title,
        placeholder: c.placeholder ?? '',
        sortOrder: c.sort_order,
      })),
    });
  }
  return out;
}

export async function getReviewDimensionById(id: string): Promise<ReviewDimensionRow | null> {
  const db = await getDatabase();
  if (!db) return null;
  return db.getFirstAsync<ReviewDimensionRow>(
    `SELECT * FROM review_dimensions WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [id],
  );
}

export async function getReviewColumnById(id: string): Promise<ReviewColumnRow | null> {
  const db = await getDatabase();
  if (!db) return null;
  return db.getFirstAsync<ReviewColumnRow>(
    `SELECT * FROM review_columns WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [id],
  );
}

/** P2.6：模板维度/栏目写路径服务器优先；禁止 pending_* 成功态。 */
export async function createReviewDimension(input: CreateReviewDimensionInput): Promise<void> {
  const title = input.title.trim();
  if (!title) throw new Error('title required');
  const existing = await getReviewDimensionRowAny(input.id);
  if (existing && existing.sync_status !== 'pending_delete') return;

  const nowLocal = sqlLocalNow();
  const sort_order = input.sort_order ?? 1000;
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
    scope: input.scope,
    title,
    sort_order,
    created_at: existing?.created_at ?? nowLocal,
    updated_at: nowLocal,
    extra_data: existing?.extra_data ?? null,
    expected_rev: Number((existing as { server_rev?: number | null } | null)?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    if (existing) {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(DIM_TABLE, input.id, payload);
      } catch (updateErr) {
        const { ApiRequestError } = await import('@/lib/api-client');
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>(DIM_TABLE, payload);
      }
    } else {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>(DIM_TABLE, payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(DIM_TABLE, input.id, payload);
      }
    }
    assertCrudRowPersisted(serverRow, '复盘维度');
    await hydrateLocalFromServerRow(DIM_TABLE, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('复盘维度', e);
  }
  invalidateInflightApiTableFetch(DIM_TABLE);
}

export async function updateReviewDimension(id: string, input: UpdateReviewDimensionInput): Promise<boolean> {
  const current = await getReviewDimensionRowAny(id);
  if (!current || current.sync_status === 'pending_delete') return false;
  const title = input.title !== undefined ? input.title.trim() : current.title;
  if (!title) throw new Error('title required');
  const sort_order = input.sort_order ?? current.sort_order;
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

  const payload = attachPushOccFields({
    id,
    scope: current.scope,
    title,
    sort_order,
    created_at: current.created_at,
    updated_at: nowLocal,
    extra_data: current.extra_data,
    expected_rev: Number((current as { server_rev?: number | null }).server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = current.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>(DIM_TABLE, payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(DIM_TABLE, id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(DIM_TABLE, id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>(DIM_TABLE, payload);
      }
    }
    assertCrudRowPersisted(serverRow, '复盘维度');
    await hydrateLocalFromServerRow(DIM_TABLE, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('复盘维度', e);
  }
  invalidateInflightApiTableFetch(DIM_TABLE);
  return true;
}

export async function deleteReviewDimension(id: string): Promise<void> {
  if (isBuiltinReviewDimensionId(id)) {
    throw new Error('内置维度不可删除');
  }
  const db = await getDatabase();
  if (!db) throw new Error('database not available');
  const current = await getReviewDimensionRowAny(id);
  if (!current) return;

  const columns =
    (await db.getAllAsync<{ id: string; sync_status: string | null }>(
      `SELECT id, sync_status FROM ${COL_TABLE} WHERE dimension_id = ?`,
      [id],
    )) ?? [];

  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();
    for (const col of columns) {
      if (col.sync_status !== 'pending_create') {
        try {
          await apiDeleteRecord(COL_TABLE, col.id);
        } catch (e) {
          if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) throw e;
        }
      }
      await db.runAsync(`DELETE FROM ${COL_TABLE} WHERE id = ?`, [col.id]);
    }
    if (current.sync_status !== 'pending_create') {
      try {
        await apiDeleteRecord(DIM_TABLE, id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) throw e;
      }
    }
    await db.runAsync(`DELETE FROM ${DIM_TABLE} WHERE id = ?`, [id]);
  } catch (e) {
    throw formatServerFirstWriteError('复盘维度删除', e);
  }
  invalidateInflightApiTableFetch(DIM_TABLE);
  invalidateInflightApiTableFetch(COL_TABLE);
}

export async function createReviewColumn(input: CreateReviewColumnInput): Promise<void> {
  const dim = await getReviewDimensionById(input.dimension_id);
  if (!dim) throw new Error('dimension not found');
  const title = input.title.trim();
  if (!title) throw new Error('title required');
  const existing = await getReviewColumnRowAny(input.id);
  if (existing && existing.sync_status !== 'pending_delete') return;

  const nowLocal = sqlLocalNow();
  const placeholder = input.placeholder?.trim() || null;
  const sort_order = input.sort_order ?? 1000;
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
    dimension_id: input.dimension_id,
    title,
    placeholder,
    sort_order,
    created_at: existing?.created_at ?? nowLocal,
    updated_at: nowLocal,
    extra_data: existing?.extra_data ?? null,
    expected_rev: Number((existing as { server_rev?: number | null } | null)?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    if (existing) {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(COL_TABLE, input.id, payload);
      } catch (updateErr) {
        const { ApiRequestError } = await import('@/lib/api-client');
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>(COL_TABLE, payload);
      }
    } else {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>(COL_TABLE, payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(COL_TABLE, input.id, payload);
      }
    }
    assertCrudRowPersisted(serverRow, '复盘栏目');
    await hydrateLocalFromServerRow(COL_TABLE, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('复盘栏目', e);
  }
  invalidateInflightApiTableFetch(COL_TABLE);
}

export async function updateReviewColumn(id: string, input: UpdateReviewColumnInput): Promise<boolean> {
  const current = await getReviewColumnRowAny(id);
  if (!current || current.sync_status === 'pending_delete') return false;
  const title = input.title !== undefined ? input.title.trim() : current.title;
  if (!title) throw new Error('title required');
  const placeholder =
    input.placeholder !== undefined ? input.placeholder?.trim() || null : current.placeholder;
  const sort_order = input.sort_order ?? current.sort_order;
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

  const payload = attachPushOccFields({
    id,
    dimension_id: current.dimension_id,
    title,
    placeholder,
    sort_order,
    created_at: current.created_at,
    updated_at: nowLocal,
    extra_data: current.extra_data,
    expected_rev: Number((current as { server_rev?: number | null }).server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = current.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>(COL_TABLE, payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(COL_TABLE, id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(COL_TABLE, id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>(COL_TABLE, payload);
      }
    }
    assertCrudRowPersisted(serverRow, '复盘栏目');
    await hydrateLocalFromServerRow(COL_TABLE, serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('复盘栏目', e);
  }
  invalidateInflightApiTableFetch(COL_TABLE);
  return true;
}

export async function deleteReviewColumn(id: string): Promise<void> {
  if (isBuiltinReviewColumnId(id)) {
    throw new Error('内置栏目不可删除');
  }
  const db = await getDatabase();
  if (!db) throw new Error('database not available');
  const current = await getReviewColumnRowAny(id);
  if (!current) return;

  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();
    if (current.sync_status !== 'pending_create') {
      try {
        await apiDeleteRecord(COL_TABLE, id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) throw e;
      }
    }
    await db.runAsync(`DELETE FROM ${COL_TABLE} WHERE id = ?`, [id]);
  } catch (e) {
    throw formatServerFirstWriteError('复盘栏目删除', e);
  }
  invalidateInflightApiTableFetch(COL_TABLE);
}

async function getReviewDimensionRowAny(id: string): Promise<ReviewDimensionRow | null> {
  const db = await getDatabase();
  if (!db) return null;
  return db.getFirstAsync<ReviewDimensionRow>(`SELECT * FROM review_dimensions WHERE id = ? LIMIT 1`, [id]);
}

async function getReviewColumnRowAny(id: string): Promise<ReviewColumnRow | null> {
  const db = await getDatabase();
  if (!db) return null;
  return db.getFirstAsync<ReviewColumnRow>(`SELECT * FROM review_columns WHERE id = ? LIMIT 1`, [id]);
}

type DefaultReviewDimensionDef =
  | (typeof REVIEW_TEMPLATE_DEFAULTS)['daily'][number]
  | (typeof REVIEW_TEMPLATE_DEFAULTS)['weekly'][number]
  | (typeof REVIEW_TEMPLATE_DEFAULTS)['monthly'][number];

type DefaultReviewColumnDef = DefaultReviewDimensionDef['columns'][number];

/**
 * 启动种子写撞上 OCC / 版本冲突：以服务端行为准灌本地，避免拦死 init。
 * 返回 true 表示已恢复（或可安全跳过）。
 */
async function recoverReviewSeedConflict(
  table: typeof DIM_TABLE | typeof COL_TABLE,
  id: string,
  err: unknown,
): Promise<boolean> {
  const { isStaleLocalBootstrapError } = await import('@/lib/bootstrap-stale-local-recover');
  if (!isStaleLocalBootstrapError(err)) return false;

  try {
    const { occPayloadOf } = await import('@/lib/sync-write-meta');
    const { hydrateLocalFromServerRow } = await import('@/lib/api/server-first-write');
    const payload = occPayloadOf(err);
    if (payload?.row && typeof payload.row === 'object') {
      await hydrateLocalFromServerRow(table, payload.row as Record<string, unknown>);
      return true;
    }
    const { ensureApiLoggedIn, apiGetRecord } = await import('@/lib/api-client');
    await ensureApiLoggedIn();
    const serverRow = await apiGetRecord<Record<string, unknown>>(table, id);
    await hydrateLocalFromServerRow(table, serverRow);
    return true;
  } catch (hydrateErr) {
    console.warn('[review-template] seed conflict hydrate failed', table, id, hydrateErr);
    // 单行灌库失败 → 返回 false，让错误上抛，由启动层清本地重拉
    return false;
  }
}

async function ensureDefaultReviewDimension(
  scope: ReviewTemplateScope,
  dim: DefaultReviewDimensionDef,
): Promise<void> {
  try {
    const existing = await getReviewDimensionRowAny(dim.id);
    const title = dim.title.trim();
    const sortOrder = dim.sort_order ?? 1000;
    if (!existing || existing.sync_status === 'pending_delete') {
      await createReviewDimension({
        id: dim.id,
        scope,
        title,
        sort_order: sortOrder,
      });
      return;
    }
    const changed =
      existing.scope !== scope || existing.title !== title || existing.sort_order !== sortOrder;
    if (!changed) return;
    // scope 变更极少见：走 update 的 title/sort；若 scope 不同先硬删本地墓碑外行再 create
    if (existing.scope !== scope) {
      const db = await getDatabase();
      if (db) await db.runAsync(`DELETE FROM ${DIM_TABLE} WHERE id = ?`, [dim.id]);
      await createReviewDimension({
        id: dim.id,
        scope,
        title,
        sort_order: sortOrder,
      });
      return;
    }
    await updateReviewDimension(dim.id, { title, sort_order: sortOrder });
  } catch (e) {
    if (await recoverReviewSeedConflict(DIM_TABLE, dim.id, e)) return;
    throw e;
  }
}

async function ensureDefaultReviewColumn(
  dim: DefaultReviewDimensionDef,
  col: DefaultReviewColumnDef,
): Promise<void> {
  try {
    const existing = await getReviewColumnRowAny(col.id);
    const title = col.title.trim();
    const placeholder = col.placeholder ?? '';
    const sortOrder = col.sort_order ?? 1000;
    if (!existing || existing.sync_status === 'pending_delete') {
      await createReviewColumn({
        id: col.id,
        dimension_id: dim.id,
        title,
        placeholder,
        sort_order: sortOrder,
      });
      return;
    }
    const changed =
      existing.dimension_id !== dim.id ||
      existing.title !== title ||
      (existing.placeholder ?? '') !== placeholder ||
      existing.sort_order !== sortOrder;
    if (!changed) return;
    if (existing.dimension_id !== dim.id) {
      const db = await getDatabase();
      if (db) await db.runAsync(`DELETE FROM ${COL_TABLE} WHERE id = ?`, [col.id]);
      await createReviewColumn({
        id: col.id,
        dimension_id: dim.id,
        title,
        placeholder,
        sort_order: sortOrder,
      });
      return;
    }
    await updateReviewColumn(col.id, {
      title,
      placeholder,
      sort_order: sortOrder,
    });
  } catch (e) {
    if (await recoverReviewSeedConflict(COL_TABLE, col.id, e)) return;
    throw e;
  }
}

/** 各 scope 无活跃维度时写入内置模板（含云恢复后仅软删除占位行的场景） */
export async function ensureReviewTemplateDefaults(): Promise<void> {
  for (const scope of ['daily', 'weekly', 'monthly'] as const) {
    const count = await countReviewDimensions(scope);
    if (count > 0) continue;
    const defs = REVIEW_TEMPLATE_DEFAULTS[scope];
    for (const dim of defs) {
      await ensureDefaultReviewDimension(scope, dim);
      for (const col of dim.columns) {
        await ensureDefaultReviewColumn(dim, col);
      }
    }
  }
}

const LEGACY_DAILY_DIM_IDS = ['rd_daily_audit', 'rd_daily_insight', 'rd_daily_iter'] as const;

/**
 * 一次性：若日复盘仍是旧版三块 Audit/Insight/Iteration 默认结构，则替换为极简两问。
 * 用户已自定义维度（ID 集合不同）则跳过，避免覆盖。
 */
export async function migrateDailyTemplateToMinimalIfNeeded(): Promise<void> {
  const { AppSettingKey, getAppSettingRaw, setAppSetting } = await import('@/lib/app-settings-store');
  const flag = await getAppSettingRaw(AppSettingKey.reviewMinimalDailyTemplateV1);
  if (flag === '1' || flag === 'true') return;

  await ensureReviewTemplateDefaults();

  const dims = await listReviewDimensions('daily');
  const idSet = new Set(dims.map(d => d.id));
  const isLegacyDefault =
    dims.length === LEGACY_DAILY_DIM_IDS.length &&
    LEGACY_DAILY_DIM_IDS.every(id => idSet.has(id));

  if (isLegacyDefault) {
    for (const id of LEGACY_DAILY_DIM_IDS) {
      await deleteReviewDimension(id);
    }
    for (const dim of REVIEW_TEMPLATE_DEFAULTS.daily) {
      await ensureDefaultReviewDimension('daily', dim);
      for (const col of dim.columns) {
        await ensureDefaultReviewColumn(dim, col);
      }
    }
  }

  await setAppSetting(AppSettingKey.reviewMinimalDailyTemplateV1, '1');
}

async function softDeleteLegacyDefaultDimension(id: string): Promise<void> {
  if (isBuiltinReviewDimensionId(id)) return;
  const existing = await getReviewDimensionRowAny(id);
  if (!existing || existing.sync_status === 'pending_delete') return;
  try {
    await deleteReviewDimension(id);
  } catch (e) {
    if (__DEV__) console.warn('[review-template] legacy soft-delete failed', id, e);
  }
}

/**
 * 确保指定 scope 始终有六大内置模块（健康/任务/财务/日常/缺陷/新想法）；
 * 自定义维度排在 sort≥100 之后。
 */
export async function ensureBuiltinReviewModules(scope: ReviewTemplateScope): Promise<void> {
  const defs = REVIEW_TEMPLATE_DEFAULTS[scope];
  for (const dim of defs) {
    await ensureDefaultReviewDimension(scope, dim);
    for (const col of dim.columns) {
      await ensureDefaultReviewColumn(dim, col);
    }
  }

  const dims = await listReviewDimensions(scope);
  let nextSort = BUILTIN_REVIEW_CUSTOM_SORT_START;
  for (const dim of dims) {
    if (isBuiltinReviewDimensionId(dim.id)) continue;
    if (dim.sort_order < BUILTIN_REVIEW_CUSTOM_SORT_START) {
      try {
        await updateReviewDimension(dim.id, { sort_order: nextSort });
      } catch (e) {
        if (await recoverReviewSeedConflict(DIM_TABLE, dim.id, e)) {
          nextSort += 10;
          continue;
        }
        throw e;
      }
      nextSort += 10;
    }
  }
}

/**
 * 确保日复盘始终有六大内置模块；自定义维度排在其后。
 * 已有自定义维度会保留，仅调整排序。
 */
export async function ensureBuiltinDailyReviewModules(): Promise<void> {
  const { AppSettingKey, getAppSettingRaw, setAppSetting } = await import('@/lib/app-settings-store');
  const migrated = await getAppSettingRaw(AppSettingKey.reviewBuiltinDailyModulesV1);
  await ensureBuiltinReviewModules('daily');
  if (migrated === '1') return;
  await setAppSetting(AppSettingKey.reviewBuiltinDailyModulesV1, '1');
}

/**
 * 日/周/月对齐六大内置模块；软删除旧版周/月默认维度（汇总本周事件等）。
 */
export async function ensureBuiltinCascadeReviewModules(): Promise<void> {
  const { AppSettingKey, getAppSettingRaw, setAppSetting } = await import('@/lib/app-settings-store');
  const cascadeDone = await getAppSettingRaw(AppSettingKey.reviewBuiltinCascadeModulesV1);
  if (cascadeDone === '1') {
    // 标记已完成仍补齐缺失维度，但不重复写 app_settings / 软删旧默认
    await ensureBuiltinReviewModules('daily');
    await ensureBuiltinReviewModules('weekly');
    await ensureBuiltinReviewModules('monthly');
    return;
  }

  for (const id of LEGACY_WEEKLY_DEFAULT_DIMENSION_IDS) {
    await softDeleteLegacyDefaultDimension(id);
  }
  for (const id of LEGACY_MONTHLY_DEFAULT_DIMENSION_IDS) {
    await softDeleteLegacyDefaultDimension(id);
  }

  await ensureBuiltinReviewModules('daily');
  await ensureBuiltinReviewModules('weekly');
  await ensureBuiltinReviewModules('monthly');

  await setAppSetting(AppSettingKey.reviewBuiltinDailyModulesV1, '1');
  await setAppSetting(AppSettingKey.reviewBuiltinCascadeModulesV1, '1');
}
