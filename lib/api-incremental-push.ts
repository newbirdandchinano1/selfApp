/**
 * REST 增量推送管线（3.A.3 写刀）。
 * 脏表状态机见 api-dirty-tables；单行 upsert 见 api-row-upsert-*。
 */
import { setLastApiIncrementalSyncAtIso } from '@/lib/api-backup-meta';
import { isApiGenericWriteForbidden } from '@/lib/api-allowed-tables';
import { ApiRequestError, ensureApiLoggedIn } from '@/lib/api-client';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import {
  isNonRetryableDomainPushReject,
  isSyncOccConflictApiError,
} from '@/lib/sync-write-meta';
import {
  ApiRowUploadSkippedError,
  applyPushOccConflict,
  rowPrimaryKeyValue,
  upsertProjectCategoriesReferencedByProjects,
  upsertFinanceAccountsReferencedByTransactions,
  upsertHabitsReferencedByCheckIns,
  upsertProjectsReferencedByTasks,
  upsertParentTasksReferencedByTasks,
  upsertRowToApi,
  upsertTaskCategoriesReferencedByTasks,
} from '@/lib/api-row-upsert';
import {
  applyMysqlIdRemapToUploadBundle,
  buildMysqlIdRemapForUpload,
} from '@/lib/api-mysql-id';
import {
  beginCloudSqliteDirtyIgnoreBatch,
  endCloudSqliteDirtyIgnoreBatch,
} from '@/lib/cloud-sql-dirty-track';
import {
  ensureProjectCategoryRefsForApiUpload,
  ensureFinanceAccountRefsForApiUpload,
  ensureTaskCategoryMirrorForApiUpload,
  prepareLocalRowsForUpload,
  readLocalForeignKeyRefs,
  resolveApiPushInsertOrder,
  sortProjectCategoriesForApiUpload,
  listLocalUserTablesForApiUpload,
  type LocalTableUploadBundle,
} from '@/lib/cloud-sql-sync';
import { isSilentCloudRestoreInFlight } from '@/lib/cloud-sync-flags';
import { extraDataNeedsSlimForMysql, slimExtraDataFieldForMysql } from '@/lib/api-mysql-payload';
import { getDatabase } from '@/lib/database';
import { dedupeRowsByPrimaryKey, readTablePrimaryKeyColumns } from '@/lib/sqlite-primary-key-dedupe';
import {
  REST_SKIP_TABLES,
  isPendingFlushTrackedTable,
  isSafeTableName,
  quoteIdent,
  markApiTableDirty,
  peekApiDirtyTables,
  clearApiDirtyTables,
} from '@/lib/api-dirty-tables';

let apiPushInFlight = false;


/** 仅清除已无待同步行的脏表标记 */
async function clearApiDirtyTablesWithoutPending(tables: Iterable<string>): Promise<void> {
  const toClear: string[] = [];
  for (const table of tables) {
    if (REST_SKIP_TABLES.has(table)) {
      toClear.push(table);
      continue;
    }
    const pending = await readUnsyncedRowsForTable(table);
    if (pending.length === 0) toClear.push(table);
  }
  if (toClear.length > 0) clearApiDirtyTables(toClear);
}

