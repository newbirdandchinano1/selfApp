/**
 * Cloudflare D1 单条语句绑定变量硬上限约为 999，实测批量 INSERT 在 ~504 即报错（offset 503）。
 * 留足余量，按「列数 × 行数」限制每批行数；必要时降为单行插入。
 */
const D1_MAX_SQL_VARIABLES = 96;

export function insertBatchRowCount(columnCount: number): number {
  if (columnCount <= 0) return 1;
  return Math.max(1, Math.floor(D1_MAX_SQL_VARIABLES / columnCount));
}

export function serializeErrorForDiagnostic(err: unknown): string {
  if (err instanceof Error) {
    const anyErr = err as Error & { cause?: unknown };
    const parts = [`${anyErr.name}: ${anyErr.message}`];
    if (typeof anyErr.stack === 'string' && anyErr.stack.trim()) parts.push(anyErr.stack);
    if (anyErr.cause != null) parts.push('', 'cause:', serializeErrorForDiagnostic(anyErr.cause));
    return parts.join('\n');
  }
  try {
    return JSON.stringify(err, null, 2);
  } catch {
    return String(err);
  }
}

export type CloudSyncProgress = {
  phase:
    | 'preparing'
    | 'collecting'
    | 'cloud_schema'
    | 'uploading'
    | 'downloading'
    | 'applying';
  tableIndex?: number;
  tableCount?: number;
  tableLabel?: string;
};

export async function yieldToUi(): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 0));
}

export type CloudSyncResult =
  | {
      ok: true;
      tableCount: number;
      rowCount: number;
      lastUpdated: string;
    }
  | {
      ok: false;
      reason: 'no_config' | 'collect_failed' | 'upload_failed' | 'download_failed' | 'apply_failed' | 'aborted' | 'unsupported_platform';
      message: string;
      diagnosticText: string;
    };

export type CloudRestoreResult =
  | {
      ok: true;
      cloudLastUpdated: string;
      sqliteTables: number;
      sqliteRows: number;
      warnings: string[];
      tablesNotInBackup: string[];
    }
  | {
      ok: false;
      reason: 'no_config' | 'fetch_failed' | 'apply_failed' | 'unsupported_platform' | 'aborted';
      message: string;
      diagnosticText: string;
    };

export function isSafeSqliteTableName(name: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

/** Cloudflare D1 内置表（如 _cf_KV），不可 DROP，也不参与应用备份同步 */
export function isCloudManagedTableName(name: string): boolean {
  const n = name.trim();
  if (!n) return true;
  const lower = n.toLowerCase();
  if (lower.startsWith('sqlite_')) return true;
  if (lower.startsWith('_cf_')) return true;
  return false;
}

/** 仅设备本地、不进 D1 / 全量备份的表 */
export const LOCAL_ONLY_SQLITE_TABLES = new Set(['notification_inbox']);

/** 本应用可同步的用户业务表 */
export function isAppSyncTableName(name: string): boolean {
  return (
    isSafeSqliteTableName(name) &&
    !isCloudManagedTableName(name) &&
    !LOCAL_ONLY_SQLITE_TABLES.has(name)
  );
}

export function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

export function sqliteBindingFromJson(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    return v;
  }
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}
