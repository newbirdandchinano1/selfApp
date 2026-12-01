/**
 * 本地 SQLite 数据层公共入口（3.D.1）。
 * schema / migrations / connection 已拆分；调用方继续 `@/lib/database`。
 * 项目分类镜像触发器见 `@/lib/repositories/tasks`（ensureProjectToTaskCategoryMirrorTriggers）。
 */
export { DB_NAME, DB_VERSION } from './constants';
export type { SyncStatus, BaseRecord } from './types';
export { getDatabase, clearDatabasePromise } from './connection';
export { initDatabase } from './init';
export { resetDatabase, getSchemaVersion } from './lifecycle';
export { ensureColumn } from './migrate-util';

// 兼容：旧代码从 @/lib/database 取触发器
export { ensureProjectToTaskCategoryMirrorTriggers } from '@/lib/repositories/tasks/task-category-mirror';
