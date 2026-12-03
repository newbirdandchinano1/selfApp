import {
  readLocalRowForWrite,
  requireLocalRowForWrite,
} from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { sortByUpdatedDesc } from '@/lib/api-read-helpers';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { getDatabase } from '../../database.native';
import type { CreateHabitInput, HabitRow, UpdateHabitInput } from './habit.types';

function sqlLocalNow(): string {
  return formatTaskAuditDatetimeLocal();
}

async function readLocalHabitsVisible(): Promise<HabitRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<HabitRow>(
    `SELECT * FROM habits WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

export async function createHabit(input: CreateHabitInput) {
  const existing = await readLocalRowForWrite<HabitRow>('habits', input.id);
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
    context: input.context,
    name: input.name,
    tag: input.tag ?? null,
    icon: input.icon,
    tone: input.tone ?? null,
    note: input.note ?? null,
    extra_data: input.extra_data ?? null,
    created_at: nowLocal,
    updated_at: nowLocal,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('habits', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('habits', input.id, payload);
    }
    assertCrudRowPersisted(serverRow, '习惯');
    await hydrateLocalFromServerRow('habits', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('习惯', e);
  }
  invalidateInflightApiTableFetch('habits');
}

export async function getHabitById(id: string) {
  const db = await getDatabase();
  if (!db) return null;
  const row = await db.getFirstAsync<HabitRow>(
    `SELECT * FROM habits WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [id],
  );
  return row ?? null;
}

/** 习惯列表：仅读本地 SQLite，禁止 `/api/data/habits` 全表 */
export async function getHabits() {
  const rows = await readLocalHabitsVisible();
  return sortByUpdatedDesc(rows);
}

export async function getHabitsByContext(context: string) {
  const rows = await readLocalHabitsVisible();
  return sortByUpdatedDesc(rows.filter((r) => r.context === context));
}

export async function updateHabit(id: string, input: UpdateHabitInput) {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法保存习惯');
  }
  const current = await requireLocalRowForWrite<HabitRow>('habits', id, '习惯');
  const nowLocal = sqlLocalNow();
  const next = {
    context: input.context ?? current.context,
    name: input.name ?? current.name,
    tag: input.tag !== undefined ? input.tag : current.tag,
    icon: input.icon ?? current.icon,
    tone: input.tone !== undefined ? input.tone : current.tone,
    note: input.note !== undefined ? input.note : current.note,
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
  }>(`SELECT server_rev, sync_status FROM habits WHERE id = ? LIMIT 1`, [id]);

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
        serverRow = await apiCreateRecord<Record<string, unknown>>('habits', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habits', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habits', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('habits', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '习惯');
    await hydrateLocalFromServerRow('habits', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('习惯', e);
  }
  invalidateInflightApiTableFetch('habits');
}

export async function deleteHabit(id: string) {
  const current = await requireLocalRowForWrite<HabitRow>('habits', id, '习惯');
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法删除习惯');
  }

  if (current.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();

      // 先删打卡行（通用 CRUD 无级联）
      let checkIns: { id: string; sync_status: string | null }[] = [];
      try {
        checkIns =
          (await db.getAllAsync<{ id: string; sync_status: string | null }>(
            `SELECT id, sync_status FROM habit_check_ins WHERE habit_id = ?`,
            [id],
          )) ?? [];
      } catch {
        /* 旧库尚无 habit_check_ins 表 */
      }
      for (const row of checkIns) {
        if (row.sync_status === 'pending_create') continue;
        try {
          await apiDeleteRecord('habit_check_ins', row.id);
        } catch (e) {
          if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
          throw e;
        }
      }

      try {
        await softDeleteTagLinksSafe(id);
      } catch {
        /* 标签失败不阻断习惯删除主路径 */
      }

      try {
        await apiDeleteRecord('habits', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('习惯删除', e);
    }
  } else {
    try {
      await softDeleteTagLinksSafe(id);
    } catch {
      /* ignore */
    }
  }

  try {
    await db.runAsync(`DELETE FROM habit_check_ins WHERE habit_id = ?`, [id]);
  } catch {
    /* 旧库尚无 habit_check_ins 表 */
  }
  await db.runAsync(`DELETE FROM habits WHERE id = ?`, [id]);
  invalidateInflightApiTableFetch('habits');
  invalidateInflightApiTableFetch('habit_check_ins');
}

async function softDeleteTagLinksSafe(habitId: string): Promise<void> {
  const { softDeleteTagLinksForEntity } = await import('@/lib/repositories/tags/tag');
  await softDeleteTagLinksForEntity('habit', habitId);
}
