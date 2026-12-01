/**
 * 菜谱域：recipe_categories / recipe_items 适配（3.B.4 按域拆分）。
 */

import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';
import { type ApiListQueryOpts, type ApiListResponse } from '@/lib/api/query';

import { asRecord, asRecordList, parseJsonField, stripSyncFields, wrapList } from './util';

type UpdateOpts = { signal?: AbortSignal; method?: 'PUT' | 'PATCH' };
type ListOpts = ApiListQueryOpts & { signal?: AbortSignal };

function prepareRecipeItemBody(row: Record<string, unknown>): Record<string, unknown> {
  const out = stripSyncFields(row);
  if ('ingredients_json' in out) out.ingredients_json = parseJsonField(out.ingredients_json);
  if ('steps_json' in out) out.steps_json = parseJsonField(out.steps_json);
  return out;
}

function normalizeRecipeItemRow(row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  // 本地 SQLite 存 JSON 字符串
  if (out.ingredients_json != null && typeof out.ingredients_json !== 'string') {
    try {
      out.ingredients_json = JSON.stringify(out.ingredients_json);
    } catch {
      out.ingredients_json = '[]';
    }
  }
  if (out.steps_json != null && typeof out.steps_json !== 'string') {
    try {
      out.steps_json = JSON.stringify(out.steps_json);
    } catch {
      out.steps_json = '[]';
    }
  }
  return out;
}

async function createRecipeCategory<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/recipes/categories`, {
    method: 'POST',
    body: stripSyncFields(row),
    signal,
  });
}

async function createRecipeItem<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/recipes`, {
    method: 'POST',
    body: prepareRecipeItemBody(row),
    signal,
  });
}

async function updateRecipeCategory<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/recipes/categories/${enc}`, {
    method: 'PATCH',
    body: stripSyncFields(row),
    signal: opts?.signal,
  });
}

async function updateRecipeItem<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/recipes/${enc}`, {
    method: 'PUT',
    body: prepareRecipeItemBody(row),
    signal: opts?.signal,
  });
}

async function deleteRecipeCategory(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/recipes/categories/${enc}${q}`, { method: 'DELETE', signal });
}

async function deleteRecipeItem(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/recipes/${enc}${q}`, { method: 'DELETE', signal });
}

async function getRecipeItem<T extends Record<string, unknown>>(
  id: string,
  signal?: AbortSignal,
): Promise<T> {
  const enc = encodeURIComponent(id);
  const data = await apiRequest<T>(`${APP_API_PREFIX}/recipes/${enc}`, { method: 'GET', signal });
  return normalizeRecipeItemRow(asRecord(data)) as T;
}

async function listRecipeCategories<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/recipes/categories`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(asRecordList(data) as T[]);
}

async function listRecipeItems<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const groups = await apiRequest<unknown>(`${APP_API_PREFIX}/recipes/categories/with-items`, {
    method: 'GET',
    signal: opts?.signal,
  });
  const items: Record<string, unknown>[] = [];
  for (const g of asRecordList(groups)) {
    const groupItems = Array.isArray(g.items) ? g.items : [];
    for (const it of groupItems) {
      items.push(normalizeRecipeItemRow(asRecord(it)));
    }
  }
  return wrapList(items as T[]);
}

export {
  prepareRecipeItemBody,
  normalizeRecipeItemRow,
  createRecipeCategory,
  createRecipeItem,
  updateRecipeCategory,
  updateRecipeItem,
  deleteRecipeCategory,
  deleteRecipeItem,
  getRecipeItem,
  listRecipeCategories,
  listRecipeItems,
};
