import { Platform } from 'react-native';

import { REST_SKIP_TABLES } from '@/lib/api-incremental-sync';
import { listLocalUserTablesForApiUpload } from '@/lib/cloud-sql-sync';
import {
  beginCloudSqliteDirtyIgnoreBatch,
  endCloudSqliteDirtyIgnoreBatch,
} from '@/lib/cloud-sql-dirty-track';
import {
  clearPageSyncMeta,
  REST_INITIAL_SYNC_META_KEY,
  writeAppMeta,
} from '@/lib/api-local-bootstrap';
import { getDatabase } from '@/lib/database';
import {
  markForceFullApiRefreshAfterLocalClear,
  markProcessColdStart,
  resetPageApiSession,
} from '@/lib/page-api-session';

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

/**
 * 首启引导前清空本地业务表数据（保留表结构与 app_meta 引导标记）。
 */
export async function clearLocalUserDataTables(opts?: {
  /** 额外保留的表（默认仍跳过 REST_SKIP_TABLES，含 app_meta） */
  preserveTables?: ReadonlySet<string> | readonly string[];
}): Promise<void> {
  if (Platform.OS === 'web') return;

  const db = await getDatabase();
  if (!db) return;

  const preserve = opts?.preserveTables
    ? new Set(opts.preserveTables)
    : null;

  const tables = (await listLocalUserTablesForApiUpload()).filter(
    t => !REST_SKIP_TABLES.has(t) && !(preserve?.has(t) ?? false),
  );

  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.execAsync('PRAGMA foreign_keys = OFF');
    for (const table of tables) {
      await db.runAsync(`DELETE FROM ${quoteIdent(table)}`);
    }
    // 本地-only 表不在同步表清单 / REST_SKIP 中，清库时仍要丢掉未读收件箱
    if (!(preserve?.has('notification_inbox') ?? false)) {
      try {
        await db.runAsync('DELETE FROM notification_inbox');
      } catch {
        /* 表可能尚未创建 */
      }
    }
    await db.execAsync('PRAGMA foreign_keys = ON');
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }

  resetPageApiSession();
  await clearPageSyncMeta();
}

/** 重置 REST 读缓存、脏表标记与页面会话，供冷启动/调试清库后使用 */
async function resetLocalReadCachesAfterClear(): Promise<void> {
  const { invalidateAllInflightApiTableFetches } = await import('@/lib/api-read');
  invalidateAllInflightApiTableFetches();

  const { invalidateTasksCalendarLocalBaseCache } = await import('@/lib/tasks/tasks-calendar-api');
  invalidateTasksCalendarLocalBaseCache();

  const { clearAllApiDirtyTables } = await import('@/lib/api-incremental-sync');
  clearAllApiDirtyTables();

  const { clearAllCloudSqliteDirtyTables } = await import('@/lib/cloud-sql-dirty-track');
  clearAllCloudSqliteDirtyTables();

  const { clearTasksBootstrapVersionCache } = await import('@/lib/api-page-sync');
  await clearTasksBootstrapVersionCache();

  const { clearTasksCatalogSyncCache } = await import('@/lib/tasks/tasks-catalog-api');
  await clearTasksCatalogSyncCache();

  const { clearTasksTableSyncCache } = await import('@/lib/tasks/tasks-table-sync');
  await clearTasksTableSyncCache();

  const { resetBootstrapCache } = await import('@/lib/sync-bootstrap');
  await resetBootstrapCache();
  const { resetTasksBootstrapV2ServerProbe } = await import('@/lib/tasks/tasks-bootstrap-v2-api');
  resetTasksBootstrapV2ServerProbe();
  await writeAppMeta(REST_INITIAL_SYNC_META_KEY, '');

  markProcessColdStart();
  markForceFullApiRefreshAfterLocalClear();
  resetPageApiSession(undefined, { force: true });
  await clearPageSyncMeta();
}

/**
 * 冷启动：清空全部本地 SQLite 业务表数据（保留表结构与 app_meta 迁移标记）。
 * 各页面首次访问时从服务端重新拉取并写入本地。
 */
export async function clearLocalDatabaseOnColdStart(): Promise<void> {
  if (Platform.OS === 'web') return;

  await clearLocalUserDataTables();
  await resetLocalReadCachesAfterClear();
}

/**
 * 调试：删除全部本地 SQLite 业务表并重建空库（不可恢复）。
 * 同时重置页面同步标记与 REST 读缓存，便于重新验证后端拉取逻辑。
 */
export async function resetLocalDatabaseForDebug(): Promise<void> {
  if (Platform.OS === 'web') {
    throw new Error('Web 环境无本地 SQLite');
  }

  beginCloudSqliteDirtyIgnoreBatch();
  try {
    const { resetDatabase } = await import('@/lib/database');
    await resetDatabase();
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }

  await resetLocalReadCachesAfterClear();
}

/**
 * 登出：丢弃可丢弃的业务缓存（与清库对齐，不含仅本地表如 app_meta）。
 */
export async function discardLocalBusinessCacheOnLogout(): Promise<void> {
  if (Platform.OS === 'web') {
    markProcessColdStart();
    resetPageApiSession(undefined, { force: true });
    return;
  }
  await clearLocalUserDataTables();
  await resetLocalReadCachesAfterClear();
}
