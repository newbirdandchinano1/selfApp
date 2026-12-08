/**
 * P4.1：启动冲刷已退役（不再阻断 / 全量推）。
 * 设置页「同步残留」按服务器优先清历史 pending：有服务端行则覆盖本地，404 则丢弃本地债。
 * 不再走脏表上传（日常写已 server-first；PRODUCT：不做本地 pending 持久化）。
 */

export const PENDING_FLUSH_BLOCK_MESSAGE =
  '有未能按服务器对齐的本地残留，请保持网络后重试';

export type PendingFlushInventory = {
  /** 各表 pending 行数（仅 >0） */
  tableCounts: Record<string, number>;
  /** 表 pending 行数合计 */
  total: number;
};

export type PendingFlushResult = {
  ok: boolean;
  /** 启动时本来就没有待上传数据；或启动冲刷已跳过 */
  skipped: boolean;
  inventoryBefore: PendingFlushInventory;
  inventoryAfter: PendingFlushInventory;
  error?: string;
};

export type RunStartupPendingFlushOpts = {
  /**
   * @deprecated P4.1 启动冲刷已 no-op，此选项无效。
   */
  blockOnFailure?: boolean;
};

type BlockListener = (blocked: boolean, message: string | null) => void;

let inflight: Promise<PendingFlushResult> | null = null;
let blockedFromFailedFlush = false;
let lastBlockMessage: string | null = null;
const blockListeners = new Set<BlockListener>();

const ADOPT_CONCURRENCY = 8;

/**
 * 把冲刷异常转成用户可见文案（保留真实原因，避免永远只提示「请保持网络」）。
 */
function formatFlushBlockMessage(err: unknown): string {
  let detail = '';
  if (err instanceof Error && err.message.trim()) {
    detail = err.message.trim();
  } else if (err != null) {
    detail = String(err).trim();
  }
  if (!detail) return PENDING_FLUSH_BLOCK_MESSAGE;
  if (detail.includes('未能按服务器对齐') || detail.includes('请保持网络')) return detail;
  return `${PENDING_FLUSH_BLOCK_MESSAGE}\n${detail}`;
}

function logPendingFlushInventory(tag: string, inventory: PendingFlushInventory): void {
  if (!__DEV__) return;
  console.log(`[pending-flush] ${tag}`, {
    tables: inventory.tableCounts,
    total: inventory.total,
  });
}

function setBlockedFromFailedFlush(blocked: boolean, message?: string | null): void {
  blockedFromFailedFlush = blocked;
  lastBlockMessage = blocked ? (message?.trim() || PENDING_FLUSH_BLOCK_MESSAGE) : null;
  for (const listener of blockListeners) {
    listener(blockedFromFailedFlush, lastBlockMessage);
  }
}

/**
 * 订阅冲刷失败阻断状态（P4.1 后启动不再阻断；保留 API 以免设置/旧接线报错）。
 */
export function subscribePendingFlushBlock(listener: BlockListener): () => void {
  blockListeners.add(listener);
  listener(blockedFromFailedFlush, lastBlockMessage);
  return () => {
    blockListeners.delete(listener);
  };
}

export function formatPendingFlushError(err: unknown): string {
  return formatFlushBlockMessage(err);
}

export function isPendingFlushBlocked(): boolean {
  return blockedFromFailedFlush;
}

/** 清除冲刷失败阻断（兼容旧调用；P4.1 后启动不再置 blocked）。 */
export function clearPendingFlushBlock(): void {
  setBlockedFromFailedFlush(false);
}

/** 扫描 SQLite pending 行。 */
export async function collectPendingFlushInventory(): Promise<PendingFlushInventory> {
  const { countPendingApiSyncRowsByTable } = await import('@/lib/api-incremental-sync');
  const tableCounts = await countPendingApiSyncRowsByTable();
  let tableTotal = 0;
  for (const n of Object.values(tableCounts)) tableTotal += n;
  return {
    tableCounts,
    total: tableTotal,
  };
}

