/**
 * 财务流水分类 CRUD（3.C.1）
 * 写路径：服务器优先（通用 `/api/app/data/finance_flow_categories` + hydrate）。
 * 对外仍经 `@/lib/repositories/finance/finance` 再导出。
 */

import {
  readLocalRowForWrite,
  requireLocalRowForWrite,
} from '@/lib/api-local-row';
import { formatWallClockDatetimeLocal } from '@/lib/api-mysql-datetime';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { getDatabase } from '../../database.native';
import type {
  CreateFinanceFlowCategoryInput,
  FinanceFlowCategoryRow,
  UpdateFinanceFlowCategoryInput,
} from './finance.types';

function sqlLocalNow(): string {
  return formatWallClockDatetimeLocal();
}

export async function createFinanceFlowCategory(input: CreateFinanceFlowCategoryInput) {
  const existing = await readLocalRowForWrite<FinanceFlowCategoryRow>(
    'finance_flow_categories',
    input.id,
  );
  if (existing) return;

  const nowLocal = sqlLocalNow();
  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id: input.id,
    name: input.name,
    parent_id: input.parent_id ?? null,
    sort_order: input.sort_order ?? 1000,
    is_builtin: input.is_builtin ?? 0,
    extra_data: input.extra_data ?? null,
    created_at: nowLocal,
    updated_at: nowLocal,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('finance_flow_categories', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>(
        'finance_flow_categories',
        input.id,
        payload,
      );
    }
    assertCrudRowPersisted(serverRow, '流水分类');
    await hydrateLocalFromServerRow('finance_flow_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('流水分类', e);
  }
  invalidateInflightApiTableFetch('finance_flow_categories');
}

export async function getFinanceFlowCategories(_opts?: { cacheOnly?: boolean }) {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<FinanceFlowCategoryRow>(
    `SELECT * FROM finance_flow_categories WHERE sync_status != 'pending_delete'`,
  );
  return sortBySortOrderAsc(rows ?? []);
}

export async function updateFinanceFlowCategory(id: string, input: UpdateFinanceFlowCategoryInput) {
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库不可用，无法保存流水分类');
  const current = await requireLocalRowForWrite<FinanceFlowCategoryRow>(
    'finance_flow_categories',
    id,
    '流水分类',
  );
  const nowLocal = sqlLocalNow();
  const next = {
    name: input.name ?? current.name,
    parent_id: input.parent_id !== undefined ? input.parent_id : current.parent_id,
    sort_order: input.sort_order ?? current.sort_order,
    is_builtin: input.is_builtin ?? current.is_builtin,
    extra_data: input.extra_data !== undefined ? input.extra_data : current.extra_data,
  };

  const {
    ensureApiLoggedIn,
    apiUpdateRecord,
    apiCreateRecord,
    isDuplicateRecordApiError,
    ApiRequestError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM finance_flow_categories WHERE id = ? LIMIT 1`, [id]);

  const payload = attachPushOccFields({
    id,
    ...next,
    created_at: current.created_at,
    updated_at: nowLocal,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('finance_flow_categories', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'finance_flow_categories',
          id,
          payload,
        );
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>(
          'finance_flow_categories',
          id,
          payload,
        );
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('finance_flow_categories', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '流水分类');
    await hydrateLocalFromServerRow('finance_flow_categories', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('流水分类', e);
  }
  invalidateInflightApiTableFetch('finance_flow_categories');
}

export async function deleteFinanceFlowCategory(id: string) {
  const current = await readLocalRowForWrite<FinanceFlowCategoryRow>('finance_flow_categories', id);
  if (!current) return;
  const db = await getDatabase();
  if (!db) throw new Error('本地数据库不可用，无法删除流水分类');

  if (current.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();
      try {
        await apiDeleteRecord('finance_flow_categories', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('流水分类删除', e);
    }
  }

  await db.runAsync(`DELETE FROM finance_flow_categories WHERE id = ?`, [id]);
  invalidateInflightApiTableFetch('finance_flow_categories');
}
