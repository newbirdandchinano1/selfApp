/**
 * 衣橱域：closets / categories / items / occasions / outfits / wear_logs / options /
 * body_profile 适配（3.B.4 按域拆分）。
 */

import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';
import { type ApiListQueryOpts, type ApiListResponse } from '@/lib/api/query';

import { asRecord, asRecordList, parseJsonField, stripSyncFields, wrapList } from './util';

type UpdateOpts = { signal?: AbortSignal; method?: 'PUT' | 'PATCH' };
type ListOpts = ApiListQueryOpts & { signal?: AbortSignal };

function prepareWardrobeItemBody(row: Record<string, unknown>): Record<string, unknown> {
  const out = stripSyncFields(row);
  if ('tags_json' in out) out.tags_json = parseJsonField(out.tags_json);
  if ('extra_data' in out) out.extra_data = parseJsonField(out.extra_data);
  // 穿着计数权威在 wear_logs，禁止通用 PATCH 改计数
  delete out.wear_count;
  delete out.last_worn_on;
  return out;
}

function prepareWardrobeOutfitBody(row: Record<string, unknown>): Record<string, unknown> {
  const out = stripSyncFields(row);
  delete out.wear_count;
  delete out.last_worn_on;
  if ('extra_data' in out) out.extra_data = parseJsonField(out.extra_data);
  return out;
}

async function attachOutfitItemIds(
  body: Record<string, unknown>,
  outfitId: string,
): Promise<Record<string, unknown>> {
  if (Array.isArray(body.item_ids)) return body;
  try {
    const { listLocalOutfitItemIds } = await import('@/lib/repositories/wardrobe/wardrobe');
    const itemIds = await listLocalOutfitItemIds(outfitId);
    return { ...body, item_ids: itemIds };
  } catch {
    return body;
  }
}

async function syncOutfitLinksViaParent(
  outfitId: string,
  opts?: { signal?: AbortSignal },
): Promise<unknown> {
  const { listLocalOutfitItemIds } = await import('@/lib/repositories/wardrobe/wardrobe');
  const itemIds = await listLocalOutfitItemIds(outfitId);
  return apiRequest(`${APP_API_PREFIX}/wardrobe/outfits/${encodeURIComponent(outfitId)}`, {
    method: 'PATCH',
    body: { item_ids: itemIds },
    signal: opts?.signal,
  });
}

function normalizeWardrobeItemRow(row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  if (out.tags_json != null && typeof out.tags_json !== 'string') {
    try {
      out.tags_json = JSON.stringify(out.tags_json);
    } catch {
      out.tags_json = '[]';
    }
  }
  if (out.extra_data != null && typeof out.extra_data !== 'string') {
    try {
      out.extra_data = JSON.stringify(out.extra_data);
    } catch {
      out.extra_data = null;
    }
  }
  delete out.category;
  delete out.wear_history_28d;
  return out;
}

// —— 创建 ——

async function createWardrobeCloset<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/closets`, {
    method: 'POST',
    body: stripSyncFields(row),
    signal,
  });
}

async function createWardrobeCategory<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/categories`, {
    method: 'POST',
    body: stripSyncFields(row),
    signal,
  });
}

async function createWardrobeItem<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/items`, {
    method: 'POST',
    body: prepareWardrobeItemBody(row),
    signal,
  });
}

async function createWardrobeOccasion<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/occasions`, {
    method: 'POST',
    body: stripSyncFields(row),
    signal,
  });
}

