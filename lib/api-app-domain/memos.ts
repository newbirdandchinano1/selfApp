/**
 * 备忘录域：memos 适配 + AI 点评（3.B.4 按域拆分）。
 */

import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';
import { type ApiListQueryOpts, type ApiListResponse } from '@/lib/api/query';

import { asRecordList, stripSyncFields, wrapList } from './util';

type UpdateOpts = { signal?: AbortSignal; method?: 'PUT' | 'PATCH' };
type ListOpts = ApiListQueryOpts & { signal?: AbortSignal };

function prepareMemoBody(row: Record<string, unknown>): Record<string, unknown> {
  const out = stripSyncFields(row);
  delete out.dimension_id;
  delete out.dimension;
  delete out.dimension_detail;
  return out;
}

function normalizeMemoRow(row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  delete out.dimension_detail;
  out.dimension_id = null;
  out.dimension = null;
  return out;
}

async function createMemo<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/memos`, {
    method: 'POST',
    body: prepareMemoBody(row),
    signal,
  });
}

async function updateMemo<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/memos/${enc}`, {
    method: 'PUT',
    body: prepareMemoBody(row),
    signal: opts?.signal,
  });
}

async function deleteMemo(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/memos/${enc}${q}`, { method: 'DELETE', signal });
}

async function getMemo<T extends Record<string, unknown>>(
  id: string,
  signal?: AbortSignal,
): Promise<T> {
  const enc = encodeURIComponent(id);
  const data = await apiRequest<Record<string, unknown>>(`${APP_API_PREFIX}/memos/${enc}`, {
    method: 'GET',
    signal,
  });
  return normalizeMemoRow(data) as T;
}

async function listMemos<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<unknown>(`${APP_API_PREFIX}/memos`, {
    method: 'GET',
    signal: opts?.signal,
  });
  return wrapList(asRecordList(data).map(normalizeMemoRow) as T[]);
}

async function appMemoAiReview(
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<Record<string, unknown>> {
  return apiRequest(`${APP_API_PREFIX}/memos/${encodeURIComponent(id)}/ai-review`, {
    method: 'POST',
    signal: opts?.signal,
    skipGlobalLoading: true,
    perAttemptTimeoutMs: 60_000,
  });
}

export {
  prepareMemoBody,
  normalizeMemoRow,
  createMemo,
  updateMemo,
  deleteMemo,
  getMemo,
  listMemos,
  appMemoAiReview,
};
