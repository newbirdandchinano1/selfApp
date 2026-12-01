/**
 * D1 全量/单表上传与打包（3.A.4）。
 */
import { setLastCloudAlignAtIso, setLastFullCloudBackupAtIso } from '@/lib/cloud-backup-meta';
import { CLOUD_BACKUP_NOT_CONFIGURED_MSG, getCloudAuthToken } from '@/lib/cloud-backup-config';
import { executeCloudSql } from '@/lib/cloud-sql-client';
import { clearAllCloudSqliteDirtyTables } from '@/lib/cloud-sql-dirty-track';
import { throwIfAborted, isAbortError } from '@/lib/cloud-fetch-retry';
import { getDatabase } from '@/lib/database';
import {
  dedupeLocalTablesByPrimaryKeyIfNeeded,
  dedupeRowsByPrimaryKey,
  readTablePrimaryKeyColumns,
} from '@/lib/sqlite-primary-key-dedupe';
import {
  type CloudSyncProgress,
  type CloudSyncResult,
  insertBatchRowCount,
  isSafeSqliteTableName,
  quoteIdent,
  serializeErrorForDiagnostic,
  sqliteBindingFromJson,
  yieldToUi,
} from '@/lib/cloud-sql-sync-util';
import {
  buildLocalForeignKeyGraph,
  ensureCloudTableExists,
  expandTablesForCloudUpload,
  getLocalCreateTableSql,
  listLocalUserTables,
  prepareRowsForCloudInsert,
  recreateSingleCloudTableFromLocal,
  sortTablesForCloudInsert,
  trySetCloudForeignKeys,
} from '@/lib/cloud-sql-sync-schema';
import {
  ensureHabitRefsForApiUpload,
  ensureProjectCategoryRefsForApiUpload,
  ensureTaskCategoryMirrorForApiUpload,
} from '@/lib/cloud-sql-sync-refs';

/**
 * 将单张本地表推送到云端：先确保表存在 → 清空并写入；
 * 任一步失败则仅对该表 DROP 重建后再推送一次。
 */
async function pushLocalTableRowsToCloud(
  table: string,
  rows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
  signal?: AbortSignal,
): Promise<number> {
  const createSql = await getLocalCreateTableSql(table);
  if (!createSql) throw new Error(`本地不存在表 ${table} 的建表语句`);

  const uploadRows = async (): Promise<number> => {
    const prepared = await prepareRowsForCloudInsert(table, rows, rowsByTable);
    const dbForPk = await getDatabase();
    const pkCols = await readTablePrimaryKeyColumns(dbForPk, table);
    const deduped = dedupeRowsByPrimaryKey(prepared, pkCols);
    return insertCloudTableRows(table, deduped, signal);
  };

  const syncUsingExistingOrNewTable = async (): Promise<number> => {
    await ensureCloudTableExists(table, createSql, signal);
    await trySetCloudForeignKeys(false, signal);
    try {
      const del = await executeCloudSql(`DELETE FROM ${quoteIdent(table)}`, undefined, { signal });
      if (!del.ok && !/no such table/i.test(del.message)) {
        throw new Error(`云端清空表 ${table} 失败：${del.message}`);
      }
      return await uploadRows();
    } finally {
      await trySetCloudForeignKeys(true, signal);
    }
  };

  try {
    return await syncUsingExistingOrNewTable();
  } catch (firstError) {
    if (__DEV__) {
      console.warn(
        `[cloud] 表 ${table} 常规同步失败，将删表重建后重试`,
        firstError instanceof Error ? firstError.message : firstError,
      );
    }
    await recreateSingleCloudTableFromLocal(table, createSql, signal);
    return await uploadRows();
  }
}
function isTooManySqlVariablesError(message: string): boolean {
  return /too many sql variables/i.test(message);
}

