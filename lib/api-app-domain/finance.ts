/**
 * 财务域：finance_transactions 创建 / 更新 / 删除适配（3.B.4 按域拆分）。
 */

import { APP_API_PREFIX, apiRequest } from '@/lib/api/http';

import { stripSyncFields } from './util';

type UpdateOpts = { signal?: AbortSignal; method?: 'PUT' | 'PATCH' };

/** account_id 兼容 accountId 别名，归一为必填的 account_id */
function resolveFinanceAccountId(body: Record<string, unknown>): string {
  return body.account_id != null && body.account_id !== ''
    ? String(body.account_id).trim()
    : body.accountId != null && body.accountId !== ''
      ? String(body.accountId).trim()
      : '';
}

async function createFinanceTransaction<T = unknown>(
  row: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const body = stripSyncFields(row);
  const aid = resolveFinanceAccountId(body);
  if (!aid) throw new Error('finance_transactions.account_id 必填');
  body.account_id = aid;
  delete body.accountId;
  return apiRequest<T>(`${APP_API_PREFIX}/pages/finance/transactions`, {
    method: 'POST',
    body,
    signal,
  });
}

async function updateFinanceTransaction<T = unknown>(
  id: string,
  row: Record<string, unknown>,
  opts?: UpdateOpts,
): Promise<T> {
  const body = stripSyncFields(row);
  const aid = resolveFinanceAccountId(body);
  if (aid) {
    body.account_id = aid;
    delete body.accountId;
  }
  const enc = encodeURIComponent(id);
  return apiRequest<T>(`${APP_API_PREFIX}/pages/finance/transactions/${enc}`, {
    method: opts?.method === 'PATCH' ? 'PATCH' : 'PUT',
    body,
    signal: opts?.signal,
  });
}

async function deleteFinanceTransaction(id: string, q: string, signal?: AbortSignal): Promise<void> {
  const enc = encodeURIComponent(id);
  await apiRequest(`${APP_API_PREFIX}/pages/finance/transactions/${enc}${q}`, {
    method: 'DELETE',
    signal,
  });
}

export { createFinanceTransaction, updateFinanceTransaction, deleteFinanceTransaction };
