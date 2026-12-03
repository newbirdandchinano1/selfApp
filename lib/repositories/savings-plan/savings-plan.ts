import {
  ensureLocalRowForWrite,
  readLocalRowForWrite,
  requireLocalRowForWrite,
} from '@/lib/api-local-row';
import { formatWallClockDatetimeLocal } from '@/lib/api-mysql-datetime';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { sortByUpdatedDesc } from '@/lib/api-read-helpers';
import { getDatabase } from '../../database.native';
import type { CreateSavingsPlanInput, SavingsPlanRow, UpdateSavingsPlanInput } from './savings-plan.types';

/** 目标金额整数最多 8 位（含），即 ≤ 99_999_999 */
export const SAVINGS_PLAN_MAX_TARGET_AMOUNT = 99_999_999;

function sqlLocalNow(): string {
  return formatWallClockDatetimeLocal();
}

function calendarDaysBetween(startIso: string, endIso: string) {
  const [ys, ms, ds] = startIso.split('-').map((x) => parseInt(x, 10));
  const [ye, me, de] = endIso.split('-').map((x) => parseInt(x, 10));
  if (!ys || !ms || !ds || !ye || !me || !de) return 0;
  const s = new Date(ys, ms - 1, ds).getTime();
  const e = new Date(ye, me - 1, de).getTime();
  return Math.round((e - s) / 86400000);
}

function assertSavingsPlanDatesAndTarget(start_date: string, end_date: string, target_amount: number) {
  if (end_date < start_date) {
    throw new Error('savings plan end_date must be >= start_date');
  }
  if (calendarDaysBetween(start_date, end_date) < 1) {
    throw new Error('savings plan date span must be at least 1 day');
  }
  if (target_amount < 0) {
    throw new Error('savings plan target_amount must be >= 0');
  }
  if (target_amount > SAVINGS_PLAN_MAX_TARGET_AMOUNT) {
    throw new Error('savings plan target_amount must not exceed 8 digits');
  }
}

async function readLocalSavingsPlansVisible(): Promise<SavingsPlanRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<SavingsPlanRow>(
    `SELECT * FROM savings_plans WHERE sync_status != 'pending_delete'`,
  );
  return rows ?? [];
}

export async function createSavingsPlan(input: CreateSavingsPlanInput) {
  const name = input.name.trim();
  if (!name) {
    throw new Error('savings plan name is required');
  }
  assertSavingsPlanDatesAndTarget(input.start_date, input.end_date, input.target_amount);

  const existing = await readLocalRowForWrite<SavingsPlanRow>('savings_plans', input.id);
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
    name,
    start_date: input.start_date,
    end_date: input.end_date,
    target_amount: input.target_amount,
    avatar_uri: input.avatar_uri ?? null,
    extra_data: input.extra_data ?? null,
    created_at: nowLocal,
    updated_at: nowLocal,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('savings_plans', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>('savings_plans', input.id, payload);
    }
    assertCrudRowPersisted(serverRow, '储蓄计划');
    await hydrateLocalFromServerRow('savings_plans', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('储蓄计划', e);
  }
  invalidateInflightApiTableFetch('savings_plans');
}

export async function getSavingsPlanById(id: string) {
  return ensureLocalRowForWrite<SavingsPlanRow>('savings_plans', id);
}

export async function getSavingsPlans() {
  const rows = await readLocalSavingsPlansVisible();
  return sortByUpdatedDesc(rows);
}

export async function updateSavingsPlan(id: string, input: UpdateSavingsPlanInput) {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法保存储蓄计划');
  }
  const current = await requireLocalRowForWrite<SavingsPlanRow>('savings_plans', id, '储蓄计划');

  const nextName = input.name !== undefined ? input.name.trim() : current.name;
  if (!nextName) {
    throw new Error('savings plan name is required');
  }

  const start = input.start_date ?? current.start_date;
  const end = input.end_date ?? current.end_date;
  const target = input.target_amount ?? current.target_amount;
  if (
    input.start_date !== undefined ||
    input.end_date !== undefined ||
    input.target_amount !== undefined
  ) {
    assertSavingsPlanDatesAndTarget(start, end, target);
  }

  const next = {
    name: nextName,
    start_date: start,
    end_date: end,
    target_amount: target,
    avatar_uri: input.avatar_uri !== undefined ? input.avatar_uri : current.avatar_uri,
    extra_data: input.extra_data !== undefined ? input.extra_data : current.extra_data,
  };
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

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM savings_plans WHERE id = ? LIMIT 1`, [id]);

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
        serverRow = await apiCreateRecord<Record<string, unknown>>('savings_plans', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('savings_plans', id, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('savings_plans', id, payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('savings_plans', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '储蓄计划');
    await hydrateLocalFromServerRow('savings_plans', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('储蓄计划', e);
  }
  invalidateInflightApiTableFetch('savings_plans');
}

export async function deleteSavingsPlan(id: string) {
  const current = await requireLocalRowForWrite<SavingsPlanRow>('savings_plans', id, '储蓄计划');
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法删除储蓄计划');
  }

  if (current.sync_status !== 'pending_create') {
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    try {
      await ensureApiLoggedIn();

      const deposits =
        (await db.getAllAsync<{ id: string; sync_status: string | null }>(
          `SELECT id, sync_status FROM savings_plan_deposits WHERE savings_plan_id = ?`,
          [id],
        )) ?? [];
      for (const row of deposits) {
        if (row.sync_status === 'pending_create') continue;
        try {
          await apiDeleteRecord('savings_plan_deposits', row.id);
        } catch (e) {
          if (e instanceof ApiRequestError && e.httpStatus === 404) continue;
          throw e;
        }
      }

      try {
        await apiDeleteRecord('savings_plans', id);
      } catch (e) {
        if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
          throw e;
        }
      }
    } catch (e) {
      throw formatServerFirstWriteError('储蓄计划删除', e);
    }
  }

  await db.runAsync(`DELETE FROM savings_plan_deposits WHERE savings_plan_id = ?`, [id]);
  await db.runAsync(`DELETE FROM savings_plans WHERE id = ?`, [id]);
  invalidateInflightApiTableFetch('savings_plans');
  invalidateInflightApiTableFetch('savings_plan_deposits');
}
