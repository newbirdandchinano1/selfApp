/**
 * D1 全量恢复 / 对齐（3.A.4）。
 */
import { setLastCloudAlignAtIso, setLastFullCloudBackupAtIso } from '@/lib/cloud-backup-meta';
import { CLOUD_BACKUP_NOT_CONFIGURED_MSG, getCloudAuthToken } from '@/lib/cloud-backup-config';
import { executeCloudSql } from '@/lib/cloud-sql-client';
import {
  beginCloudSqliteDirtyIgnoreBatch,
  clearAllCloudSqliteDirtyTables,
  endCloudSqliteDirtyIgnoreBatch,
} from '@/lib/cloud-sql-dirty-track';
import { isSilentCloudRestoreInFlight, setSilentCloudRestoreInFlight } from '@/lib/cloud-sync-flags';
import { throwIfAborted, isAbortError } from '@/lib/cloud-fetch-retry';
import { getDatabase, initDatabase } from '@/lib/database';
import {
  dedupeRowsByPrimaryKey,
  readTablePrimaryKeyColumns,
} from '@/lib/sqlite-primary-key-dedupe';
import {
  type CloudRestoreResult,
  type CloudSyncProgress,
  quoteIdent,
  serializeErrorForDiagnostic,
  sqliteBindingFromJson,
  yieldToUi,
} from '@/lib/cloud-sql-sync-util';
import {
  buildLocalForeignKeyGraph,
  expandTablesForCloudApply,
  getCloudCreateTableSql,
  getLocalCreateTableSql,
  listCloudUserTables,
  listLocalUserTables,
  sortTablesForCloudDelete,
  sortTablesForCloudInsert,
} from '@/lib/cloud-sql-sync-schema';
import { pushLocalTablesToCloudBatch } from '@/lib/cloud-sql-sync-upload';

