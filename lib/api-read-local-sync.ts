/**
 * REST 读路径 → 本地 SQLite（3.A.3 读刀）。
 * 表域合并策略在 `api-read-local-merge.ts`；本文件只做通用 upsert / reconcile / pending overlay。
 */
import { getApiTablePrimaryKey, isApiReadableTable } from '@/lib/api-allowed-tables';
import {
    isLocalParentRowStillReferenced,
    nullifyLocalChildForeignKeys,
    preserveLocalForeignKeysOnEmptyApi,
    readReferencedParentIdsForReconcile,
} from '@/lib/api-fk-preserve';
import { sanitizeRowForLocalSeed } from '@/lib/api-local-row-seed';
import {
    clearApiRecordMissing,
    isApiRecordKnownMissing,
    markApiRecordMissing,
} from '@/lib/api-record-missing-cache';
import {
    mergeExistingLocalRowOnApiSync,
    normalizeDomainFieldsForLocalRow,
} from '@/lib/api-read-local-merge';
import { rowPrimaryKeyValue } from '@/lib/api-row-upsert';
import {
    beginCloudSqliteDirtyIgnoreBatch,
    endCloudSqliteDirtyIgnoreBatch,
} from '@/lib/cloud-sql-dirty-track';
import { getDatabase } from '@/lib/database';
import { dedupeRowsByPrimaryKey, readTablePrimaryKeyColumns } from '@/lib/sqlite-primary-key-dedupe';

export { isApiUpdatedAtNewer } from '@/lib/api-read-local-merge';

export type ApplyApiReadToLocalOptions = {
  /**
   * 全表列表读：将本地 `sync_status = 'synced'` 且不在本次 API 结果中的行与服务器对齐（物理删除）。
   */
  reconcileSnapshot?: boolean;
  /** 写入失败时向上抛出，供 catalog 等路径检测并触发重试 */
  throwOnError?: boolean;
  /**
   * 覆盖本地 pending_*（hydrate / 清债 adopt）。默认 false，保护未上传历史债。
   */
  overwritePending?: boolean;
};

/**
 * 财务账户/流水不做「快照差量物理删除」：后端若尚未收到初始余额等流水，
 * reconcile 会把本地已 synced 的流水删掉，导致账本余额归零。
 */
const API_RECONCILE_SKIP_TABLES = new Set([
  'finance_accounts',
  'finance_transactions',
  /** 打卡增量上传后 REST 列表可能尚未包含新行，reconcile 会误删本地已 synced 记录 */
  'habit_check_ins',
  /** 完成事件增量写入后 REST 列表/聚合可能滞后，避免 reconcile 误删本地记录 */
  'task_execution_events',
  'frog_completion_events',
  'project_completion_logs',
  /** 健康专用列表仅近 30 天，避免 reconcile 误删更早本地记录 */
  'health_records',
  'points_ledger',
]);

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function sqliteBindingFromJson(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    return v;
  }
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function normalizeApiRowForLocal(
  row: Record<string, unknown>,
  colNames: string[],
  table?: string,
): Record<string, unknown> {
  const out = { ...row };
  delete out.deleted_at;
  delete out.version;
  if (colNames.includes('sync_status')) {
    out.sync_status = 'synced';
  }
  normalizeDomainFieldsForLocalRow(out, colNames, table);
  return out;
}

