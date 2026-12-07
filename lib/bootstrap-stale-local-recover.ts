/**
 * 启动期本地 OCC / 版本漂移恢复：清空本地业务数据，强制后续从服务端重拉。
 * 这类错误禁止拦死进应用。
 */

import { isSyncOccConflictApiError } from '@/lib/sync-write-meta';

const STALE_LOCAL_RE =
  /版本冲突|expected_rev|未确认落库|tombstone|已被其他设备|数据已被.*更新|occ\b/i;

/** 本地 rev 与服务器不一致、或 server-first 种子写失败等可恢复冲突 */
export function isStaleLocalBootstrapError(err: unknown): boolean {
  if (isSyncOccConflictApiError(err)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return STALE_LOCAL_RE.test(msg);
}

/** 清空本地业务表并重置读缓存 / bootstrap 标记，便于重新下载服务器数据 */
export async function clearLocalAndMarkForServerResync(): Promise<void> {
  const { clearLocalDatabaseOnColdStart } = await import('@/lib/api-local-clear');
  await clearLocalDatabaseOnColdStart();
}