async function createWardrobeOutfit<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const id = String(row.id ?? '').trim();
  const body = await attachOutfitItemIds(prepareWardrobeOutfitBody(row), id);
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/outfits`, {
    method: 'POST',
    body,
    signal,
  });
}

async function createWardrobeOutfitItem<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const outfitId = String(row.outfit_id ?? '').trim();
  if (!outfitId) throw new Error('wardrobe_outfit_items.outfit_id 必填');
  return (await syncOutfitLinksViaParent(outfitId, { signal })) as T;
}

async function createWardrobeWearLog<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const source = String(row.source ?? '').trim();
  if (source === 'outfit') {
    const outfitId = String(row.outfit_id ?? '').trim();
    if (!outfitId) throw new Error('wear outfit_id 必填');
    return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/wear/outfit`, {
      method: 'POST',
      body: {
        outfit_id: outfitId,
        worn_on: row.worn_on ?? undefined,
        note: row.note ?? undefined,
      },
      signal,
    });
  }
  const itemId = String(row.item_id ?? '').trim();
  if (!itemId) throw new Error('wear item_id 必填');
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/wear/item`, {
    method: 'POST',
    body: {
      item_id: itemId,
      worn_on: row.worn_on ?? undefined,
      note: row.note ?? undefined,
    },
    signal,
  });
}

async function createWardrobeOptionValue<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/options`, {
    method: 'POST',
    body: stripSyncFields(row),
    signal,
  });
}

async function createWardrobeBodyProfile<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/body-profile`, {
    method: 'PUT',
    body: stripSyncFields(row),
    signal,
  });
}

// —— 更新 ——

async function updateWardrobeCloset<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/closets/${enc}`, {
    method: 'PATCH',
    body: stripSyncFields(row),
    signal: opts?.signal,
  });
}

async function updateWardrobeCategory<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/categories/${enc}`, {
    method: 'PATCH',
    body: stripSyncFields(row),
    signal: opts?.signal,
  });
}

async function updateWardrobeItem<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/items/${enc}`, {
    method: opts?.method === 'PATCH' ? 'PATCH' : 'PUT',
    body: prepareWardrobeItemBody(row),
    signal: opts?.signal,
  });
}

async function updateWardrobeOccasion<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/occasions/${enc}`, {
    method: 'PATCH',
    body: stripSyncFields(row),
    signal: opts?.signal,
  });
}

async function updateWardrobeOutfit<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  const body = await attachOutfitItemIds(prepareWardrobeOutfitBody(row), id);
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/outfits/${enc}`, {
    method: opts?.method === 'PATCH' ? 'PATCH' : 'PUT',
    body,
    signal: opts?.signal,
  });
}

async function updateWardrobeOutfitItem<T = unknown>(
  _id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const outfitId = String(row.outfit_id ?? '').trim();
  if (!outfitId) throw new Error('wardrobe_outfit_items.outfit_id 必填');
  return (await syncOutfitLinksViaParent(outfitId, { signal: opts?.signal })) as T;
}

async function updateWardrobeOptionValue<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/options/${enc}`, {
    method: 'PATCH',
    body: stripSyncFields(row),
    signal: opts?.signal,
  });
}

async function updateWardrobeBodyProfile<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wardrobe/body-profile`, {
    method: 'PUT',
    body: stripSyncFields({ ...row, id }),
    signal: opts?.signal,
  });
}

async function updateWardrobeWearLog<T = unknown>(): Promise<T> {
  throw new Error('穿着日志禁止直接更新，请走 /wardrobe/wear/* 或删除后重建');
}

// —— 删除 ——

async function deleteWardrobeCloset(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wardrobe/closets/${enc}${q}`, { method: 'DELETE', signal });
}

async function deleteWardrobeCategory(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wardrobe/categories/${enc}${q}`, {
    method: 'DELETE',
    signal,
  });
}

async function deleteWardrobeItem(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wardrobe/items/${enc}${q}`, { method: 'DELETE', signal });
}

async function deleteWardrobeOccasion(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wardrobe/occasions/${enc}${q}`, {
    method: 'DELETE',
    signal,
  });
}

async function deleteWardrobeOutfit(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wardrobe/outfits/${enc}${q}`, { method: 'DELETE', signal });
}

async function deleteWardrobeOutfitItem(
  id: string,
  _q: string,
  signal?: AbortSignal,
): Promise<void> {
  // 关联表随搭配重建：读取行拿 outfit_id 后 PATCH 父搭配
  const { getDatabase } = await import('@/lib/database');
  const db = await getDatabase();
  const link = db
    ? await db.getFirstAsync<{ outfit_id: string }>(
        `SELECT outfit_id FROM wardrobe_outfit_items WHERE id = ?`,
        [id],
      )
    : null;
  const outfitId = String(link?.outfit_id ?? '').trim();
  if (!outfitId) return;
  await syncOutfitLinksViaParent(outfitId, { signal });
}

async function deleteWardrobeWearLog(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wardrobe/wear/logs/${enc}${q}`, {
    method: 'DELETE',
    signal,
  });
}