/** 设置页 / toast 用：`tasks×2、memos×1`；空则为「无残留」。 */
export function formatPendingFlushInventoryLine(inventory: PendingFlushInventory): string {
  if (inventory.total <= 0) return '无残留';
  const leftover = Object.entries(inventory.tableCounts)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([table, n]) => `${table}×${n}`)
    .join('、');
  return leftover || `共 ${inventory.total} 条`;
}

async function mapPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return;
  let cursor = 0;
  const run = async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await worker(items[index]!);
    }
  };
  const n = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: n }, () => run()));
}

/**
 * 服务器优先清债：对每条 pending_* 拉服务端同行。
 * - 有行 → APPLY_SERVER 覆盖本地（含 pending_delete 意图）
 * - 404 → 删除本地残留（服务端无此行即权威）
 * 网络/其它错误向上抛，避免静默丢债。
 */
async function adoptServerAuthorityForPending(inventory: PendingFlushInventory): Promise<void> {
  const tables = Object.entries(inventory.tableCounts)
    .filter(([, n]) => n > 0)
    .map(([table]) => table);
  if (tables.length === 0) return;

  const { getDatabase } = await import('@/lib/database');
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库未就绪，请稍后重试');

  const { getApiTablePrimaryKey } = await import('@/lib/api-allowed-tables');
  const { quoteIdent, isSafeTableName, clearAllApiDirtyTables } = await import('@/lib/api-dirty-tables');
  const { apiRequest, ApiRequestError, ensureApiLoggedIn } = await import('@/lib/api/http');
  const { applyOneEvent } = await import('@/lib/sync-apply');
  const { invalidateInflightApiTableFetch } = await import('@/lib/api-read');
  const {
    beginCloudSqliteDirtyIgnoreBatch,
    endCloudSqliteDirtyIgnoreBatch,
  } = await import('@/lib/cloud-sql-dirty-track');

  await ensureApiLoggedIn();

  type PendingJob = { table: string; pkCol: string; pk: string };

  const jobs: PendingJob[] = [];
  for (const table of tables) {
    if (!isSafeTableName(table)) continue;
    const pkCol = getApiTablePrimaryKey(table);
    let pendingRows: Record<string, unknown>[] = [];
    try {
      pendingRows =
        (await db.getAllAsync<Record<string, unknown>>(
          `SELECT * FROM ${quoteIdent(table)}
           WHERE sync_status IN ('pending_create', 'pending_update', 'pending_delete')`,
        )) ?? [];
    } catch (e) {
      if (__DEV__) console.warn('[pending-flush] 读 pending 失败', table, e);
      continue;
    }
    for (const row of pendingRows) {
      const pkRaw = row[pkCol];
      const pk = pkRaw == null || pkRaw === '' ? '' : String(pkRaw).trim();
      if (!pk) continue;
      jobs.push({ table, pkCol, pk });
    }
  }

  if (__DEV__) {
    console.log('[pending-flush] 服务器优先 adopt', { jobs: jobs.length, tables });
  }

  await mapPool(jobs, ADOPT_CONCURRENCY, async ({ table, pkCol, pk }) => {
    try {
      const serverRow = await apiRequest<Record<string, unknown>>(
        `/api/app/data/${encodeURIComponent(table)}/${encodeURIComponent(pk)}`,
        { method: 'GET', skipGlobalLoading: true, perAttemptTimeoutMs: 8_000 },
      );
      if (!serverRow || typeof serverRow !== 'object') {
        throw new Error(`服务端未返回 ${table}/${pk}`);
      }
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
    } catch (e) {
      const notFound =
        e instanceof ApiRequestError &&
        (e.httpStatus === 404 || /记录不存在|不存在/.test(e.message));
      if (!notFound) throw e;

      beginCloudSqliteDirtyIgnoreBatch();
      try {
        await db.runAsync(`DELETE FROM ${quoteIdent(table)} WHERE ${quoteIdent(pkCol)} = ?`, [pk]);
        invalidateInflightApiTableFetch(table);
      } finally {
        endCloudSqliteDirtyIgnoreBatch();
      }
    }
  });

  // APPLY_SERVER 可能因缺父行跳过灌库，仍留 pending；全表成功拉取后强制丢掉残留债。
  // 权威行会由后续 pull / bootstrap 再灌；PRODUCT：不做本地 pending 持久化。
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    for (const table of tables) {
      if (!isSafeTableName(table)) continue;
      try {
        await db.runAsync(
          `DELETE FROM ${quoteIdent(table)}
           WHERE sync_status IN ('pending_create', 'pending_update', 'pending_delete')`,
        );
        invalidateInflightApiTableFetch(table);
      } catch (e) {
        if (__DEV__) console.warn('[pending-flush] 清扫 pending 失败', table, e);
      }
    }
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }

  clearAllApiDirtyTables();
}