async function readLocalColumnNames(table: string): Promise<string[]> {
  const db = await getDatabase();
  if (!db) return [];
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${quoteIdent(table)})`);
  return cols.map(c => c.name).filter(Boolean);
}

async function upsertRowsToLocalTable(
  table: string,
  rows: Record<string, unknown>[],
  colNames: string[],
  pkCols: string[],
  opts?: Pick<ApplyApiReadToLocalOptions, 'overwritePending'>,
): Promise<void> {
  const db = await getDatabase();
  if (!db || rows.length === 0) return;

  const safe = quoteIdent(table);
  const normalized = dedupeRowsByPrimaryKey(
    rows.map(r => normalizeApiRowForLocal(r, colNames, table)),
    pkCols,
  );

  const pkCol = pkCols[0];
  const hasSyncStatus = colNames.includes('sync_status');

  for (const obj of normalized) {
    if (hasSyncStatus && pkCol) {
      const pk = rowPrimaryKeyValue(obj, pkCols);
      if (pk) {
        const existing = await db.getFirstAsync<Record<string, unknown>>(
          `SELECT * FROM ${safe} WHERE ${quoteIdent(pkCol)} = ? LIMIT 1`,
          [pk],
        );
        // 本地 pending / LWW / 表域合并策略见 api-read-local-merge；
        // UI 仍靠 overlayServerRowsPassthrough 叠 pending。
        if (existing) {
          const decision = mergeExistingLocalRowOnApiSync(table, obj, existing, colNames, {
            overwritePending: opts?.overwritePending,
          });
          if (decision.action === 'skip') continue;
          preserveLocalForeignKeysOnEmptyApi(table, obj, existing, colNames);
          for (const col of colNames) {
            if (Object.prototype.hasOwnProperty.call(obj, col)) continue;
            const prev = existing[col];
            if (prev != null && prev !== '') {
              obj[col] = prev;
            }
          }
        }
      }
    }

    const keys = colNames.filter(c => Object.prototype.hasOwnProperty.call(obj, c));
    if (keys.length === 0) continue;

    const qCols = keys.map(c => quoteIdent(c)).join(', ');
    const placeholders = keys.map(() => '?').join(', ');
    const vals = keys.map(k => sqliteBindingFromJson(obj[k]));
    // 禁止 INSERT OR REPLACE：SQLite 会先 DELETE 旧行，触发 ON DELETE CASCADE
    //（如 habits → habit_check_ins），习惯详情软同步习惯行时会把打卡记录清空。
    const conflictCols = pkCols.filter((c) => keys.includes(c));
    if (conflictCols.length > 0 && conflictCols.length === pkCols.length) {
      const updateCols = keys.filter((c) => !pkCols.includes(c));
      if (updateCols.length === 0) {
        await db.runAsync(
          `INSERT INTO ${safe} (${qCols}) VALUES (${placeholders}) ON CONFLICT(${conflictCols
            .map((c) => quoteIdent(c))
            .join(', ')}) DO NOTHING`,
          vals,
        );
      } else {
        const setClause = updateCols
          .map((c) => `${quoteIdent(c)} = excluded.${quoteIdent(c)}`)
          .join(', ');
        await db.runAsync(
          `INSERT INTO ${safe} (${qCols}) VALUES (${placeholders})
           ON CONFLICT(${conflictCols.map((c) => quoteIdent(c)).join(', ')}) DO UPDATE SET ${setClause}`,
          vals,
        );
      }
    } else {
      await db.runAsync(`INSERT OR REPLACE INTO ${safe} (${qCols}) VALUES (${placeholders})`, vals);
    }
  }
}

async function reconcileSyncedRowsNotInSnapshot(
  table: string,
  pkCol: string,
  apiPkSet: Set<string>,
): Promise<void> {
  const db = await getDatabase();
  if (!db) return;

  const safe = quoteIdent(table);
  const pkQ = quoteIdent(pkCol);
  const referencedCategoryIds = await readReferencedParentIdsForReconcile(db, table);

  const localRows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT ${pkQ} AS __pk, sync_status FROM ${safe} WHERE sync_status = 'synced'`,
  );

  for (const row of localRows) {
    const pk = row.__pk == null || row.__pk === '' ? '' : String(row.__pk);
    if (!pk || apiPkSet.has(pk)) continue;
    if (referencedCategoryIds?.has(pk)) continue;
    await db.runAsync(`DELETE FROM ${safe} WHERE ${pkQ} = ?`, [pk]);
  }
}

/**
 * 将 REST 读到的行写入本地 SQLite（不触发脏表 / 增量上传）。
 */