async function tableHasSyncStatusColumn(table: string): Promise<boolean> {
  const db = await getDatabase();
  if (!db) return false;
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${quoteIdent(table)})`);
  return cols.some(c => c.name === 'sync_status');
}

async function readUnsyncedRowsForTable(table: string): Promise<Record<string, unknown>[]> {
  const db = await getDatabase();
  if (!db) return [];
  const safe = quoteIdent(table);
  if (await tableHasSyncStatusColumn(table)) {
    const rows = await db.getAllAsync(`SELECT * FROM ${safe} WHERE sync_status != 'synced'`);
    return (rows as Record<string, unknown>[]) ?? [];
  }
  const rows = await db.getAllAsync(`SELECT * FROM ${safe}`);
  return (rows as Record<string, unknown>[]) ?? [];
}

async function fetchRowByPk(
  table: string,
  pkCol: string,
  pk: string,
): Promise<Record<string, unknown> | null> {
  const db = await getDatabase();
  if (!db) return null;
  const row = await db.getFirstAsync<Record<string, unknown>>(
    `SELECT * FROM ${quoteIdent(table)} WHERE ${quoteIdent(pkCol)} = ?`,
    [pk],
  );
  return row ?? null;
}

async function markLocalRowsSynced(
  table: string,
  pkCols: string[],
  rows: Record<string, unknown>[],
): Promise<void> {
  if (rows.length === 0) return;
  if (!(await tableHasSyncStatusColumn(table))) return;

  const db = await getDatabase();
  if (!db) return;

  const pkCol = pkCols[0] ?? 'id';
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    for (const row of rows) {
      const pk = rowPrimaryKeyValue(row, pkCols);
      if (!pk) continue;
      if (row.sync_status === 'pending_delete') {
        await db.runAsync(`DELETE FROM ${quoteIdent(table)} WHERE ${quoteIdent(pkCol)} = ?`, [pk]);
        continue;
      }
      // habit_check_ins：若本地 count 已比上传快照更新，保留 pending，避免旧快照把更高次数标成 synced 后被下行覆盖
      if (table === 'habit_check_ins' && row.count != null) {
        const uploadedCount = Math.max(0, Math.floor(Number(row.count) || 0));
        const revRaw = row.server_rev ?? row.serverRev;
        const rev =
          revRaw == null || revRaw === ''
            ? null
            : Number.isFinite(Number(revRaw))
              ? Math.max(0, Math.trunc(Number(revRaw)))
              : null;
        if (rev != null) {
          try {
            await db.runAsync(
              `UPDATE habit_check_ins
                SET sync_status = 'synced',
                    server_rev = ?,
                    mutation_id = NULL,
                    last_pushed_mutation_id = NULL
                WHERE id = ?
                  AND sync_status IN ('pending_create', 'pending_update')
                  AND count = ?`,
              [rev, pk, uploadedCount],
            );
            continue;
          } catch {
            /* 缺 OCC 列时回落 */
          }
        }
        await db.runAsync(
          `UPDATE habit_check_ins
            SET sync_status = 'synced'
            WHERE id = ?
              AND sync_status IN ('pending_create', 'pending_update')
              AND count = ?`,
          [pk, uploadedCount],
        );
        continue;
      }
      const revRaw = row.server_rev ?? row.serverRev;
      const rev =
        revRaw == null || revRaw === ''
          ? null
          : Number.isFinite(Number(revRaw))
            ? Math.max(0, Math.trunc(Number(revRaw)))
            : null;
      if (rev != null) {
        try {
          await db.runAsync(
            `UPDATE ${quoteIdent(table)}
             SET sync_status = 'synced',
                 server_rev = ?,
                 mutation_id = NULL,
                 last_pushed_mutation_id = NULL
             WHERE ${quoteIdent(pkCol)} = ?`,
            [rev, pk],
          );
          continue;
        } catch {
          /* 缺 OCC 列时回落 */
        }
      }
      await db.runAsync(
        `UPDATE ${quoteIdent(table)} SET sync_status = 'synced' WHERE ${quoteIdent(pkCol)} = ?`,
        [pk],
      );
    }
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
}

async function collectPendingDataForApiPush(seedTables: string[]): Promise<LocalTableUploadBundle> {
  const filtered = seedTables.filter(t => !REST_SKIP_TABLES.has(t));
  if (filtered.length === 0) {
    return { insertOrder: [], rowsByTable: new Map() };
  }

  const rowsByTable = new Map<string, Record<string, unknown>[]>();
  const db = await getDatabase();

  for (const table of filtered) {
    const pending = await readUnsyncedRowsForTable(table);
    if (pending.length > 0) rowsByTable.set(table, pending);
  }

  if (db) {
    for (const table of filtered) {
      const pending = rowsByTable.get(table) ?? [];
      if (pending.length === 0) continue;
      const fks = await readLocalForeignKeyRefs(table);
      for (const row of pending) {
        for (const fk of fks) {
          const val = row[fk.fromColumn];
          if (val == null || val === '') continue;
          const parentTable = fk.parentTable;
          if (REST_SKIP_TABLES.has(parentTable)) continue;
          const parentRows = rowsByTable.get(parentTable) ?? [];
          if (parentRows.some(r => String(r[fk.toColumn] ?? r.id) === String(val))) continue;
          const pkCols = await readTablePrimaryKeyColumns(db, parentTable);
          const pkCol = pkCols[0] ?? fk.toColumn ?? 'id';
          const parentRow = await fetchRowByPk(parentTable, pkCol, String(val));
          if (parentRow) {
            parentRows.push(parentRow);
            rowsByTable.set(parentTable, parentRows);
          }
        }
      }
    }
  }

  await ensureProjectCategoryRefsForApiUpload(rowsByTable);
  await ensureTaskCategoryMirrorForApiUpload(rowsByTable);
  await ensureFinanceAccountRefsForApiUpload(rowsByTable);

  const seedWithRefs = [...filtered];
  if ((rowsByTable.get('finance_accounts')?.length ?? 0) > 0 && !seedWithRefs.includes('finance_accounts')) {
    seedWithRefs.push('finance_accounts');
  }
  if ((rowsByTable.get('habit_check_ins')?.length ?? 0) > 0 && !seedWithRefs.includes('habits')) {
    seedWithRefs.push('habits');
  }

  const effectiveOrder = (await resolveApiPushInsertOrder(seedWithRefs)).filter(
    t => (rowsByTable.get(t)?.length ?? 0) > 0,
  );
  return { insertOrder: effectiveOrder, rowsByTable };
}

/** 脏表标记后走 SyncManager 单一队列（不再自建 50ms timer） */
function scheduleUnifiedPush(): void {
  void import('@/lib/sync-manager').then(m => m.requestPush());
}

function scheduleUnifiedPushAfterFailure(): void {
  void import('@/lib/sync-manager').then(m => m.requestRetryAfterFailure());
}

/** 由 SyncManager 调用的脏表 flush 实现；业务代码请走 requestPush */
export async function flushApiDirtyTablesNow(opts?: {
  rethrow?: boolean;
  /** 仅推送这些表（及其 FK 父表扩展）；未指定则推送全部脏表 */
  onlyTables?: string[];
}): Promise<void> {
  const maxWaitMs = 30000;
  const start = Date.now();
  while (apiPushInFlight) {
    if (Date.now() - start > maxWaitMs) break;
    await new Promise<void>(resolve => setTimeout(resolve, 50));
  }
  await pushApiDirtyTablesIfNeeded(opts);
}

/** 启动时扫描仍有待同步行的表并标记脏表 */
export async function markAllPendingTablesDirty(): Promise<void> {
  await markPendingTablesDirty(await listPendingApiSyncTableNames());
}

/** 仅将指定表中仍有 pending 行的表标记为脏（避免全库扫描引发无关表反复推送） */
export async function markPendingTablesDirty(tables: Iterable<string>): Promise<void> {
  const db = await getDatabase();
  if (!db) return;

  for (const table of tables) {
    const t = table.trim();
    if (!t || REST_SKIP_TABLES.has(t)) continue;
    if (!(await tableHasSyncStatusColumn(t))) continue;
    const pending = await db.getFirstAsync<{ n: number }>(
      `SELECT 1 AS n FROM ${quoteIdent(t)} WHERE sync_status != 'synced' LIMIT 1`,
    );
    if (pending) markApiTableDirty(t);
  }
}

/** 开发日志 / 启动闸门：各表 pending 行数（仅 >0） */
export async function countPendingApiSyncRowsByTable(): Promise<Record<string, number>> {
  const db = await getDatabase();
  if (!db) return {};
  const tables = (await listLocalUserTablesForApiUpload()).filter(t => isPendingFlushTrackedTable(t));
  const out: Record<string, number> = {};
  for (const table of tables) {
    if (!(await tableHasSyncStatusColumn(table))) continue;
    const row = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM ${quoteIdent(table)} WHERE sync_status != 'synced'`,
    );
    const n = Number(row?.n ?? 0);
    if (n > 0) out[table] = n;
  }
  return out;
}

function isPayloadTooLargeUploadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (/entity too large|data too long|ER_DATA_TOO_LONG|payload too large/i.test(msg)) return true;
  return err instanceof ApiRequestError && err.httpStatus === 413;
}

/**
 * 域校验拒绝后：优先用通用 GET 拉服务端行覆盖本地；失败或不存在则删除本地 pending，
 * 避免同一非法写无限重试。读路径仍允许 /api/app/data（仅写禁）。
 */
async function rebaseOrDiscardAfterDomainReject(
  table: string,
  pkCols: string[],
  row: Record<string, unknown>,
): Promise<'rebased' | 'discarded'> {
  const pk = rowPrimaryKeyValue(row, pkCols);
  const pkCol = pkCols[0] ?? 'id';
  if (!pk) return 'discarded';

  beginCloudSqliteDirtyIgnoreBatch();
  try {
    try {
      const { apiRequest } = await import('@/lib/api/http');
      const serverRow = await apiRequest<Record<string, unknown>>(
        `/api/app/data/${encodeURIComponent(table)}/${encodeURIComponent(pk)}`,
        { method: 'GET', skipGlobalLoading: true, perAttemptTimeoutMs: 8_000 },
      );
      if (serverRow && typeof serverRow === 'object') {
        const { applyOneEvent } = await import('@/lib/sync-apply');
        const rev =
          Number(
            (serverRow as { server_rev?: unknown; serverRev?: unknown }).server_rev ??
              (serverRow as { serverRev?: unknown }).serverRev ??
              0,
          ) || 0;
        await applyOneEvent(
          table,
          pk,
          {
            id: 0,
            table,
            pk,
            op: 'upsert',
            serverRev: rev,
            mutationId: null,
            row: serverRow,
          },
          'APPLY_SERVER',
        );
        return 'rebased';
      }
    } catch (fetchErr) {
      if (__DEV__) {
        const notFound =
          fetchErr instanceof ApiRequestError &&
          (fetchErr.httpStatus === 404 || /记录不存在|不存在/.test(fetchErr.message));
        if (!notFound) {
          console.warn('[api incremental] 域拒绝后拉服务端失败，丢弃本地 pending', table, pk, fetchErr);
        }
      }
    }

    const db = await getDatabase();
    if (db) {
      await db.runAsync(`DELETE FROM ${quoteIdent(table)} WHERE ${quoteIdent(pkCol)} = ?`, [pk]);
    }
    invalidateInflightApiTableFetch(table);
    return 'discarded';
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
}

async function persistSlimmedExtraData(
  table: string,
  pkCol: string,
  pk: string,
  extraData: string | null,
): Promise<void> {
  const db = await getDatabase();
  if (!db) return;
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.runAsync(
      `UPDATE ${quoteIdent(table)} SET extra_data = ? WHERE ${quoteIdent(pkCol)} = ?`,
      [extraData, pk],
    );
  } catch (e) {
    if (__DEV__) console.warn('[api incremental] 回写瘦身 extra_data 失败', table, e);
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
}

/**
 * 把 pending 行里超大 extra_data（截图 base64 等）就地瘦身，避免 HTTP 413 / MySQL TEXT 写爆。
 * 返回改写行数。
 */
export async function slimPendingExtraDataInSqlite(): Promise<number> {
  const db = await getDatabase();
  if (!db) return 0;
  const tables = (await listLocalUserTablesForApiUpload()).filter(t => isPendingFlushTrackedTable(t));
  let changed = 0;
  for (const table of tables) {
    if (!(await tableHasSyncStatusColumn(table))) continue;
    const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${quoteIdent(table)})`);
    if (!cols.some(c => c.name === 'extra_data')) continue;
    const pkCols = await readTablePrimaryKeyColumns(db, table);
    const pkCol = pkCols[0] ?? 'id';
    const rows = await db.getAllAsync<Record<string, unknown>>(
      `SELECT ${quoteIdent(pkCol)} AS pk, extra_data FROM ${quoteIdent(table)} WHERE sync_status != 'synced'`,
    );
    for (const row of rows ?? []) {
      const pk = row.pk == null || row.pk === '' ? '' : String(row.pk);
      if (!pk) continue;
      if (!extraDataNeedsSlimForMysql(row.extra_data)) continue;
      const slimmed = slimExtraDataFieldForMysql(row.extra_data);
      const before =
        typeof row.extra_data === 'string' ? row.extra_data : JSON.stringify(row.extra_data ?? '');
      const after = slimmed ?? '';
      if (after === before) continue;
      await persistSlimmedExtraData(table, pkCol, pk, slimmed);
      changed += 1;
    }
  }
  return changed;
}

async function listPendingApiSyncTableNames(): Promise<string[]> {
  const db = await getDatabase();
  if (!db) return [];
  const tables = (await listLocalUserTablesForApiUpload()).filter(t => isPendingFlushTrackedTable(t));
  const out: string[] = [];
  for (const table of tables) {
    if (!(await tableHasSyncStatusColumn(table))) continue;
    const pending = await db.getFirstAsync<{ n: number }>(
      `SELECT 1 AS n FROM ${quoteIdent(table)} WHERE sync_status != 'synced' LIMIT 1`,
    );
    if (pending) out.push(table);
  }
  return out;
}

/**
 * rethrow 时检查仍未推掉的 pending。
 * onlyTables 作用域写（保存项目/记账等）只盯本域，避免无关表遗留 pending 误报成这次保存失败。
 */
async function listPendingForRethrowCheck(onlyTables: string[]): Promise<string[]> {
  const all = await listPendingApiSyncTableNames();
  if (onlyTables.length === 0) return all;
  const scope = new Set(onlyTables);
  return all.filter(t => scope.has(t));
}

async function waitForApiPushIdle(opts?: { rethrow?: boolean }): Promise<boolean> {
  const maxWaitMs = 30000;
  const start = Date.now();
  while (apiPushInFlight) {
    if (Date.now() - start > maxWaitMs) {
      if (opts?.rethrow) throw new Error('同步繁忙，请稍后重试');
      scheduleUnifiedPushAfterFailure();
      return false;
    }
    await new Promise<void>(resolve => setTimeout(resolve, 50));
  }
  return true;
}

/** 脏表增量：将本地待同步行推送到 REST 后端。仅 flushApiDirtyTablesNow 可调用。 */
async function pushApiDirtyTablesIfNeeded(opts?: {
  rethrow?: boolean;
  onlyTables?: string[];
}): Promise<void> {
  const only = (opts?.onlyTables ?? [])
    .map(t => t.trim())
    .filter(t => t && isSafeTableName(t) && !REST_SKIP_TABLES.has(t));
  const mustRun = only.length > 0 || opts?.rethrow === true;

  // 关键路径若碰上正在推送，不可直接 return（否则 awaitSync 会误判成功且未推打卡）
  if (apiPushInFlight) {
    if (!mustRun) {
      // 后台 debounce 推送撞上 inflight 时必须再排一次，否则新增行会卡在 pending_create
      scheduleUnifiedPush();
      return;
    }
    if (!(await waitForApiPushIdle(opts))) return;
    // 与登录后等待一致：空档后重入，避免沿用 inflight 期间的脏表/pending 快照
    return pushApiDirtyTablesIfNeeded(opts);
  }

  if (isSilentCloudRestoreInFlight()) {
    if (opts?.rethrow) {
      throw new Error('正在恢复本地数据，请稍后重试同步');
    }
    scheduleUnifiedPush();
    return;
  }

  const dirtyList =
    only.length > 0 ? only : peekApiDirtyTables().filter(t => !REST_SKIP_TABLES.has(t));
  if (dirtyList.length === 0) {
    if (opts?.rethrow) {
      const pending = await listPendingForRethrowCheck(only);
      if (pending.length > 0) {
        throw new Error('有未同步到服务器的本地修改，请保持网络后重试');
      }
    }
    return;
  }

  const db = await getDatabase();
  if (!db) {
    if (opts?.rethrow) throw new Error('本地数据库未就绪，请稍后重试');
    return;
  }

  try {
    await ensureApiLoggedIn();
  } catch (e) {
    if (__DEV__) console.warn('[api incremental] 登录失败', e);
    if (opts?.rethrow) throw e;
    scheduleUnifiedPushAfterFailure();
    return;
  }

  if (apiPushInFlight) {
    if (mustRun) {
      if (!(await waitForApiPushIdle(opts))) return;
      return pushApiDirtyTablesIfNeeded(opts);
    }
    scheduleUnifiedPush();
    return;
  }

  apiPushInFlight = true;
  try {
    // Fast Refresh 不会重跑 initDatabase；推送前必须换掉会 UNIQUE 崩的旧镜像触发器
    const { ensureProjectToTaskCategoryMirrorTriggers } = await import(
      '@/lib/repositories/tasks/task-category-mirror'
    );
    await ensureProjectToTaskCategoryMirrorTriggers(db);

    const { insertOrder, rowsByTable } = await collectPendingDataForApiPush(dirtyList);
    // onlyTables 时禁止把未请求的脏表（如 points_wallet）捎带进同一次推送
    const allowed =
      only.length > 0
        ? new Set(
            insertOrder.filter(
              t =>
                only.includes(t) ||
                t === 'habits' ||
                t === 'habit_check_ins' ||
                // FK 父表：由 ensure*Refs 扩进 bundle，不得被 onlyTables 滤掉
                t === 'finance_accounts' ||
                t === 'finance_flow_categories' ||
                t === 'project_categories' ||
                t === 'task_categories',
            ),
          )
        : null;
    const effectiveOrder =
      allowed != null ? insertOrder.filter(t => allowed.has(t)) : insertOrder;

    if (effectiveOrder.length === 0) {
      await clearApiDirtyTablesWithoutPending(dirtyList);
      if (opts?.rethrow) {
        // 本域（onlyTables）已无待推：成功返回。全库冲刷才检查全局 pending。
        const pending = await listPendingForRethrowCheck(only);
        if (pending.length > 0) {
          throw new Error(`有未同步到服务器的本地修改（${pending.join('、')}），请保持网络后重试`);
        }
      }
      // awaitSync 会 clearPushDebounce；其它脏表需补排后台推，否则会一直卡着
      if (only.length > 0 && peekApiDirtyTables().some(t => !only.includes(t))) {
        scheduleUnifiedPush();
      }
      return;
    }

    const pkColsByTable = new Map<string, string[]>();
    for (const table of effectiveOrder) {
      pkColsByTable.set(table, await readTablePrimaryKeyColumns(db, table));
    }

    const idRemap = buildMysqlIdRemapForUpload(rowsByTable, pkColsByTable);
    applyMysqlIdRemapToUploadBundle(rowsByTable, idRemap);
    if (idRemap.size > 0) {
      const { applyEntityIdRemapToLocalDatabase } = await import('@/lib/entity-id-migrate');
      await applyEntityIdRemapToLocalDatabase(idRemap);
    }

    const uploadedPkByTable = new Map<string, Set<string>>();
    const fkRefsByTable = new Map<string, Awaited<ReturnType<typeof readLocalForeignKeyRefs>>>();
    for (const table of effectiveOrder) {
      fkRefsByTable.set(table, await readLocalForeignKeyRefs(table));
      uploadedPkByTable.set(table, new Set<string>());
    }

    const leftoverReasons: string[] = [];
    let uploadedCount = 0;

    for (const table of effectiveOrder) {
      const rawRows = rowsByTable.get(table) ?? [];
      if (rawRows.length === 0) continue;

      const pkCols = pkColsByTable.get(table) ?? ['id'];

      if (table === 'projects') {
        await ensureProjectCategoryRefsForApiUpload(rowsByTable);
        await upsertProjectCategoriesReferencedByProjects(
          rawRows,
          rowsByTable,
          pkColsByTable,
          uploadedPkByTable,
          fkRefsByTable,
        );
      }

      if (table === 'tasks') {
        await ensureTaskCategoryMirrorForApiUpload(rowsByTable);
        await upsertTaskCategoriesReferencedByTasks(
          rawRows,
          rowsByTable,
          pkColsByTable,
          uploadedPkByTable,
          fkRefsByTable,
        );
        await upsertProjectsReferencedByTasks(
          rawRows,
          rowsByTable,
          pkColsByTable,
          uploadedPkByTable,
          fkRefsByTable,
        );
        await upsertParentTasksReferencedByTasks(
          rawRows,
          rowsByTable,
          pkColsByTable,
          uploadedPkByTable,
          fkRefsByTable,
        );
      }

      const prepared = await prepareLocalRowsForUpload(table, rawRows, rowsByTable);
      let rows = dedupeRowsByPrimaryKey(prepared, pkCols);
      if (table === 'project_categories') {
        rows = sortProjectCategoriesForApiUpload(rows);
      }

      const uploadedRows: Record<string, unknown>[] = [];
      const uploadedPks = uploadedPkByTable.get(table)!;

      if (table === 'finance_transactions' || table === 'finance_scheduled_expenses') {
        // 幽灵 synced：本地账户已标 synced 但服务端缺失时，须强制预传，否则定时支出/流水报「请先同步 finance_accounts」
        await upsertFinanceAccountsReferencedByTransactions(
          rows,
          rowsByTable,
          pkColsByTable,
          uploadedPkByTable,
          fkRefsByTable,
        );
      }

      if (table === 'habit_check_ins') {
        await upsertHabitsReferencedByCheckIns(
          rows,
          rowsByTable,
          pkColsByTable,
          uploadedPkByTable,
          fkRefsByTable,
        );
      }

      for (const row of rows) {
        let uploadRow = row;
        try {
          // habit_check_ins：上传前重读本地，避免 flush 开始时快照仍是 count=1，而连点后已到更高次数
          if (table === 'habit_check_ins') {
            const pkNow = rowPrimaryKeyValue(row, pkCols);
            if (pkNow) {
              const fresh = await fetchRowByPk(table, pkCols[0] ?? 'id', pkNow);
              if (!fresh || fresh.sync_status === 'synced') {
                continue;
              }
              if (fresh.sync_status === 'pending_delete') {
                uploadRow = fresh;
              } else {
                const snapCount = Math.max(0, Math.floor(Number(row.count) || 0));
                const freshCount = Math.max(0, Math.floor(Number(fresh.count) || 0));
                uploadRow = freshCount >= snapCount ? fresh : { ...fresh, count: snapCount };
              }
            }
          }
          if (extraDataNeedsSlimForMysql(uploadRow.extra_data)) {
            const slimmed = slimExtraDataFieldForMysql(uploadRow.extra_data);
            const pkNow = rowPrimaryKeyValue(uploadRow, pkCols);
            if (pkNow) {
              await persistSlimmedExtraData(table, pkCols[0] ?? 'id', pkNow, slimmed);
            }
            uploadRow = { ...uploadRow, extra_data: slimmed };
          }
          const action = await upsertRowToApi(table, uploadRow, pkCols, {
            uploadedPkByTable,
            fkRefs: fkRefsByTable.get(table) ?? [],
            rowsByTable,
            pkColsByTable,
            fkRefsByTable,
          });
          // OCC 已按服务端 rebase，勿再用上传快照 markLocalRowsSynced
          if (action === 'occ') {
            if (__DEV__) console.log(`[api incremental] ${table} occ`, rowPrimaryKeyValue(uploadRow, pkCols));
            continue;
          }
          uploadedRows.push(uploadRow);
          uploadedCount += 1;
          const pk = rowPrimaryKeyValue(uploadRow, pkCols);
          if (pk) uploadedPks.add(pk);
          if (__DEV__) console.log(`[api incremental] ${table} ${action}`, pk);
        } catch (e) {
          if (isPayloadTooLargeUploadError(e)) {
            const pkNow = rowPrimaryKeyValue(uploadRow, pkCols);
            const slimmed = slimExtraDataFieldForMysql(uploadRow.extra_data);
            if (pkNow) {
              await persistSlimmedExtraData(table, pkCols[0] ?? 'id', pkNow, slimmed);
            }
            uploadRow = { ...uploadRow, extra_data: slimmed };
            try {
              const action = await upsertRowToApi(table, uploadRow, pkCols, {
                uploadedPkByTable,
                fkRefs: fkRefsByTable.get(table) ?? [],
                rowsByTable,
                pkColsByTable,
                fkRefsByTable,
              });
              uploadedRows.push(uploadRow);
              uploadedCount += 1;
              if (pkNow) uploadedPks.add(pkNow);
              if (__DEV__) console.log(`[api incremental] ${table} ${action} (slim-retry)`, pkNow);
              continue;
            } catch (retryErr) {
              if (isNonRetryableDomainPushReject(retryErr)) {
                const pkNow2 = rowPrimaryKeyValue(uploadRow, pkCols);
                const outcome = await rebaseOrDiscardAfterDomainReject(table, pkCols, uploadRow);
                leftoverReasons.push(
                  `${table}${pkNow2 ? `:${pkNow2}` : ''}: ${retryErr instanceof Error ? retryErr.message : String(retryErr)}`,
                );
                if (__DEV__) {
                  console.warn(
                    '[api incremental] 域校验拒绝已隔离',
                    table,
                    pkNow2,
                    outcome,
                    retryErr instanceof Error ? retryErr.message : retryErr,
                  );
                }
                continue;
              }
              leftoverReasons.push(
                `${table}: ${retryErr instanceof Error ? retryErr.message : String(retryErr)}`,
              );
              throw retryErr;
            }
          }
          if (e instanceof ApiRowUploadSkippedError) {
            if (__DEV__) console.warn('[api incremental] 跳过', table, e.message);
            // 高危表禁写 / 专用接口未覆盖：本地标 synced，避免脏表无限重试拖垮同步
            if (isApiGenericWriteForbidden(table) || /禁止通用|App domain fallback|专用接口未覆盖/i.test(e.message)) {
              uploadedRows.push(uploadRow);
              continue;
            }
            leftoverReasons.push(`${table}: ${e.message}`);
            continue;
          }
          // 后端 403 禁写：隔离该行并标 synced
          if (
            e instanceof ApiRequestError &&
            e.httpStatus === 403 &&
            (/禁止通过|专用业务|writeForbidden/i.test(e.message) || isApiGenericWriteForbidden(table))
          ) {
            if (__DEV__) console.warn('[api incremental] 通用写已禁用，跳过', table, e.message);
            uploadedRows.push(uploadRow);
            continue;
          }
          // 域校验 400（余额符号等）：单行隔离 + 以服务端为准 rebase/丢弃，禁止无限退避重试
          if (isNonRetryableDomainPushReject(e)) {
            const pkNow = rowPrimaryKeyValue(uploadRow, pkCols);
            const outcome = await rebaseOrDiscardAfterDomainReject(table, pkCols, uploadRow);
            leftoverReasons.push(
              `${table}${pkNow ? `:${pkNow}` : ''}: ${e instanceof Error ? e.message : String(e)}`,
            );
            if (__DEV__) {
              console.warn(
                '[api incremental] 域校验拒绝已隔离',
                table,
                pkNow,
                outcome,
                e instanceof Error ? e.message : e,
              );
            }
            continue;
          }
          // OCC：单行 rebase 后继续同批其它 pending（1-A 任务冲刷不得被习惯 409 拖死）
          if (isSyncOccConflictApiError(e)) {
            const pkNow = rowPrimaryKeyValue(uploadRow, pkCols);
            if (pkNow) {
              try {
                await applyPushOccConflict(table, pkNow, e);
              } catch (rebaseErr) {
                if (__DEV__) {
                  console.warn('[api incremental] OCC rebase 失败', table, pkNow, rebaseErr);
                }
              }
            }
            leftoverReasons.push(`${table}: ${e instanceof Error ? e.message : '版本冲突'}`);
            if (__DEV__) console.warn('[api incremental] OCC 已隔离', table, e.message);
            continue;
          }
          // 积分钱包 OCC 不得中断同批其它表（打卡/流水）
          if (
            table === 'points_wallet' &&
            e instanceof Error &&
            /已有更新版本|过期数据覆盖|points_wallet|禁止通用/i.test(e.message)
          ) {
            if (__DEV__) console.warn('[api incremental] points_wallet 冲突已隔离', e.message);
            uploadedRows.push(uploadRow);
            continue;
          }
          // 远端白名单有表但物理表未建：隔离该表，避免整批失败并无限退避重试
          if (
            e instanceof ApiRequestError &&
            (e.httpStatus === 404 || e.httpStatus === 500) &&
            /表\s+\S+\s+不存在/.test(e.message)
          ) {
            leftoverReasons.push(`${table}: ${e.message}`);
            if (__DEV__) console.warn('[api incremental] 远端缺表已隔离', table, e.message);
            clearApiDirtyTables([table]);
            break;
          }
          leftoverReasons.push(`${table}: ${e instanceof Error ? e.message : String(e)}`);
          throw e;
        }
      }

      await markLocalRowsSynced(table, pkCols, uploadedRows);
    }

    await clearApiDirtyTablesWithoutPending(dirtyList);
    await setLastApiIncrementalSyncAtIso(new Date().toISOString());
    const { resetPushBackoff } = await import('@/lib/sync-manager');
    resetPushBackoff();
    if (opts?.rethrow && uploadedCount === 0 && leftoverReasons.length > 0) {
      throw new Error(leftoverReasons.slice(0, 4).join('\n'));
    }
    // 作用域推送成功后：把 awaitSync 清掉的其它脏表重新挂上后台队列
    if (only.length > 0 && peekApiDirtyTables().some(t => !only.includes(t))) {
      scheduleUnifiedPush();
    }
  } catch (e) {
    if (__DEV__) console.warn('[api incremental] 推送失败', e);
    if (opts?.rethrow) throw e;
    scheduleUnifiedPushAfterFailure();
  } finally {
    apiPushInFlight = false;
  }
}
