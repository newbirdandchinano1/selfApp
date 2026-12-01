/**
 * 心愿板域：wish_board_items 适配 + 兑换 / 已兑换动作（3.B.4 按域拆分）。
 */

import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';
import { type ApiListQueryOpts, type ApiListResponse } from '@/lib/api/query';

import { asRecord, stripSyncFields, wrapList } from './util';

type UpdateOpts = { signal?: AbortSignal; method?: 'PUT' | 'PATCH' };
type ListOpts = ApiListQueryOpts & { signal?: AbortSignal };

function prepareWishBoardItemBody(row: Record<string, unknown>): Record<string, unknown> {
  return stripSyncFields(row);
}

async function createWishBoardItem<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  return apiRequest<T>(`${APP_API_PREFIX}/wish-board/items`, {
    method: 'POST',
    body: prepareWishBoardItemBody(row),
    signal,
  });
}

async function updateWishBoardItem<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/wish-board/items/${enc}`, {
    method: 'PATCH',
    body: prepareWishBoardItemBody(row),
    signal: opts?.signal,
  });
}

async function deleteWishBoardItem(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/wish-board/items/${enc}${q}`, { method: 'DELETE', signal });
}

async function listWishBoardItems<T extends Record<string, unknown>>(
  opts?: ListOpts,
): Promise<ApiListResponse<T>> {
  const data = await apiRequest<{ items?: unknown[] }>(`${APP_API_PREFIX}/wish-board/items`, {
    method: 'GET',
    signal: opts?.signal,
  });
  const items = Array.isArray(data?.items) ? data.items.map(asRecord) : [];
  return wrapList(items as T[]);
}

// —— 心愿板专用动作 ——

async function appWishBoardRedeem(
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<{ balance?: number; item?: Record<string, unknown> }> {
  return apiRequest(`${APP_API_PREFIX}/wish-board/redeem`, {
    method: 'POST',
    body: { id },
    signal: opts?.signal,
  });
}

type AppWishRedeemedItem = {
  ledger_id: string;
  wish_id: string;
  delta: number;
  balance_after?: number;
  redeemed_at: string;
  title?: string | null;
  description?: string | null;
  cost_points?: number | null;
  note?: string | null;
  icon_key?: string | null;
  wish_type?: string | null;
  status?: string | null;
};

async function appWishBoardListRedeemed(opts?: {
  signal?: AbortSignal;
}): Promise<AppWishRedeemedItem[]> {
  const data = await apiRequest<{ items?: AppWishRedeemedItem[] }>(
    `${APP_API_PREFIX}/wish-board/redeemed`,
    { method: 'GET', signal: opts?.signal },
  );
  return Array.isArray(data?.items) ? data.items : [];
}

async function appWishBoardDeleteItem(
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<{ deleted?: boolean; id?: string }> {
  const wishId = String(id ?? '').trim();
  if (!wishId) throw new Error('缺少心愿 id');
  return apiRequest(`${APP_API_PREFIX}/wish-board/items/${encodeURIComponent(wishId)}`, {
    method: 'DELETE',
    signal: opts?.signal,
  });
}

async function appWishBoardDeleteRedeemed(opts?: {
  id?: string;
  signal?: AbortSignal;
}): Promise<{ deleted?: number; ids?: string[] }> {
  const qs = opts?.id ? `?id=${encodeURIComponent(opts.id)}` : '';
  return apiRequest(`${APP_API_PREFIX}/wish-board/redeemed${qs}`, {
    method: 'DELETE',
    signal: opts?.signal,
  });
}

export {
  prepareWishBoardItemBody,
  createWishBoardItem,
  updateWishBoardItem,
  deleteWishBoardItem,
  listWishBoardItems,
  appWishBoardRedeem,
  type AppWishRedeemedItem,
  appWishBoardListRedeemed,
  appWishBoardDeleteItem,
  appWishBoardDeleteRedeemed,
};