async function deleteWardrobeOptionValue(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wardrobe/options/${enc}${q}`, {
    method: 'DELETE',
    signal,
  });
}

async function deleteWardrobeBodyProfile(): Promise<void> {
  throw new Error('身材档案无删除接口，请用 PUT 清空字段');
}

// —— 详情 ——

async function getWardrobeItem<T extends Record<string, unknown>>(
  id: string,
  signal?: AbortSignal,
): Promise<T> {
  const enc = encodeURIComponent(id);
  const data = await apiRequest<T>(`${APP_API_PREFIX}/wardrobe/items/${enc}`, {
    method: 'GET',
    signal,
  });
  return normalizeWardrobeItemRow(asRecord(data)) as T;
}

async function getWardrobeOutfit<T extends Record<string, unknown>>(
  id: string,
  signal?: AbortSignal,
): Promise<T> {
  const enc = encodeURIComponent(id);
  const data = await apiRequest<T>(`${APP_API_PREFIX}/wardrobe/outfits/${enc}`, {
    method: 'GET',
    signal,
  });
  return asRecord(data) as T;
}

// —— 列表 ——

async function listWardrobeClosets<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/wardrobe/closets`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(asRecordList(data) as T[]);
}

async function listWardrobeCategories<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/wardrobe/categories`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(asRecordList(data) as T[]);
}

async function listWardrobeItems<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<{ items?: unknown[] }>(
    `${APP_API_PREFIX}/wardrobe/items?status=active&limit=500`,
    { method: 'GET', signal: opts?.signal },
  );
  const items = asRecordList(data?.items).map(normalizeWardrobeItemRow);
  return wrapList(items as T[]);
}

async function listWardrobeOccasions<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/wardrobe/occasions`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(asRecordList(data) as T[]);
}

async function listWardrobeOutfits<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/wardrobe/outfits?status=active`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(asRecordList(data) as T[]);
}

async function listWardrobeOptionValues<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/wardrobe/options`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(asRecordList(data) as T[]);
}

async function listWardrobeBodyProfile<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/wardrobe/body-profile`, {
    method: 'GET',
    signal: opts?.signal,
  });
  if (!data) return wrapList([] as T[]);
  return wrapList([asRecord(data)] as T[]);
}

export {
  prepareWardrobeItemBody,
  prepareWardrobeOutfitBody,
  attachOutfitItemIds,
  syncOutfitLinksViaParent,
  normalizeWardrobeItemRow,
  createWardrobeCloset,
  createWardrobeCategory,
  createWardrobeItem,
  createWardrobeOccasion,
  createWardrobeOutfit,
  createWardrobeOutfitItem,
  createWardrobeWearLog,
  createWardrobeOptionValue,
  createWardrobeBodyProfile,
  updateWardrobeCloset,
  updateWardrobeCategory,
  updateWardrobeItem,
  updateWardrobeOccasion,
  updateWardrobeOutfit,
  updateWardrobeOutfitItem,
  updateWardrobeOptionValue,
  updateWardrobeBodyProfile,
  updateWardrobeWearLog,
  deleteWardrobeCloset,
  deleteWardrobeCategory,
  deleteWardrobeItem,
  deleteWardrobeOccasion,
  deleteWardrobeOutfit,
  deleteWardrobeOutfitItem,
  deleteWardrobeWearLog,
  deleteWardrobeOptionValue,
  deleteWardrobeBodyProfile,
  getWardrobeItem,
  getWardrobeOutfit,
  listWardrobeClosets,
  listWardrobeCategories,
  listWardrobeItems,
  listWardrobeOccasions,
  listWardrobeOutfits,
  listWardrobeOptionValues,
  listWardrobeBodyProfile,
};
