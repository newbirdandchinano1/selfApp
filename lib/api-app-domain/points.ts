/**
 * 积分域：积分余额 / 调整 / 重置 / 流水动作（3.B.4 按域拆分）。
 *
 * 权威路径 /api/app/points/*，不再回退 /wish-board/points/*。
 */

import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';
import { formatPointsLedgerReasonLabel } from '@/lib/points-ledger-reason-label';
import { asPoints } from '@/lib/reward-points';

async function appPointsGetBalance(opts?: { signal?: AbortSignal }): Promise<number> {
  const data = await apiRequest<{ balance?: number }>(`${APP_API_PREFIX}/points/balance`, {
    method: 'GET',
    signal: opts?.signal,
    /** Phase 1 P3：不抢首屏槽 */
    priority: 'low',
  });
  return asPoints(data?.balance);
}

async function appPointsAdjust(
  input: {
    delta: number;
    reason: string;
    ref_type?: string | null;
    ref_id?: string | null;
    note?: string | null;
  },
  opts?: { signal?: AbortSignal },
): Promise<{ balance?: number; delta?: number; ledger_id?: string | null }> {
  return apiRequest(`${APP_API_PREFIX}/points/adjust`, {
    method: 'POST',
    body: {
      delta: input.delta,
      reason: input.reason,
      ...(input.ref_type != null ? { ref_type: input.ref_type } : {}),
      ...(input.ref_id != null ? { ref_id: input.ref_id } : {}),
      ...(input.note != null ? { note: input.note } : {}),
    },
    signal: opts?.signal,
  });
}

async function appPointsReset(opts?: {
  signal?: AbortSignal;
}): Promise<{ balance?: number; delta?: number; ledger_id?: string | null }> {
  return apiRequest(`${APP_API_PREFIX}/points/reset`, {
    method: 'POST',
    signal: opts?.signal,
  });
}

type AppPointsLedgerItem = {
  id: string;
  delta: number;
  balance_after: number;
  reason: string;
  reason_label: string;
  ref_type?: string | null;
  ref_id?: string | null;
  ref_title?: string | null;
  note?: string | null;
  created_at: string;
};

type AppPointsLedgerResult = {
  items: AppPointsLedgerItem[];
  balance: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

/** GET /api/app/points/ledger；失败时回退本地 SQLite */
async function appPointsListLedger(
  params?: { page?: number; limit?: number },
  opts?: { signal?: AbortSignal },
): Promise<AppPointsLedgerResult> {
  const page = Math.max(1, Math.floor(Number(params?.page) || 1));
  const limit = Math.min(200, Math.max(1, Math.floor(Number(params?.limit) || 50)));
  const qs = `?page=${page}&limit=${limit}`;

  try {
    const data = await apiRequest<{
      items?: AppPointsLedgerItem[];
      balance?: number;
      pagination?: Partial<AppPointsLedgerResult['pagination']>;
      total?: number;
    }>(`${APP_API_PREFIX}/points/ledger${qs}`, {
      method: 'GET',
      signal: opts?.signal,
    });

    const items = Array.isArray(data?.items)
      ? data.items.map(row => {
          const reason = String(row.reason ?? '');
          return {
            id: String(row.id),
            delta: asPoints(row.delta),
            balance_after: asPoints(row.balance_after),
            reason,
            reason_label: formatPointsLedgerReasonLabel(reason, row.reason_label),
            ref_type: row.ref_type ?? null,
            ref_id: row.ref_id ?? null,
            ref_title: row.ref_title ?? null,
            note: row.note ?? null,
            created_at: String(row.created_at ?? ''),
          };
        })
      : [];

    const total =
      typeof data?.pagination?.total === 'number'
        ? data.pagination.total
        : typeof data?.total === 'number'
          ? data.total
          : items.length;
    const pageOut =
      typeof data?.pagination?.page === 'number' && Number.isFinite(data.pagination.page)
        ? Math.max(1, Math.floor(data.pagination.page))
        : page;
    const limitOut =
      typeof data?.pagination?.limit === 'number' && Number.isFinite(data.pagination.limit)
        ? Math.max(1, Math.floor(data.pagination.limit))
        : limit;
    const totalPages =
      typeof data?.pagination?.totalPages === 'number' && Number.isFinite(data.pagination.totalPages)
        ? Math.max(0, Math.floor(data.pagination.totalPages))
        : total > 0
          ? Math.ceil(total / limitOut)
          : 0;

    return {
      items,
      balance: asPoints(data?.balance),
      pagination: {
        page: pageOut,
        limit: limitOut,
        total: Math.max(0, Math.floor(total)),
        totalPages,
      },
    };
  } catch (e) {
    if (__DEV__) console.warn('[points] list ledger API failed, local fallback', e);
    const { listLocalPointsLedger } = await import('@/lib/repositories/points/points');
    const local = await listLocalPointsLedger({ page, limit });
    return {
      items: local.items.map(row => ({
        ...row,
        reason_label: formatPointsLedgerReasonLabel(row.reason),
        ref_title: null,
      })),
      balance: local.balance,
      pagination: local.pagination,
    };
  }
}

/** DELETE /api/app/points/ledger/:id — 删除流水并回退积分 */
async function appPointsDeleteLedger(
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<{
  deleted: boolean;
  id: string;
  delta: number;
  rollback_delta: number;
  balance: number;
  reason: string;
  ref_type: string | null;
  ref_id: string | null;
}> {
  const ledgerId = String(id ?? '').trim();
  if (!ledgerId) throw new Error('缺少流水 id');
  const enc = encodeURIComponent(ledgerId);
  const data = await apiRequest<{
    deleted?: boolean;
    id?: string;
    delta?: number;
    rollback_delta?: number;
    balance?: number;
    reason?: string;
    ref_type?: string | null;
    ref_id?: string | null;
  }>(`${APP_API_PREFIX}/points/ledger/${enc}`, {
    method: 'DELETE',
    signal: opts?.signal,
  });
  return {
    deleted: Boolean(data?.deleted ?? true),
    id: String(data?.id ?? ledgerId),
    delta: asPoints(data?.delta),
    rollback_delta: asPoints(data?.rollback_delta),
    balance: asPoints(data?.balance),
    reason: String(data?.reason ?? ''),
    ref_type: data?.ref_type == null ? null : String(data.ref_type),
    ref_id: data?.ref_id == null ? null : String(data.ref_id),
  };
}

export {
  appPointsGetBalance,
  appPointsAdjust,
  appPointsReset,
  type AppPointsLedgerItem,
  type AppPointsLedgerResult,
  appPointsListLedger,
  appPointsDeleteLedger,
};
