import { readApiRecord, readApiTable } from '@/lib/api-read';
import { sortByUpdatedDesc } from '@/lib/api-read-helpers';
import { deriveRestDaysFromWorkoutDays, parseUserWeekDaysJson } from '@/lib/home/user-workout-schedule';

import { getDatabase } from '../../database.native';
import type { UpdateDefaultUserInput, UserRow } from './user.types';

export { deriveRestDaysFromWorkoutDays } from '@/lib/home/user-workout-schedule';

function serializeWeekDays(days: string[]): string {
  return JSON.stringify(days);
}

/** ISO `YYYY-MM-DD`（按本地日历）；已满周岁岁数，无有效生日时为 0 */
export function computeAgeFromBirthdayIso(iso: string | null | undefined): number {
  if (iso == null || iso === '') return 0;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return 0;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return 0;
  const birth = new Date(y, mo - 1, d);
  if (Number.isNaN(birth.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

const userUpdateListeners = new Set<() => void>();

export function subscribeDefaultUserUpdates(listener: () => void) {
  userUpdateListeners.add(listener);
  return () => {
    userUpdateListeners.delete(listener);
  };
}

function notifyDefaultUserUpdated() {
  for (const listener of userUpdateListeners) {
    listener();
  }
}

async function readLocalDefaultUser(): Promise<UserRow | null> {
  const db = await getDatabase();
  if (!db) return null;
  const row = await db.getFirstAsync<UserRow>(
    `SELECT * FROM users WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    ['default'],
  );
  return row ?? null;
}

/** 本地尚无 default 用户时写入种子行（与 database 迁移一致） */
async function ensureLocalDefaultUserSeed(): Promise<UserRow> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR IGNORE INTO users (id, height, weight, age, created_at, updated_at) VALUES (?, 0, 0, 0, datetime("now"), datetime("now"))',
    ['default'],
  );
  await db.runAsync(
    `UPDATE users
     SET gender = COALESCE(NULLIF(gender, ''), '男'),
         lifestyle = COALESCE(NULLIF(lifestyle, ''), '长期静坐不运动'),
         goal = COALESCE(NULLIF(goal, ''), '无')
     WHERE id = ?`,
    ['default'],
  );
  const row = await readLocalDefaultUser();
  if (!row) throw new Error('无法初始化默认用户');
  return row;
}

export async function getDefaultUser() {
  let row: UserRow | null = null;
  try {
    row = await readApiRecord<UserRow>('users', 'default', { serverFallback: true });
  } catch (e) {
    if (__DEV__) console.warn('[user] REST 读取 default 用户失败，回退本地', e);
  }
  if (!row) {
    row = await readLocalDefaultUser();
  }
  if (!row) {
    try {
      const rows = await readApiTable<UserRow>('users', { serverFallback: true });
      row = rows.find((u) => u.id === 'default') ?? null;
    } catch {
      // ignore
    }
  }
  if (!row) {
    row = await ensureLocalDefaultUserSeed();
  }
  if (!row) return row;

  const withPortrait: UserRow = {
    ...row,
    persona_portrait:
      row.persona_portrait == null || row.persona_portrait === undefined
        ? null
        : String(row.persona_portrait),
  };

  if (!Object.prototype.hasOwnProperty.call(withPortrait, 'birthday')) {
    return withPortrait;
  }

  const computed = computeAgeFromBirthdayIso(withPortrait.birthday);
  if (withPortrait.age !== computed) {
    // 读路径本地修年龄：不翻 pending，避免打开资料页就造 Outbox 债
    const db = await getDatabase();
    const {
      beginCloudSqliteDirtyIgnoreBatch,
      endCloudSqliteDirtyIgnoreBatch,
    } = await import('@/lib/cloud-sql-dirty-track');
    beginCloudSqliteDirtyIgnoreBatch();
    try {
      await db.runAsync(
        `UPDATE users SET age = ?, updated_at = datetime('now') WHERE id = ?`,
        [computed, 'default'],
      );
    } finally {
      endCloudSqliteDirtyIgnoreBatch();
    }
    notifyDefaultUserUpdated();
    return { ...withPortrait, age: computed };
  }
  return withPortrait;
}

export async function updateDefaultUser(input: UpdateDefaultUserInput) {
  const db = await getDatabase();
  let columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(users)');
  let columnSet = new Set(columns.map((c) => c.name));
  const ensureUserColumn = async (
    column: 'gender' | 'lifestyle' | 'goal' | 'birthday' | 'workout_days' | 'rest_days' | 'persona_portrait',
    defaultValue?: string
  ) => {
    if (columnSet.has(column)) return;
    await db.execAsync(`ALTER TABLE users ADD COLUMN ${column} TEXT`);
    if (defaultValue !== undefined) {
      await db.runAsync(
        `UPDATE users
         SET ${column} = COALESCE(NULLIF(${column}, ''), ?)
         WHERE id = ?`,
        [defaultValue, 'default']
      );
    }
    columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(users)');
    columnSet = new Set(columns.map((c) => c.name));
  };
  await ensureUserColumn('gender', '男');
  await ensureUserColumn('lifestyle', '长期静坐不运动');
  await ensureUserColumn('goal', '无');
  await ensureUserColumn('workout_days', '[]');
  await ensureUserColumn('rest_days', '[]');
  await ensureUserColumn('birthday');
  await ensureUserColumn('persona_portrait');

  const current = (await readLocalDefaultUser()) ?? (await ensureLocalDefaultUserSeed());
  const computedAge = computeAgeFromBirthdayIso(input.birthday);
  const personaPortrait =
    input.persona_portrait == null ? null : String(input.persona_portrait).trim().slice(0, 500);
  const workoutJson = input.workout_days ?? '[]';
  const restJson = columnSet.has('rest_days')
    ? serializeWeekDays(deriveRestDaysFromWorkoutDays(parseUserWeekDaysJson(workoutJson)))
    : undefined;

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
  const { invalidateInflightApiTableFetch } = await import('@/lib/api-read');

  const localOcc = await db.getFirstAsync<{
    server_rev?: number | null;
    sync_status?: string | null;
  }>(`SELECT server_rev, sync_status FROM users WHERE id = ? LIMIT 1`, ['default']);

  const payload = attachPushOccFields({
    id: 'default',
    name: input.name,
    height: input.height,
    weight: input.weight,
    age: computedAge,
    avatar_uri: input.avatar_uri !== undefined ? (input.avatar_uri ?? null) : current.avatar_uri,
    persona_portrait: columnSet.has('persona_portrait')
      ? personaPortrait
      : (current.persona_portrait ?? null),
    gender: columnSet.has('gender') ? input.gender : (current.gender ?? null),
    lifestyle: columnSet.has('lifestyle') ? input.lifestyle : (current.lifestyle ?? null),
    goal: columnSet.has('goal') ? input.goal : (current.goal ?? null),
    workout_days: columnSet.has('workout_days') ? workoutJson : (current.workout_days ?? '[]'),
    rest_days: columnSet.has('rest_days')
      ? (restJson ?? current.rest_days ?? '[]')
      : (current.rest_days ?? null),
    birthday: columnSet.has('birthday') ? (input.birthday ?? null) : (current.birthday ?? null),
    created_at: current.created_at,
    updated_at: new Date().toISOString(),
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('users', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('users', 'default', payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('users', 'default', payload);
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await apiCreateRecord<Record<string, unknown>>('users', payload);
      }
    }
    assertCrudRowPersisted(serverRow, '个人资料');
    await hydrateLocalFromServerRow('users', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('个人资料', e);
  }
  invalidateInflightApiTableFetch('users');

  const weightNum = Number(input.weight);
  if (Number.isFinite(weightNum) && weightNum > 0) {
    try {
      const { localYmdFromDate, upsertWeightLog } = await import(
        '@/lib/repositories/health/weight-log'
      );
      await upsertWeightLog(localYmdFromDate(), weightNum);
    } catch (e) {
      if (__DEV__) console.warn('[users] upsert weight log failed', e);
    }
  }

  notifyDefaultUserUpdated();
}
