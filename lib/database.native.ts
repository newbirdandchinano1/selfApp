/**
 * 本地 SQLite 兼容门面（3.D.1）。
 * 实现已拆至 ./database/（schema / migrations / connection / init / lifecycle）。
 * 调用方继续 `from '@/lib/database'` 或 `@/lib/database.native`。
 */
export * from './database/index';