export async function insertCloudTableRows(
  table: string,
  rows: Record<string, unknown>[],
  signal?: AbortSignal,
  opts?: { singleRowOnly?: boolean },
): Promise<number> {
  if (rows.length === 0) return 0;

  const colNames = await readLocalTableColumns(table);
  if (colNames.length === 0) return 0;

  const qCols = colNames.map(c => quoteIdent(c)).join(', ');
  const rowPlaceholder = `(${colNames.map(() => '?').join(', ')})`;
  let batchSize = opts?.singleRowOnly ? 1 : insertBatchRowCount(colNames.length);
  let inserted = 0;

  for (let i = 0; i < rows.length; ) {
    throwIfAborted(signal);
    const batch = rows.slice(i, i + batchSize);
    const params: (string | number | null)[] = [];
    for (const row of batch) {
      for (const col of colNames) {
        params.push(sqliteBindingFromJson(row[col]));
      }
    }

    const sql =
      batch.length === 1
        ? `INSERT OR REPLACE INTO ${quoteIdent(table)} (${qCols}) VALUES ${rowPlaceholder}`
        : `INSERT OR REPLACE INTO ${quoteIdent(table)} (${qCols}) VALUES ${batch.map(() => rowPlaceholder).join(', ')}`;

    const ins = await executeCloudSql(sql, params, { signal });
    if (!ins.ok) {
      if (batchSize > 1 && isTooManySqlVariablesError(ins.message)) {
        batchSize = Math.max(1, Math.floor(batchSize / 2));
        continue;
      }
      throw new Error(`写入云端表 ${table} 失败：${ins.message}`);
    }

    inserted += batch.length;
    i += batch.length;
  }

  return inserted;
}

export async function readLocalTableRows(table: string): Promise<Record<string, unknown>[]> {
  const db = await getDatabase();
  const safe = quoteIdent(table);
  const rows = await db.getAllAsync(`SELECT * FROM ${safe}`);
  return (rows as Record<string, unknown>[]) ?? [];
}

