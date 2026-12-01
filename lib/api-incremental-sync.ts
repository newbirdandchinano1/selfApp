/**
 * REST 增量同步兼容门面（3.A.3）。
 * 实现见 api-dirty-tables / api-incremental-push；边界见 SYNC_KERNEL.md。
 */
export { REST_SKIP_TABLES } from '@/lib/api-dirty-tables';
export {
  markApiTableDirty,
  hydrateApiDirtyFromStorage,
  peekApiDirtyTables,
  clearApiDirtyTables,
  clearAllApiDirtyTables,
} from '@/lib/api-dirty-tables';
export {
  flushApiDirtyTablesNow,
  markAllPendingTablesDirty,
  markPendingTablesDirty,
  countPendingApiSyncRowsByTable,
  slimPendingExtraDataInSqlite,
} from '@/lib/api-incremental-push';
