/**
 * App 专用业务接口共享工具（3.B.4 按域拆分）。
 */

import { type ApiListResponse } from '@/lib/api/query';

function asRecord(row: unknown): Record<string, unknown> {
  if (row && typeof row === 'object') return row as Record<string, unknown>;
  return {};
}

function asRecordList(data: unknown): Record<string, unknown>[] {
  if (!Array.isArray(data)) return [];
  return data.map(asRecord);
}

/** 去掉本地同步字段，保留业务字段 */
function stripSyncFields(row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  delete out.sync_status;
  delete out.deleted_at;
  delete out.version;
  delete out.last_pushed_mutation_id;
  return out;
}

function parseJsonField(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const t = value.trim();
  if (!t) return value;
  try {
    return JSON.parse(t) as unknown;
  } catch {
    return value;
  }
}

function wrapList<T extends Record<string, unknown>>(list: T[]): ApiListResponse<T> {
  return {
    list,
    pagination: {
      page: 1,
      limit: Math.max(list.length, 1),
      total: list.length,
      totalPages: 1,
    },
  };
}

/** 走专用业务接口的表（写入/读取由本模块适配） */
const APP_DOMAIN_CRUD_TABLES = new Set([
  'recipe_categories',
  'recipe_items',
  'memos',
  'health_records',
  'weight_logs',
  'wish_board_items',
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

function isAppDomainCrudTable(table: string): boolean {
  return APP_DOMAIN_CRUD_TABLES.has(table);
}

/** 专用接口未覆盖的操作，回退到 /api/app/data */
class AppDomainFallbackError extends Error {
  readonly table: string;
  readonly op: string;

  constructor(table: string, op: string) {
    super(`App domain fallback: ${table}.${op}`);
    this.name = 'AppDomainFallbackError';
    this.table = table;
    this.op = op;
  }
}

export {
  asRecord,
  asRecordList,
  stripSyncFields,
  parseJsonField,
  wrapList,
  APP_DOMAIN_CRUD_TABLES,
  isAppDomainCrudTable,
  AppDomainFallbackError,
};