export async function readLocalTableColumns(table: string): Promise<string[]> {
  const db = await getDatabase();
  const safe = quoteIdent(table);
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${safe})`);
  return cols.map(c => c.name).filter(Boolean);
}

export type LocalTableUploadBundle = {
  insertOrder: string[];
  rowsByTable: Map<string, Record<string, unknown>[]>;
};

/** 按外键依赖收集本地表数据，供 D1 备份与 REST 上传复用 */
export async function collectLocalTablesDataForUpload(
  seedTables: string[],
  opts?: {
    signal?: AbortSignal;
    onProgress?: (p: CloudSyncProgress) => void;
  },
): Promise<LocalTableUploadBundle> {
  if (seedTables.length === 0) {
    return { insertOrder: [], rowsByTable: new Map() };
  }

  const report = (p: CloudSyncProgress) => opts?.onProgress?.(p);

  report({ phase: 'collecting', tableLabel: '分析表依赖' });
  await yieldToUi();
  const graph = await buildLocalForeignKeyGraph();
  const tables = expandTablesForCloudUpload(seedTables, graph);
  if (tables.length === 0) {
    return { insertOrder: [], rowsByTable: new Map() };
  }

  const insertOrder = sortTablesForCloudInsert(tables, graph);
  const total = insertOrder.length;

  await dedupeLocalTablesByPrimaryKeyIfNeeded(insertOrder, { markDirty: false });

  const rowsByTable = new Map<string, Record<string, unknown>[]>();
  for (let i = 0; i < insertOrder.length; i++) {
    const table = insertOrder[i]!;
    throwIfAborted(opts?.signal);
    report({
      phase: 'collecting',
      tableIndex: i + 1,
      tableCount: total,
      tableLabel: table,
    });
    await yieldToUi();
    rowsByTable.set(table, await readLocalTableRows(table));
  }
  await ensureProjectCategoryRefsForApiUpload(rowsByTable);
  await ensureTaskCategoryMirrorForApiUpload(rowsByTable);
  await ensureHabitRefsForApiUpload(rowsByTable);

  return { insertOrder, rowsByTable };
}

export async function prepareLocalRowsForUpload(
  table: string,
  rows: Record<string, unknown>[],
  rowsByTable: Map<string, Record<string, unknown>[]>,
): Promise<Record<string, unknown>[]> {
  return prepareRowsForCloudInsert(table, rows, rowsByTable);
}

export async function listLocalUserTablesForUpload(): Promise<string[]> {
  return listLocalUserTables();
}

export { listLocalUserTablesForUpload as listLocalUserTablesForApiUpload };

export async function pushLocalTablesToCloudBatch(
  seedTables: string[],
  opts?: {
    signal?: AbortSignal;
    onProgress?: (p: CloudSyncProgress) => void;
  },
): Promise<number> {
  const { insertOrder, rowsByTable } = await collectLocalTablesDataForUpload(seedTables, opts);
  if (insertOrder.length === 0) return 0;

  const report = (p: CloudSyncProgress) => opts?.onProgress?.(p);
  const total = insertOrder.length;

  let rowCount = 0;
  for (let i = 0; i < insertOrder.length; i++) {
    const table = insertOrder[i]!;
    throwIfAborted(opts?.signal);
    report({
      phase: 'uploading',
      tableIndex: i + 1,
      tableCount: total,
      tableLabel: table,
    });
    await yieldToUi();
    const rawRows = rowsByTable.get(table) ?? [];
    rowCount += await pushLocalTableRowsToCloud(table, rawRows, rowsByTable, opts?.signal);
  }

  return rowCount;
}

/** 将单张本地表及其外键关联表一并推送到云端 */
export async function pushLocalTableToCloud(table: string, opts?: { signal?: AbortSignal }): Promise<number> {
  if (!isSafeSqliteTableName(table)) throw new Error(`非法表名：${table}`);
  return pushLocalTablesToCloudBatch([table], opts);
}

/** 一键全量备份：本地所有 SQLite 表 → 云端 */
export async function triggerCloudFullBackup(opts?: {
  signal?: AbortSignal;
  onProgress?: (p: CloudSyncProgress) => void;
}): Promise<CloudSyncResult> {
  const report = (p: CloudSyncProgress) => opts?.onProgress?.(p);
  const token = await getCloudAuthToken();
  if (!token) {
    return {
      ok: false,
      reason: 'no_config',
      message: CLOUD_BACKUP_NOT_CONFIGURED_MSG,
      diagnosticText: CLOUD_BACKUP_NOT_CONFIGURED_MSG,
    };
  }

  const dbProbe = await getDatabase();
  if (!dbProbe) {
    const message = '当前环境无本地 SQLite（例如 Web），无法执行全量备份。';
    return { ok: false, reason: 'unsupported_platform', message, diagnosticText: message };
  }

  report({ phase: 'preparing' });
  let tables: string[];
  try {
    report({ phase: 'collecting' });
    tables = await listLocalUserTables();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const message = `读取本地表列表失败：${msg}`;
    return {
      ok: false,
      reason: 'collect_failed',
      message,
      diagnosticText: [message, '', serializeErrorForDiagnostic(e)].join('\n'),
    };
  }

  const lastUpdated = new Date().toISOString();
  let rowCount = 0;

  try {
    rowCount = await pushLocalTablesToCloudBatch(tables, {
      signal: opts?.signal,
      onProgress: report,
    });
  } catch (e) {
    if (isAbortError(e) || opts?.signal?.aborted) {
      const message = '全量备份已中止';
      return { ok: false, reason: 'aborted', message, diagnosticText: message };
    }
    const msg = e instanceof Error ? e.message : String(e);
    return {
      ok: false,
      reason: 'upload_failed',
      message: msg,
      diagnosticText: [msg, '', serializeErrorForDiagnostic(e)].join('\n'),
    };
  }

  await setLastFullCloudBackupAtIso(lastUpdated);
  await setLastCloudAlignAtIso(lastUpdated);
  clearAllCloudSqliteDirtyTables();
  return { ok: true, tableCount: tables.length, rowCount, lastUpdated };
}