async function applyCloudRowsToLocalTableWithoutDelete(
  table: string,
  rows: unknown[],
  signal?: AbortSignal,
): Promise<number> {
  const db = await getDatabase();
  const safe = quoteIdent(table);
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${safe})`);
  const colNames = cols.map(c => c.name).filter(Boolean);
  if (colNames.length === 0) throw new Error(`本机不存在表 ${table}`);

  const pkCols = await readTablePrimaryKeyColumns(db, table);
  const normalized: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (row === null || typeof row !== 'object' || Array.isArray(row)) continue;
    normalized.push(row as Record<string, unknown>);
  }
  const deduped = dedupeRowsByPrimaryKey(normalized, pkCols);

  let count = 0;
  for (const obj of deduped) {
    throwIfAborted(signal);
    const keys = colNames.filter(c => Object.prototype.hasOwnProperty.call(obj, c));
    if (keys.length === 0) continue;
    const qCols = keys.map(c => quoteIdent(c)).join(', ');
    const placeholders = keys.map(() => '?').join(', ');
    const vals = keys.map(k => sqliteBindingFromJson(obj[k]));
    // 同 api-read-local-sync：避免 INSERT OR REPLACE 触发 CASCADE 清子表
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
    count += 1;
  }
  return count;
}

/** 从云同步：云端所有表 → 覆盖本地 */
export async function triggerCloudFullRestore(opts?: {
  signal?: AbortSignal;
  onProgress?: (p: CloudSyncProgress) => void;
}): Promise<CloudRestoreResult> {
  const report = (p: CloudSyncProgress) => opts?.onProgress?.(p);
  const token = await getCloudAuthToken();
  if (!token) {
    const message = CLOUD_BACKUP_NOT_CONFIGURED_MSG;
    return { ok: false, reason: 'no_config', message, diagnosticText: message };
  }

  const db = await getDatabase();
  if (!db) {
    const message = '当前运行环境无本地 SQLite（例如 Web），无法执行全量同步。';
    return { ok: false, reason: 'unsupported_platform', message, diagnosticText: message };
  }

  setSilentCloudRestoreInFlight(true);
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    report({ phase: 'preparing' });
    let cloudTables: string[];
    try {
      throwIfAborted(opts?.signal);
      cloudTables = await listCloudUserTables(opts?.signal);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        reason: 'fetch_failed',
        message: `拉取云端表列表失败：${msg}`,
        diagnosticText: [msg, '', serializeErrorForDiagnostic(e)].join('\n'),
      };
    }

    const localTables = await listLocalUserTables();
    const localSet = new Set(localTables);
    const tablesNotInBackup = localTables.filter(t => !cloudTables.includes(t));
    const warnings: string[] = [];
    if (tablesNotInBackup.length > 0) {
      const preview = tablesNotInBackup.slice(0, 12).join('、');
      const more = tablesNotInBackup.length > 12 ? ` 等共 ${tablesNotInBackup.length} 张` : '';
      warnings.push(`以下本机表未出现在云端，未覆盖：${preview}${more}`);
    }

    const snapshots: { table: string; rows: unknown[] }[] = [];

    try {
      for (let i = 0; i < cloudTables.length; i++) {
        throwIfAborted(opts?.signal);
        const table = cloudTables[i]!;
        report({
          phase: 'downloading',
          tableIndex: i + 1,
          tableCount: cloudTables.length,
          tableLabel: table,
        });
        await yieldToUi();
        const r = await executeCloudSql(`SELECT * FROM ${quoteIdent(table)}`, undefined, {
          signal: opts?.signal,
        });
        if (!r.ok) throw new Error(`拉取云端表 ${table} 失败：${r.message}`);
        snapshots.push({ table, rows: r.data });
      }
    } catch (e) {
      if (isAbortError(e) || opts?.signal?.aborted) {
        return {
          ok: false,
          reason: 'aborted',
          message: '从云同步已中止',
          diagnosticText: serializeErrorForDiagnostic(e),
        };
      }
      const msg = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        reason: 'fetch_failed',
        message: msg,
        diagnosticText: [msg, '', serializeErrorForDiagnostic(e)].join('\n'),
      };
    }

    let sqliteRows = 0;
    let sqliteTables = 0;

    const graph = await buildLocalForeignKeyGraph();
    const snapshotTables = snapshots.map(s => s.table);
    const schemaTables = expandTablesForCloudApply(snapshotTables, graph);
    const applyOrder = sortTablesForCloudInsert(schemaTables, graph);
    const snapshotByTable = new Map(snapshots.map(s => [s.table, s]));

    const applyTotal = applyOrder.filter(t => snapshotByTable.has(t)).length;
    let applyIndex = 0;

    report({ phase: 'applying', tableCount: applyTotal, tableIndex: 0, tableLabel: '准备事务' });
    await yieldToUi();
    try {
      throwIfAborted(opts?.signal);
      await db.execAsync('PRAGMA foreign_keys = OFF');
      await db.execAsync('BEGIN IMMEDIATE');
      try {
        for (const table of applyOrder) {
          throwIfAborted(opts?.signal);
          if (!localSet.has(table)) {
            const createSql =
              (await getLocalCreateTableSql(table)) ?? (await getCloudCreateTableSql(table, opts?.signal));
            if (!createSql) {
              if (snapshotByTable.has(table)) {
                warnings.push(`云端表 ${table} 在本机无法建表，已跳过`);
              }
              continue;
            }
            await db.execAsync(createSql);
            localSet.add(table);
          }
        }

        const tablesToClear = new Set(snapshotTables);
        const clearOrder = sortTablesForCloudDelete(
          sortTablesForCloudInsert([...tablesToClear], graph),
        );
        for (const table of clearOrder) {
          throwIfAborted(opts?.signal);
          if (!tablesToClear.has(table)) continue;
          await db.runAsync(`DELETE FROM ${quoteIdent(table)}`);
        }

        for (const table of applyOrder) {
          throwIfAborted(opts?.signal);
          const snap = snapshotByTable.get(table);
          if (!snap) continue;
          applyIndex += 1;
          report({
            phase: 'applying',
            tableIndex: applyIndex,
            tableCount: applyTotal,
            tableLabel: table,
          });
          await yieldToUi();
          sqliteRows += await applyCloudRowsToLocalTableWithoutDelete(snap.table, snap.rows, opts?.signal);
          sqliteTables += 1;
        }
        const fkViolations = await db.getAllAsync<{ table: string; rowid: number }>(
          'PRAGMA foreign_key_check',
        );
        if (fkViolations.length > 0) {
          throw new Error(`外键检查失败（${fkViolations.length} 条）`);
        }
        await db.execAsync('COMMIT');
      } catch (inner) {
        try {
          await db.execAsync('ROLLBACK');
        } catch {
          /* ignore */
        }
        throw inner;
      }
    } catch (e) {
      if (isAbortError(e) || opts?.signal?.aborted) {
        return {
          ok: false,
          reason: 'aborted',
          message: '写入本地数据库时已中止',
          diagnosticText: serializeErrorForDiagnostic(e),
        };
      }
      const msg = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        reason: 'apply_failed',
        message: `写入 SQLite 失败：${msg}`,
        diagnosticText: [msg, '', serializeErrorForDiagnostic(e)].join('\n'),
      };
    } finally {
      try {
        await db.execAsync('PRAGMA foreign_keys = ON');
      } catch {
        /* ignore */
      }
    }

    try {
      await initDatabase();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return {
        ok: false,
        reason: 'apply_failed',
        message: `同步后数据库迁移失败：${msg}`,
        diagnosticText: [msg, '', serializeErrorForDiagnostic(e)].join('\n'),
      };
    }

    const cloudLastUpdated = new Date().toISOString();
    await setLastFullCloudBackupAtIso(cloudLastUpdated);
    await setLastCloudAlignAtIso(cloudLastUpdated);
    clearAllCloudSqliteDirtyTables();

    const { resetPageApiSession } = await import('@/lib/page-api-session');
    resetPageApiSession();

    return {
      ok: true,
      cloudLastUpdated,
      sqliteTables,
      sqliteRows,
      warnings,
      tablesNotInBackup,
    };
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
    setSilentCloudRestoreInFlight(false);
  }
}

/**
 * @deprecated P0-03：Worker 脏表增量已退役。
 * 在线权威为 MySQL `/api` Outbox；D1 仅保留周期全量对齐与手动全量备份。
 */
export async function pushCloudDirtyTablesIfNeeded(): Promise<void> {
  /* no-op */
}

/**
 * 每 4 小时对齐：将全部本地表推送到云端 D1（备份用途，非在线权威）。
 * 日常写入请走 MySQL `/api` Outbox（markApiTableDirty）。
 */
export async function alignAllLocalTablesToCloud(opts?: { signal?: AbortSignal }): Promise<void> {
  const token = await getCloudAuthToken();
  if (!token) return;

  const db = await getDatabase();
  if (!db) return;

  if (isSilentCloudRestoreInFlight()) return;

  try {
    const tables = await listLocalUserTables();
    await pushLocalTablesToCloudBatch(tables, { signal: opts?.signal });
    const iso = new Date().toISOString();
    await setLastCloudAlignAtIso(iso);
    clearAllCloudSqliteDirtyTables();
  } catch (e) {
    if (__DEV__) console.warn('[cloud align]', e);
  }
}
