/**
 * Cloudflare D1 备份同步兼容门面（3.A.4）。
 * 实现见 cloud-sql-sync-{util,schema,refs,upload,restore}；边界见 SYNC_KERNEL.md。
 */
export {
  serializeErrorForDiagnostic,
  type CloudSyncProgress,
  type CloudSyncResult,
  type CloudRestoreResult,
} from '@/lib/cloud-sql-sync-util';
export {
  readLocalForeignKeyRefs,
  invalidateLocalForeignKeyGraphCache,
  resolveApiPushInsertOrder,
} from '@/lib/cloud-sql-sync-schema';
export {
  ensureProjectCategoryRefsForApiUpload,
  ensureFinanceAccountRefsForApiUpload,
  ensureHabitRefsForApiUpload,
  sortProjectCategoriesForApiUpload,
  ensureTaskCategoryMirrorForApiUpload,
} from '@/lib/cloud-sql-sync-refs';
export {
  type LocalTableUploadBundle,
  collectLocalTablesDataForUpload,
  prepareLocalRowsForUpload,
  listLocalUserTablesForApiUpload,
  pushLocalTableToCloud,
  triggerCloudFullBackup,
} from '@/lib/cloud-sql-sync-upload';
export {
  triggerCloudFullRestore,
  pushCloudDirtyTablesIfNeeded,
  alignAllLocalTablesToCloud,
} from '@/lib/cloud-sql-sync-restore';
