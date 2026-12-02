/**
 * 健康域：健康摄入 / 体重适配、目标合并与查询（3.B.4 按域拆分）。
 */

import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';
import { buildQuery, type ApiListQueryOpts, type ApiListResponse } from '@/lib/api/query';

import { asRecord, asRecordList, stripSyncFields, wrapList } from './util';

type UpdateOpts = { signal?: AbortSignal; method?: 'PUT' | 'PATCH' };
type ListOpts = ApiListQueryOpts & { signal?: AbortSignal };

/** 单用户 APP 本地 users.id；专用健康接口不返回 user_id */
const DEFAULT_HEALTH_USER_ID = 'default';

function extractHealthIntakeItems(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return asRecordList(data);
  const rec = asRecord(data);
  return asRecordList(rec.items ?? rec.list ?? rec.records);
}

function prepareHealthIntakeBody(row: Record<string, unknown>): Record<string, unknown> {
  const out = stripSyncFields(row);
  // 目标字段已拆到 health_daily_targets，专用新增接口不接收 target_*
  delete out.target_hydration;
  delete out.target_protein;
  delete out.target_sodium;
  delete out.target_carbohydrate;
  delete out.target_calories;
  // 本地 calories ↔ 服务端仍保留的 sodium 列：上传时双写，避免旧聚合只读 sodium 丢热量
  if (out.calories != null && out.sodium == null) {
    out.sodium = out.calories;
  }
  return out;
}

function prepareWeightLogBody(row: Record<string, unknown>): Record<string, unknown> {
  const out = stripSyncFields(row);
  if (out.recorded_ymd == null && out.ymd != null) out.recorded_ymd = out.ymd;
  if (out.weight_kg == null && out.weight != null) out.weight_kg = out.weight;
  delete out.ymd;
  delete out.weight;
  return out;
}

function extractWeightLogItems(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return asRecordList(data);
  const rec = asRecord(data);
  return asRecordList(rec.items ?? rec.list ?? rec.points);
}

function healthRecordDateYmd(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed.length < 10) return trimmed;
  const ymd = trimmed.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : trimmed;
}

function normalizeHealthRecordRow(row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  // record_date 本地多为 YYYY-MM-DD；接口可能返回 ISO（日期在前 10 位）
  const ymd = healthRecordDateYmd(out.record_date);
  if (ymd) out.record_date = ymd;
  // 专用接口 / 通用 List 都不下发 user_id，缺省会触发 SQLite NOT NULL + FK，整表灌库失败
  const userId = typeof out.user_id === 'string' ? out.user_id.trim() : '';
  if (!userId) out.user_id = DEFAULT_HEALTH_USER_ID;
  // 摄入量缺省为 0；目标已拆到 health_daily_targets，接口常省略 target_* —— 不要写成 0，
  // 以便本地同步时保留用户创建时写入的目标（见 applyApiRowsToLocalTable 缺列回填）。
  for (const col of ['hydration', 'protein', 'carbohydrate', 'calories'] as const) {
    if (out[col] == null || out[col] === '') out[col] = 0;
  }
  for (const col of [
    'target_hydration',
    'target_protein',
    'target_carbohydrate',
    'target_calories',
  ] as const) {
    if (out[col] == null || out[col] === '') {
      delete out[col];
      continue;
    }
    const n = Number(out[col]);
    if (!Number.isFinite(n) || n < 0) delete out[col];
    else out[col] = n;
  }
  return out;
}

type HealthDailyTargetRow = {
  day_ymd?: string;
  target_hydration?: number;
  target_protein?: number;
  target_carbohydrate?: number;
  target_calories?: number;
};

/** 将 health_daily_targets 按日合并回摄入行（专用 list 已不下发 target_*） */
async function enrichHealthRecordsWithDailyTargets(
  items: Record<string, unknown>[],
  signal?: AbortSignal,
): Promise<void> {
  if (items.length === 0) return;
  let list: HealthDailyTargetRow[] = [];
  try {
    const data = await apiRequest<{ list?: HealthDailyTargetRow[] } | HealthDailyTargetRow[]>(
      '/api/app/data/health_daily_targets?limit=500',
      { method: 'GET', signal, skipGlobalLoading: true },
    );
    list = Array.isArray(data) ? data : Array.isArray(data?.list) ? data.list : [];
  } catch {
    return;
  }
  if (list.length === 0) return;

  const byYmd = new Map<string, HealthDailyTargetRow>();
  for (const row of list) {
    const ymd = healthRecordDateYmd(row.day_ymd);
    if (!ymd) continue;
    byYmd.set(ymd, row);
  }

  for (const item of items) {
    const ymd = healthRecordDateYmd(item.record_date);
    const targets = ymd ? byYmd.get(ymd) : undefined;
    if (!targets) continue;
    const apply = (col: keyof HealthDailyTargetRow, outKey: string) => {
      const current = Number(item[outKey]);
      if (Number.isFinite(current) && current > 0) return;
      const next = Number(targets[col]);
      if (Number.isFinite(next) && next > 0) item[outKey] = next;
    };
    apply('target_hydration', 'target_hydration');
    apply('target_protein', 'target_protein');
    apply('target_carbohydrate', 'target_carbohydrate');
    apply('target_calories', 'target_calories');
  }
}

