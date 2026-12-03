import { invalidateInflightApiTableFetch, readApiTable } from '@/lib/api-read';
import { sortBySortOrderAsc } from '@/lib/api-read-helpers';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { getDatabase } from '../../database.native';
import type { HabitContextRow } from './habit-context.types';
import { updateHabit } from './habit';

function sqlLocalNow(): string {
  return formatTaskAuditDatetimeLocal();
}

export async function getHabitContexts() {
  const rows = await readApiTable<HabitContextRow>('habit_contexts', { serverFallback: true });
  return sortBySortOrderAsc(rows);
}

export async function createHabitContext(name: string) {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法保存情境');
  }
  const trimmed = name.trim();
  if (!trimmed) throw new Error('情境名称不能为空');

  const existing = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM habit_contexts WHERE name = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [trimmed],
  );
  if (existing) throw new Error('该情境已存在');

  const maxRow = await db.getFirstAsync<{ max_sort: number | null }>(
    `SELECT MAX(COALESCE(sort_order, 1000)) AS max_sort FROM habit_contexts`,
  );
  const nextSort = (maxRow?.max_sort ?? 1000) + 10;
  const id = trimmed;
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

  const tombstone = await db.getFirstAsync<{ id: string; sync_status: string | null }>(
    `SELECT id, sync_status FROM habit_contexts WHERE id = ? LIMIT 1`,
    [id],
  );

  const payload = attachPushOccFields({
    id,
    name: trimmed,
    sort_order: nextSort,
    is_builtin: 0,
    extra_data: null,
    created_at: nowLocal,
    updated_at: nowLocal,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    if (tombstone) {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habit_contexts', id, payload);
      } catch (updateErr) {
        const { ApiRequestError } = await import('@/lib/api-client');
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('habit_contexts', payload);
      }
    } else {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('habit_contexts', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habit_contexts', id, payload);
      }
    }
    assertCrudRowPersisted(serverRow, '习惯情境');
    await hydrateLocalFromServerRow('habit_contexts', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('习惯情境', e);
  }
  invalidateInflightApiTableFetch('habit_contexts');
}

/** 删除情境后，仍引用该名称的习惯归入该占位名（若接口无此情境，界面会以 legacy 名展示） */
const HABIT_CONTEXT_FALLBACK_NAME = '全天';

export async function deleteHabitContexts(ids: string[]) {
  if (ids.length === 0) return;
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法删除情境');
  }
  const placeholders = ids.map(() => '?').join(', ');

  const resolved =
    (await db.getAllAsync<{ id: string; name: string; sync_status: string | null }>(
      `SELECT id, name, sync_status FROM habit_contexts WHERE id IN (${placeholders})`,
      ids,
    )) ?? [];
  const names = Array.from(
    new Set(resolved.map((r) => r.name).filter((n): n is string => Boolean(n?.trim()))),
  );

  const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();

    if (names.length > 0) {
      const habits =
        (await db.getAllAsync<{ id: string }>(
          `SELECT id FROM habits
           WHERE context IN (${names.map(() => '?').join(', ')})
             AND sync_status != 'pending_delete'`,
          names,
        )) ?? [];
      for (const habit of habits) {
        await updateHabit(habit.id, { context: HABIT_CONTEXT_FALLBACK_NAME });
      }
    }

    for (const row of resolved) {
      if (row.sync_status !== 'pending_create') {
        try {
          await apiDeleteRecord('habit_contexts', row.id);
        } catch (e) {
          if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
          throw e;
        }
      }
      await db.runAsync(`DELETE FROM habit_contexts WHERE id = ?`, [row.id]);
    }
  } catch (e) {
    throw formatServerFirstWriteError('习惯情境删除', e);
  }

  invalidateInflightApiTableFetch('habit_contexts');
  invalidateInflightApiTableFetch('habits');
}

