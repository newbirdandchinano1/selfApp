import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { getDatabase } from '@/lib/database';

export type WeightLogRow = {
  id: string;
  recorded_ymd: string;
  weight_kg: number;
  created_at: string;
  updated_at: string;
  sync_status?: string;
};

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export function localYmdFromDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function weightLogId(ymd: string): string {
  return `wl_${ymd.replace(/-/g, '')}`;
}

function clampWeightKg(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.round(raw * 10) / 10;
}

/** 本地表；参与云同步（sync_status） */
export async function ensureWeightLogsTable(): Promise<void> {
  const db = await getDatabase();
  if (!db) return;
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS weight_logs (
      id TEXT PRIMARY KEY NOT NULL,
      recorded_ymd TEXT NOT NULL UNIQUE,
      weight_kg REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending_create',
      server_rev INTEGER NOT NULL DEFAULT 1,
      mutation_id TEXT,
      last_pushed_mutation_id TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_weight_logs_ymd ON weight_logs(recorded_ymd);
  `);
  // 旧本地表补列
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(weight_logs)`);
  const names = new Set((cols ?? []).map((c) => c.name));
  if (!names.has('sync_status')) {
    await db.runAsync(
      `ALTER TABLE weight_logs ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'synced'`,
    );
  }
  if (!names.has('server_rev')) {
    await db.runAsync(`ALTER TABLE weight_logs ADD COLUMN server_rev INTEGER NOT NULL DEFAULT 1`);
  }
  if (!names.has('mutation_id')) {
    await db.runAsync(`ALTER TABLE weight_logs ADD COLUMN mutation_id TEXT`);
  }
  if (!names.has('last_pushed_mutation_id')) {
    await db.runAsync(`ALTER TABLE weight_logs ADD COLUMN last_pushed_mutation_id TEXT`);
  }
}

export async function upsertWeightLog(recordedYmd: string, weightKg: number): Promise<void> {
  const ymd = String(recordedYmd ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return;
  const kg = clampWeightKg(weightKg);
  if (kg <= 0) return;

  await ensureWeightLogsTable();
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法保存体重');
  }

  const existing = await db.getFirstAsync<{ id: string; server_rev?: number | null }>(
    `SELECT id, server_rev FROM weight_logs WHERE recorded_ymd = ? LIMIT 1`,
    [ymd],
  );
  const id = existing?.id?.trim() || weightLogId(ymd);
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  // 专用接口同日覆盖：POST /health/weight-logs（create/update 均走此口）
  const payload = attachPushOccFields({
    id,
    recorded_ymd: ymd,
    weight_kg: kg,
    created_at: now,
    updated_at: now,
    expected_rev: Number(existing?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    const serverRow = await apiCreateRecord<Record<string, unknown>>('weight_logs', payload);
    assertCrudRowPersisted(serverRow, '体重');
    await hydrateLocalFromServerRow('weight_logs', {
      ...serverRow,
      id: typeof serverRow.id === 'string' && serverRow.id.trim() ? serverRow.id.trim() : id,
      recorded_ymd:
        typeof serverRow.recorded_ymd === 'string' && serverRow.recorded_ymd.trim()
          ? serverRow.recorded_ymd.trim()
          : ymd,
      weight_kg: Number(serverRow.weight_kg ?? kg) || kg,
    });
  } catch (e) {
    throw formatServerFirstWriteError('体重', e);
  }

  invalidateInflightApiTableFetch('weight_logs');
}

export async function listWeightLogsBetween(
  startYmd: string,
  endYmd: string,
): Promise<WeightLogRow[]> {
  await ensureWeightLogsTable();
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<WeightLogRow>(
    `SELECT id, recorded_ymd, weight_kg, created_at, updated_at, sync_status
     FROM weight_logs
     WHERE recorded_ymd >= ? AND recorded_ymd <= ?
       AND IFNULL(sync_status, '') != 'pending_delete'
     ORDER BY recorded_ymd ASC`,
    [startYmd, endYmd],
  );
  return rows ?? [];
}

export async function listWeightLogsLastNDays(
  n: number,
  endYmd?: string,
): Promise<WeightLogRow[]> {
  const end = endYmd && /^\d{4}-\d{2}-\d{2}$/.test(endYmd) ? endYmd : localYmdFromDate();
  const [y, m, d] = end.split('-').map(Number);
  const endDate = new Date(y, (m ?? 1) - 1, d ?? 1);
  const startDate = new Date(endDate);
  startDate.setDate(endDate.getDate() - Math.max(1, Math.floor(n)) + 1);
  const startYmd = localYmdFromDate(startDate);
  return listWeightLogsBetween(startYmd, end);
}

export async function getLatestWeightLog(): Promise<WeightLogRow | null> {
  await ensureWeightLogsTable();
  const db = await getDatabase();
  if (!db) return null;
  return db.getFirstAsync<WeightLogRow>(
    `SELECT id, recorded_ymd, weight_kg, created_at, updated_at, sync_status
     FROM weight_logs
     WHERE IFNULL(sync_status, '') != 'pending_delete'
     ORDER BY recorded_ymd DESC
     LIMIT 1`,
  );
}
