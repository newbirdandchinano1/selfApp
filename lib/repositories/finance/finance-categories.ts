/**
 * 财务流水分类 CRUD（3.C.1）
 * 对外仍经 `@/lib/repositories/finance/finance` 再导出。
 */

import { ensureLocalRowForWrite } from '@/lib/api-local-row';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { getDatabase } from '../../database.native';
import type {
  CreateFinanceFlowCategoryInput,
  FinanceFlowCategoryRow,
  UpdateFinanceFlowCategoryInput,
} from './finance.types';

export async function createFinanceFlowCategory(input: CreateFinanceFlowCategoryInput) {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO finance_flow_categories (
      id, name, parent_id, sort_order, is_builtin, created_at, updated_at, sync_status, extra_data
    ) VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'), 'pending_create', ?)`,
    [
      input.id,
      input.name,
      input.parent_id ?? null,
      input.sort_order ?? 1000,
      input.is_builtin ?? 0,
      input.extra_data ?? null,
    ]
  );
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
  const current = await ensureLocalRowForWrite<FinanceFlowCategoryRow>('finance_flow_categories', id);
  if (!current) return;

  await db.runAsync(
    `UPDATE finance_flow_categories
     SET name = ?, parent_id = ?, sort_order = ?, is_builtin = ?, extra_data = ?,
         updated_at = datetime('now'),
         sync_status = CASE WHEN sync_status = 'synced' THEN 'pending_update' ELSE sync_status END
     WHERE id = ?`,
    [
      input.name ?? current.name,
      input.parent_id ?? current.parent_id,
      input.sort_order ?? current.sort_order,
      input.is_builtin ?? current.is_builtin,
      input.extra_data ?? current.extra_data,
      id,
    ]
  );
}

export async function deleteFinanceFlowCategory(id: string) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE finance_flow_categories
     SET updated_at = datetime('now'), sync_status = 'pending_delete'
     WHERE id = ?`,
    [id]
  );
}