async function createHealthIntake<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/health/intakes`, {
    method: 'POST',
    body: prepareHealthIntakeBody(row),
    signal,
  });
}

async function createWeightLog<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/health/weight-logs`, {
    method: 'POST',
    body: prepareWeightLogBody(row),
    signal,
  });
}

async function updateHealthIntake<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/health/intakes/${enc}`, {
    method: opts?.method === 'PATCH' ? 'PATCH' : 'PUT',
    body: prepareHealthIntakeBody(row),
    signal: opts?.signal,
  });
}

async function updateWeightLog<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  // 同日 upsert：专用接口仅 POST
  return apiRequest<T>(`${APP_API_PREFIX}/health/weight-logs`, {
    method: 'POST',
    body: prepareWeightLogBody(row),
    signal: opts?.signal,
  });
}

async function deleteHealthRecord(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/health/intakes/${enc}${q}`, { method: 'DELETE', signal });
}

async function listHealthRecords<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T> | null> {
  const signal = opts?.signal;
  try {
    const data = await apiRequest<unknown>(`${APP_API_PREFIX}/health/intakes?days=30`, {
      method: 'GET',
      signal,
    });
    const items = extractHealthIntakeItems(data).map(normalizeHealthRecordRow);
    await enrichHealthRecordsWithDailyTargets(items, signal);
    return wrapList(items as T[]);
  } catch (e) {
    // 旧后端无 days、要求 date 时回退通用 /api/app/data/health_records List
    const msg = e instanceof Error ? e.message : String(e);
    if (/请传\s*date/i.test(msg)) {
      console.warn('[api-app-domain] health/intakes 需 date，回退通用 List');
      return null;
    }
    throw e;
  }
}

async function listWeightLogs<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/health/weight-logs?days=366`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(extractWeightLogItems(data) as T[]);
}

async function appHealthGetMetrics(params: {
  date: string;
  user_id?: string;
  signal?: AbortSignal;
}): Promise<Record<string, unknown>> {
  const qs = buildQuery({ date: params.date, user_id: params.user_id });
  return apiRequest(`${APP_API_PREFIX}/health/metrics${qs}`, {
    method: 'GET',
    signal: params.signal,
  });
}

async function appHealthListIntakesByDate(params: {
  date: string;
  user_id?: string;
  signal?: AbortSignal;
}): Promise<{ day_ymd?: string; user_id?: string; total?: number; items: Record<string, unknown>[] }> {
  const qs = buildQuery({ date: params.date, user_id: params.user_id });
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/health/intakes${qs}`, {
    method: 'GET',
    signal: params.signal,
  });
  const items = extractHealthIntakeItems(data).map(normalizeHealthRecordRow);
  await enrichHealthRecordsWithDailyTargets(items, params.signal);
  return {
    ...asRecord(data),
    items,
  };
}

async function appHealthListIntakesLastDays(params: {
  days: 7 | 30;
  user_id?: string;
  signal?: AbortSignal;
}): Promise<Record<string, unknown>[]> {
  const qs = buildQuery({ days: params.days, user_id: params.user_id });
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/health/intakes${qs}`, {
    method: 'GET',
    signal: params.signal,
  });
  const items = extractHealthIntakeItems(data).map(normalizeHealthRecordRow);
  await enrichHealthRecordsWithDailyTargets(items, params.signal);
  return items;
}

export {
  extractHealthIntakeItems,
  prepareHealthIntakeBody,
  prepareWeightLogBody,
  extractWeightLogItems,
  healthRecordDateYmd,
  normalizeHealthRecordRow,
  enrichHealthRecordsWithDailyTargets,
  createHealthIntake,
  createWeightLog,
  updateHealthIntake,
  updateWeightLog,
  deleteHealthRecord,
  listHealthRecords,
  listWeightLogs,
  appHealthGetMetrics,
  appHealthListIntakesByDate,
  appHealthListIntakesLastDays,
};
