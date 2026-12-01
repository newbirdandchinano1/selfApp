import AsyncStorage from '@react-native-async-storage/async-storage';

import { isApiGenericWriteForbidden } from '@/lib/api-allowed-tables';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';

/**
 * REST 增量同步跳过的表（与全量迁移一致）。
 * 另：高危表中「无 APP 专用 CRUD 适配」的不得再走 /api/data 通用写（见 API_GENERIC_WRITE_FORBIDDEN_TABLES）。
 */
export const REST_SKIP_TABLES = new Set([
  'admin_users',
  /** 本地迁移/回填标记，仅设备内有效，见 API_LOCAL_READ_ONLY_TABLES */
  'app_meta',
  /** 积分权威在服务端 adjust；禁止通用写钱包/流水 */
  'points_wallet',
  'points_ledger',
  /** 课表仅视图/排课层：走 frog-schedule 专用接口，禁止通用 CRUD 推送 */
  'schedule_placements',
  'schedule_week_axis_snapshot',
  /** 本地通知收件箱：未读仅本机，避免多端冲突 */
  'notification_inbox',
]);

/** 禁止通用写、但可由 api-app-domain 专用接口上传的表（仍进脏表推送） */
export const APP_DOMAIN_GENERIC_WRITE_FORBIDDEN = new Set([
  'wish_board_items',
  'memos',
  'health_records',
  'recipe_categories',
  'recipe_items',
  'finance_transactions',
  'wardrobe_closets',
  'wardrobe_categories',
  'wardrobe_items',
  'wardrobe_occasions',
  'wardrobe_outfits',
  'wardrobe_outfit_items',
  'wardrobe_wear_logs',
  'wardrobe_option_values',
  'wardrobe_body_profile',
]);

export function shouldSkipGenericRestUpload(table: string): boolean {
  if (REST_SKIP_TABLES.has(table)) return true;
  // 双保险：后端禁写且未走专用适配的表一律不推
  if (isApiGenericWriteForbidden(table) && !APP_DOMAIN_GENERIC_WRITE_FORBIDDEN.has(table)) {
    return true;
  }
  return false;
}

/** 启动闸门只统计真正会走推送的表，避免冲不掉的历史行冒充「没网」。 */
export function isPendingFlushTrackedTable(table: string): boolean {
  return !shouldSkipGenericRestUpload(table) || APP_DOMAIN_GENERIC_WRITE_FORBIDDEN.has(table);
}

const API_DIRTY_STATE_KEY = 'selfapp:api-dirty-tables-v1';

const apiDirtyTables = new Set<string>();
let apiPersistTimer: ReturnType<typeof setTimeout> | null = null;

const SQLITE_RESERVED_TABLE_NAMES = new Set(['on', 'off', 'begin', 'end', 'commit', 'rollback']);

export function isSafeTableName(name: string): boolean {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return false;
  if (SQLITE_RESERVED_TABLE_NAMES.has(name.toLowerCase())) return false;
  return true;
}

export function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

/** 脏表标记后走 SyncManager 单一队列（不再自建 50ms timer） */
function scheduleUnifiedPush(): void {
  void import('@/lib/sync-manager').then(m => m.requestPush());
}

export function markApiTableDirty(table: string): void {
  const t = table.trim();
  if (!t || !isSafeTableName(t)) return;
  if (shouldSkipGenericRestUpload(t) && !APP_DOMAIN_GENERIC_WRITE_FORBIDDEN.has(t)) return;
  if (t.startsWith('sqlite_')) return;
  // P0-03：单一在线 Outbox（MySQL /api）；Worker 备份不经此队列
  apiDirtyTables.add(t);
  invalidateInflightApiTableFetch(t);
  schedulePersistApiDirty();
  scheduleUnifiedPush();
}

function schedulePersistApiDirty(): void {
  if (apiPersistTimer) clearTimeout(apiPersistTimer);
  apiPersistTimer = setTimeout(() => {
    apiPersistTimer = null;
    void persistApiDirtyNow();
  }, 400);
}

async function persistApiDirtyNow(): Promise<void> {
  try {
    const sqlite = [...apiDirtyTables].sort();
    if (sqlite.length === 0) {
      await AsyncStorage.removeItem(API_DIRTY_STATE_KEY);
      return;
    }
    await AsyncStorage.setItem(API_DIRTY_STATE_KEY, JSON.stringify({ sqlite }));
  } catch {
    /* 非致命 */
  }
}

export async function hydrateApiDirtyFromStorage(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(API_DIRTY_STATE_KEY);
    if (!raw) return;
    const o = JSON.parse(raw) as unknown;
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      const sqliteRaw = (o as Record<string, unknown>).sqlite;
      if (Array.isArray(sqliteRaw)) {
        for (const x of sqliteRaw) {
          if (typeof x === 'string' && isSafeTableName(x) && !REST_SKIP_TABLES.has(x)) {
            apiDirtyTables.add(x);
          }
        }
      }
    }
    apiDirtyTables.delete('ON');
    apiDirtyTables.delete('on');
    for (const t of REST_SKIP_TABLES) apiDirtyTables.delete(t);
    if (apiDirtyTables.size > 0) scheduleUnifiedPush();
    else void persistApiDirtyNow();
  } catch {
    /* ignore */
  }
}

export function peekApiDirtyTables(): string[] {
  return [...apiDirtyTables].sort();
}

export function clearApiDirtyTables(tables: Iterable<string>): void {
  for (const t of tables) apiDirtyTables.delete(t);
  void persistApiDirtyNow();
}

export function clearAllApiDirtyTables(): void {
  apiDirtyTables.clear();
  void persistApiDirtyNow();
}
