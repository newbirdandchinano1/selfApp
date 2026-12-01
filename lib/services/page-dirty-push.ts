/**
 * 跨页「脏表标记 + 推送」Service（2.H.2）。
 * Hook / entity-writes 经此调用；禁止散落直连 markPendingTablesDirty / requestPush。
 * 本文件不 import hooks / components / screens。
 * 边界：IMPORT_RULES.md
 */
import { markPendingTablesDirty } from '@/lib/api-incremental-sync';
import { markCloudSqliteTableDirty } from '@/lib/cloud-sql-dirty-track';
import { requestPush, type RequestPushOpts } from '@/lib/sync-manager';

export type { RequestPushOpts };

/** 仅标记有 pending 行的表为脏（不推送） */
export async function markTablesDirty(tables: Iterable<string>): Promise<void> {
  await markPendingTablesDirty(tables);
}

/** 单表脏标（SQL 写入旁路 / 设置类） */
export function markTableDirty(table: string): void {
  markCloudSqliteTableDirty(table);
}

/** 请求推送（可选 await / quiet / onlyTables） */
export async function pushPending(opts?: RequestPushOpts): Promise<void> {
  return requestPush(opts);
}

/** 脏标 + 推送（写操作后标准收口） */
export async function flushPendingTables(
  tables: string[],
  opts?: {
    awaitSync?: boolean;
    rethrow?: boolean;
    quiet?: boolean;
    /** 传入则只推送这些表；省略则推送全部脏表（与历史行为一致） */
    onlyTables?: string[];
  },
): Promise<void> {
  await markPendingTablesDirty(tables);
  await requestPush({
    awaitSync: opts?.awaitSync,
    rethrow: opts?.rethrow,
    quiet: opts?.quiet,
    onlyTables: opts?.onlyTables,
  });
}

/** 加载路径后台安静推送（不 await） */
export function requestQuietPush(): void {
  void requestPush({ quiet: true });
}

/** 脏标后后台推送（不 await） */
export async function markDirtyAndPushQuiet(tables: string[]): Promise<void> {
  await markPendingTablesDirty(tables);
  void requestPush();
}