export async function applyApiRowsToLocalTable(
  table: string,
  rows: Record<string, unknown>[],
  opts?: ApplyApiReadToLocalOptions,
): Promise<void> {
  if (!isApiReadableTable(table)) return;

  const db = await getDatabase();
  if (!db) return;

  const colNames = await readLocalColumnNames(table);
  if (colNames.length === 0) return;

  const pkCols = await readTablePrimaryKeyColumns(db, table);
  const pkCol = getApiTablePrimaryKey(table);

  const normalizedInput: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (row === null || typeof row !== 'object' || Array.isArray(row)) continue;
    normalizedInput.push(await sanitizeRowForLocalSeed(table, row));
  }

  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await upsertRowsToLocalTable(table, normalizedInput, colNames, pkCols, {
      overwritePending: opts?.overwritePending,
    });

    for (const row of dedupeRowsByPrimaryKey(normalizedInput, pkCols)) {
      const pk = rowPrimaryKeyValue(row, pkCols);
      if (pk) clearApiRecordMissing(table, pk);
    }

    if (opts?.reconcileSnapshot && !API_RECONCILE_SKIP_TABLES.has(table)) {
      const apiPkSet = new Set<string>();
      for (const row of dedupeRowsByPrimaryKey(normalizedInput, pkCols)) {
        const pk = rowPrimaryKeyValue(row, pkCols);
        if (pk) apiPkSet.add(pk);
      }
      await reconcileSyncedRowsNotInSnapshot(table, pkCol, apiPkSet);
    }
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
}

/**
 * 分类权威在 project_categories，task_categories 多为镜像。
 * 仅 task 表 404 时先尝试从 project 侧恢复；两侧都无再清 FK。
 */
async function recoverTaskCategoryFromProjectSide(pk: string): Promise<boolean> {
  if (isApiRecordKnownMissing('project_categories', pk)) return false;

  const { ensureLocalRowPresent } = await import('@/lib/api-local-row');
  const projectReady = await ensureLocalRowPresent('project_categories', pk);
  if (!projectReady) {
    markApiRecordMissing('project_categories', pk);
    return false;
  }

  const { ensureTaskCategoryMirrorLocally } = await import(
    '@/lib/repositories/tasks/task-category-mirror'
  );
  const mirrored = await ensureTaskCategoryMirrorLocally(pk);
  if (mirrored) {
    clearApiRecordMissing('task_categories', pk);
    return true;
  }
  return false;
}

/**
 * GET 单条 404：记负缓存、清空指向该主键的失效外键，并删除本地已 synced 且无引用的父行。
 * 即使本地没有父行，也会清理子表悬空 FK，避免反复 ensure → 404。
 */
export async function applyApiRecordMissingToLocal(table: string, pkValue: string): Promise<void> {
  if (!isApiReadableTable(table) || !pkValue.trim()) return;
  // 本地单例默认用户：服务端尚未建档案时 GET 404，不应清空本地资料
  if (table === 'users' && pkValue === 'default') return;

  const pk = pkValue.trim();
  markApiRecordMissing(table, pk);

  if (table === 'task_categories') {
    try {
      if (await recoverTaskCategoryFromProjectSide(pk)) return;
    } catch {
      /* 恢复失败则继续按双侧缺失处理 */
    }
    markApiRecordMissing('project_categories', pk);
  } else if (table === 'project_categories') {
    // 项目分类没了，任务侧镜像也不应再被 ensure 打网
    markApiRecordMissing('task_categories', pk);
  }

  const db = await getDatabase();
  if (!db) return;

  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await nullifyLocalChildForeignKeys(db, table, pk);
    if (table === 'project_categories') {
      await nullifyLocalChildForeignKeys(db, 'task_categories', pk);
    } else if (table === 'task_categories') {
      await nullifyLocalChildForeignKeys(db, 'project_categories', pk);
    }

    const colNames = await readLocalColumnNames(table);
    if (colNames.length === 0) return;

    const pkCol = getApiTablePrimaryKey(table);
    const local = await db.getFirstAsync<Record<string, unknown>>(
      `SELECT * FROM ${quoteIdent(table)} WHERE ${quoteIdent(pkCol)} = ? LIMIT 1`,
      [pk],
    );
    if (!local) return;
    if (colNames.includes('sync_status') && local.sync_status !== 'synced') return;
    // 置空子 FK 后再查；仍被引用则保留父行，避免 ON DELETE 连带破坏
    if (await isLocalParentRowStillReferenced(db, table, pk)) return;

    await db.runAsync(`DELETE FROM ${quoteIdent(table)} WHERE ${quoteIdent(pkCol)} = ?`, [pk]);
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
}