/** 改名：保持 id 稳定，并同步更新仍引用旧名的习惯 */
export async function renameHabitContext(id: string, newName: string) {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法重命名情境');
  }
  const trimmed = newName.trim();
  if (!trimmed) throw new Error('情境名称不能为空');

  const current = await db.getFirstAsync<{
    id: string;
    name: string;
    sort_order: number;
    is_builtin: number | null;
    extra_data: string | null;
    created_at: string;
    sync_status: string | null;
    server_rev?: number | null;
  }>(`SELECT * FROM habit_contexts WHERE id = ? LIMIT 1`, [id]);
  if (!current) throw new Error('情境不存在');
  if (current.name === trimmed) return;

  const clash = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM habit_contexts WHERE name = ? AND id != ? AND sync_status != 'pending_delete' LIMIT 1`,
    [trimmed, id],
  );
  if (clash) throw new Error('该情境已存在');

  const nowLocal = sqlLocalNow();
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

  const payload = attachPushOccFields({
    id,
    name: trimmed,
    sort_order: current.sort_order,
    is_builtin: current.is_builtin ?? 0,
    extra_data: current.extra_data,
    created_at: current.created_at,
    updated_at: nowLocal,
    expected_rev: Number(current.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = current.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('habit_contexts', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habit_contexts', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habit_contexts', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('habit_contexts', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '习惯情境');
    await hydrateLocalFromServerRow('habit_contexts', serverRow);

    const habits =
      (await db.getAllAsync<{ id: string }>(
        `SELECT id FROM habits WHERE context = ? AND sync_status != 'pending_delete'`,
        [current.name],
      )) ?? [];
    for (const habit of habits) {
      await updateHabit(habit.id, { context: trimmed });
    }
  } catch (e) {
    throw formatServerFirstWriteError('习惯情境改名', e);
  }

  invalidateInflightApiTableFetch('habit_contexts');
  invalidateInflightApiTableFetch('habits');
}

export async function updateHabitContextsSortOrder(contextIdsInOrder: string[]) {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法更新情境排序');
  }
  const GAP = 10;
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

  try {
    await ensureApiLoggedIn();
    for (let i = 0; i < contextIdsInOrder.length; i++) {
      const id = contextIdsInOrder[i];
      const current = await db.getFirstAsync<{
        id: string;
        name: string;
        sort_order: number;
        is_builtin: number | null;
        extra_data: string | null;
        created_at: string;
        sync_status: string | null;
        server_rev?: number | null;
      }>(`SELECT * FROM habit_contexts WHERE id = ? LIMIT 1`, [id]);
      if (!current) continue;

      const nowLocal = sqlLocalNow();
      const sortOrder = (i + 1) * GAP;
      const payload = attachPushOccFields({
        id,
        name: current.name,
        sort_order: sortOrder,
        is_builtin: current.is_builtin ?? 0,
        extra_data: current.extra_data,
        created_at: current.created_at,
        updated_at: nowLocal,
        expected_rev: Number(current.server_rev ?? 0) || 0,
      });
      delete payload.sync_status;

      let serverRow: Record<string, unknown>;
      const neverSynced = current.sync_status === 'pending_create';
      if (neverSynced) {
        try {
          serverRow = await apiCreateRecord<Record<string, unknown>>('habit_contexts', payload);
        } catch (createErr) {
          if (!isDuplicateRecordApiError(createErr)) throw createErr;
          serverRow = await apiUpdateRecord<Record<string, unknown>>(
            'habit_contexts',
            id,
            payload,
          );
        }
      } else {
        try {
          serverRow = await apiUpdateRecord<Record<string, unknown>>(
            'habit_contexts',
            id,
            payload,
          );
        } catch (updateErr) {
          if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
            throw updateErr;
          }
          serverRow = await apiCreateRecord<Record<string, unknown>>('habit_contexts', payload);
        }
      }
      assertCrudRowPersisted(serverRow, '习惯情境');
      await hydrateLocalFromServerRow('habit_contexts', serverRow);
    }
  } catch (e) {
    throw formatServerFirstWriteError('习惯情境排序', e);
  }

  invalidateInflightApiTableFetch('habit_contexts');
}