/**
 * P4.1：启动冲刷退役——不再 mark dirty / requestPush / 阻断 UI。
 * 仍返回 ok，便于残留调用方与类型兼容。
 */
export async function runStartupPendingFlush(
  _opts?: RunStartupPendingFlushOpts,
): Promise<PendingFlushResult> {
  setBlockedFromFailedFlush(false);
  const empty: PendingFlushInventory = { tableCounts: {}, total: 0 };
  if (__DEV__) {
    console.log('[pending-flush] P4.1: 启动冲刷已跳过');
  }
  return {
    ok: true,
    skipped: true,
    inventoryBefore: empty,
    inventoryAfter: empty,
  };
}

/**
 * 设置页手动清债：服务器优先 adopt（覆盖 / 丢弃），不再上传本地 pending。
 */
export async function runManualPendingFlush(): Promise<PendingFlushResult> {
  if (inflight) return inflight;

  inflight = (async (): Promise<PendingFlushResult> => {
    const before = await collectPendingFlushInventory();
    logPendingFlushInventory('手动扫描', before);

    if (before.total === 0) {
      setBlockedFromFailedFlush(false);
      return {
        ok: true,
        skipped: true,
        inventoryBefore: before,
        inventoryAfter: before,
      };
    }

    try {
      const { getDatabase } = await import('@/lib/database');
      if (!(await getDatabase())) {
        throw new Error('本地数据库未就绪，请稍后重试');
      }

      await adoptServerAuthorityForPending(before);

      const after = await collectPendingFlushInventory();
      logPendingFlushInventory('服务器优先 adopt 后', after);

      if (after.total > 0) {
        const leftover = Object.entries(after.tableCounts)
          .map(([table, n]) => `${table}×${n}`)
          .join('、');
        const error = leftover
          ? `${PENDING_FLUSH_BLOCK_MESSAGE}\n仍残留：${leftover}`
          : PENDING_FLUSH_BLOCK_MESSAGE;
        if (__DEV__) {
          console.warn('[pending-flush] adopt 后仍有 pending', after.tableCounts);
        }
        return {
          ok: false,
          skipped: false,
          inventoryBefore: before,
          inventoryAfter: after,
          error,
        };
      }

      setBlockedFromFailedFlush(false);
      return {
        ok: true,
        skipped: false,
        inventoryBefore: before,
        inventoryAfter: after,
      };
    } catch (e) {
      const after = await collectPendingFlushInventory().catch(
        (): PendingFlushInventory => before,
      );
      logPendingFlushInventory('服务器优先 adopt 失败', after);
      const error = formatFlushBlockMessage(e);
      if (__DEV__) {
        console.warn('[pending-flush] adopt 抛错', e);
      }
      return {
        ok: false,
        skipped: false,
        inventoryBefore: before,
        inventoryAfter: after,
        error,
      };
    }
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}

/**
 * P4.1：登录后冲刷已退役（业务写 server-first；残留靠设置页手动清）。
 */
export function schedulePendingFlushAfterLogin(): void {
  if (__DEV__) {
    console.log('[pending-flush] P4.1: 登录后冲刷已跳过');
  }
}