export async function syncApiReadResultToLocal(
  table: string,
  rows: Record<string, unknown>[] | Record<string, unknown> | null,
  opts?: ApplyApiReadToLocalOptions,
): Promise<void> {
  try {
    if (rows === null) {
      return;
    }
    if (Array.isArray(rows)) {
      await applyApiRowsToLocalTable(table, rows, opts);
      return;
    }
    await applyApiRowsToLocalTable(table, [rows], opts);
  } catch (e) {
    console.warn('[api-read-local-sync] 写入本地失败', table, e);
    if (opts?.throwOnError) throw e;
  }
}

// ---------------------------------------------------------------------------
// Pending overlay（读路径的另一侧：API 结果被本地未推送行覆盖，供 UI 立即可见）
// 与上方 sync（API → 本地）职责不同，但同属「读路径本地对齐」，集中维护。
// ---------------------------------------------------------------------------

async function tableHasSyncStatusColumn(table: string): Promise<boolean> {
  const db = await getDatabase();
  if (!db) return false;
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${quoteIdent(table)})`);
  return cols.some(c => c.name === 'sync_status');
}

/** 本地尚未同步到 REST 的行（含 pending_create / pending_update / pending_delete） */
async function readLocalPendingRows(table: string): Promise<Record<string, unknown>[]> {
  const db = await getDatabase();
  if (!db) return [];
  if (!(await tableHasSyncStatusColumn(table))) return [];
  const rows = await db.getAllAsync(
    `SELECT * FROM ${quoteIdent(table)} WHERE sync_status != 'synced'`,
  );
  return (rows as Record<string, unknown>[]) ?? [];
}

async function readLocalPendingRowByPk(
  table: string,
  pkValue: string,
): Promise<Record<string, unknown> | null> {
  const db = await getDatabase();
  if (!db || !pkValue.trim()) return null;
  if (!(await tableHasSyncStatusColumn(table))) return null;
  const pkCol = getApiTablePrimaryKey(table);
  const row = await db.getFirstAsync<Record<string, unknown>>(
    `SELECT * FROM ${quoteIdent(table)} WHERE ${quoteIdent(pkCol)} = ? AND sync_status != 'synced' LIMIT 1`,
    [pkValue],
  );
  return row ?? null;
}

/**
 * SERVER_AUTHORITATIVE_READS 下：用本地待同步行覆盖 REST 结果，使写入后 UI 立即可见。
 * pending_delete 会从列表中移除；pending_create/update 覆盖同主键的 API 行。
 */
export async function overlayServerRowsPassthrough<T extends Record<string, unknown>>(
  table: string,
  apiRows: T[],
): Promise<T[]> {
  const pending = await readLocalPendingRows(table);
  if (pending.length === 0) return apiRows;

  const pkCol = getApiTablePrimaryKey(table);
  const byPk = new Map<string, T>();
  for (const row of apiRows) {
    const pk = String(row[pkCol] ?? '').trim();
    if (pk) byPk.set(pk, row);
  }

  for (const local of pending) {
    const pk = String(local[pkCol] ?? '').trim();
    if (!pk) continue;
    if (local.sync_status === 'pending_delete') {
      byPk.delete(pk);
    } else {
      byPk.set(pk, local as T);
    }
  }

  return [...byPk.values()];
}

/** 单条记录：若本地有待同步版本则优先返回；pending_delete 视为不存在 */
export async function overlayServerRecordPassthrough<T extends Record<string, unknown>>(
  table: string,
  pkValue: string,
  apiRow: T | null,
): Promise<T | null> {
  const local = await readLocalPendingRowByPk(table, pkValue);
  if (!local) return apiRow;
  if (local.sync_status === 'pending_delete') return null;
  return local as T;
}
