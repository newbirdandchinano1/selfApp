/**
 * P4.1：启动冲刷已退役（不再阻断 / 全量推）。
 * 设置页「同步残留」仍可手动清历史 pending（直调 flush，不经 SyncManager 推送队列）；P4.3 再拆该入口。
 */

export const PENDING_FLUSH_BLOCK_MESSAGE =
  '有未同步到服务器的本地修改，请保持网络后重试';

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
  if (detail.includes('未同步到服务器') || detail.includes('请保持网络')) return detail;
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

/**
 * 推送后仍 pending 的行：若服务端已有同主键，用服务器行覆盖本地（overwritePending）。
 * pending_delete 不动（仍须靠推送完成删除）。
 */
async function adoptServerRowsForLeftoverPending(inventory: PendingFlushInventory): Promise<void> {
  const tables = Object.entries(inventory.tableCounts)
    .filter(([, n]) => n > 0)
    .map(([table]) => table);
  if (tables.length === 0) return;

  const { getDatabase } = await import('@/lib/database');
  const db = await getDatabase();
  if (!db) return;

  const { getApiTablePrimaryKey } = await import('@/lib/api-allowed-tables');
  const { quoteIdent, isSafeTableName } = await import('@/lib/api-dirty-tables');
  const { apiRequest, ApiRequestError } = await import('@/lib/api/http');
  const { syncApiReadResultToLocal } = await import('@/lib/api-read-local-sync');

  for (const table of tables) {
    if (!isSafeTableName(table)) continue;
    const pkCol = getApiTablePrimaryKey(table);
    let pendingRows: Record<string, unknown>[] = [];
    try {
      pendingRows =
        (await db.getAllAsync<Record<string, unknown>>(
          `SELECT * FROM ${quoteIdent(table)}
           WHERE sync_status IN ('pending_create', 'pending_update')`,
        )) ?? [];
    } catch (e) {
      if (__DEV__) console.warn('[pending-flush] 读 pending 失败', table, e);
      continue;
    }

    for (const row of pendingRows) {
      const pkRaw = row[pkCol];
      const pk = pkRaw == null || pkRaw === '' ? '' : String(pkRaw).trim();
      if (!pk) continue;
      try {
        const serverRow = await apiRequest<Record<string, unknown>>(
          `/api/app/data/${encodeURIComponent(table)}/${encodeURIComponent(pk)}`,
          { method: 'GET', skipGlobalLoading: true, perAttemptTimeoutMs: 8_000 },
        );
        if (!serverRow || typeof serverRow !== 'object') continue;
        await syncApiReadResultToLocal(table, serverRow, {
          throwOnError: false,
          overwritePending: true,
        });
      } catch (e) {
        const notFound =
          e instanceof ApiRequestError &&
          (e.httpStatus === 404 || /记录不存在|不存在/.test(e.message));
        if (!notFound && __DEV__) {
          console.warn('[pending-flush] adopt 服务器行失败', table, pk, e);
        }
      }
    }
  }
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
 * 设置页手动冲刷：直调 flushApiDirtyTablesNow（不经 SyncManager 推送队列）。
 * P4.3 拆增量推送实现时再移除此入口。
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
      const { markAllPendingTablesDirty, slimPendingExtraDataInSqlite, flushApiDirtyTablesNow } =
        await import('@/lib/api-incremental-sync');
      if (!(await getDatabase())) {
        throw new Error('本地数据库未就绪，请稍后重试');
      }
      await slimPendingExtraDataInSqlite();
      await markAllPendingTablesDirty();
      await flushApiDirtyTablesNow({ rethrow: true });

      let after = await collectPendingFlushInventory();
      logPendingFlushInventory('手动冲刷后', after);

      // 推送后仍残留：可能服务端已有行，但本地因 hydrate skip 卡在 pending。
      // 按服务器权威 adopt 一次，避免「日常已 server-first」却永远清不掉。
      if (after.total > 0) {
        await adoptServerRowsForLeftoverPending(after);
        after = await collectPendingFlushInventory();
        logPendingFlushInventory('adopt 服务器后', after);
      }

      if (after.total > 0 && after.total >= before.total) {
        const leftover = Object.entries(after.tableCounts)
          .map(([table, n]) => `${table}×${n}`)
          .join('、');
        const error = leftover
          ? `${PENDING_FLUSH_BLOCK_MESSAGE}\n仍待上传：${leftover}`
          : PENDING_FLUSH_BLOCK_MESSAGE;
        if (__DEV__) {
          console.warn('[pending-flush] 手动冲刷后可上传 pending 未减少', after.tableCounts);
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
      logPendingFlushInventory('手动冲刷失败', after);
      const error = formatFlushBlockMessage(e);
      if (__DEV__) {
        console.warn('[pending-flush] 手动冲刷抛错', e);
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
