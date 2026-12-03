/**
 * P4.3：脏表推送业务入口已退役。
 * 导出保留以免旧接线编译失败；push / Outbox dirty 均为 no-op。
 * `flushPendingTables` 抛错以暴露残留 await 调用。
 * 历史债清扫仅设置页 `runManualPendingFlush` → `flushApiDirtyTablesNow`。
 */
import { markCloudSqliteTableDirty } from '@/lib/cloud-sql-dirty-track';
import type { RequestPushOpts } from '@/lib/sync-manager';

export type { RequestPushOpts };

/** @deprecated P4.3：不再标记 API Outbox 脏表 */
export async function markTablesDirty(_tables: Iterable<string>): Promise<void> {
  // no-op
}

/** 单表会话缓存失效（Tab dirty；不进 API Outbox） */
export function markTableDirty(table: string): void {
  markCloudSqliteTableDirty(table);
}

/** @deprecated P4.3：requestPush 已退役 */
export async function pushPending(_opts?: RequestPushOpts): Promise<void> {
  // no-op
}

/**
 * @deprecated P4.3：禁止业务再 await 脏表推送。
 * 调用即抛错，便于门禁与漏网暴露。
 */
export async function flushPendingTables(
  _tables: string[],
  _opts?: {
    awaitSync?: boolean;
    rethrow?: boolean;
    quiet?: boolean;
    onlyTables?: string[];
  },
): Promise<void> {
  throw new Error(
    '[page-dirty-push] P4.3: flushPendingTables 已退役；业务写须 server-first，历史债请用设置页「同步残留」',
  );
}

/** @deprecated P4.3 */
export function requestQuietPush(): void {
  // no-op
}

/** @deprecated P4.3 */
export async function markDirtyAndPushQuiet(_tables: string[]): Promise<void> {
  // no-op
}
