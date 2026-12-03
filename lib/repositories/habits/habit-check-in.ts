import { makeCompositeEntityId } from '@/lib/entity-id';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { isYmdInRange } from '@/lib/api-read-helpers';
import { ymdPrefix } from '@/lib/date';
import { getDatabase } from '../../database.native';
import { getLogicalLocalYmd, loadTasksDayBoundary } from '@/lib/tasks/tasks-logical-day';

/** 打卡行 id：用 habitId 摘要避免 hci_{完整habitId}_{日期} 超过 MySQL VARCHAR(36) */
export function habitCheckInRowId(habitId: string, recordDateYmd: string): string {
  return makeCompositeEntityId('hci_', habitId, recordDateYmd.replace(/-/g, ''));
}

function notifyHabitsTodayWidget(): void {
}

/** @deprecated P4.3：打卡已 API-first；脏表推送退役，此 helper 为 no-op */
export async function pushHabitCheckInChangesToApi(_opts?: { awaitSync?: boolean }): Promise<void> {
  // no-op
}

/** 打卡前确保习惯已在服务端（外键）；pending 时单条 server-first，禁止整表 flush */
async function ensureHabitOnServerForCheckIn(habitId: string): Promise<void> {
  const { readLocalRowForWrite, ensureLocalRowPresent } = await import('@/lib/api-local-row');
  const local = await readLocalRowForWrite<Record<string, unknown>>('habits', habitId);
  if (!local) {
    const ok = await ensureLocalRowPresent('habits', habitId);
    if (!ok) {
      throw new Error('习惯尚未同步到服务器，无法打卡。请返回列表刷新后重试。');
    }
    return;
  }
  const status = String(local.sync_status ?? '');
  if (status !== 'pending_create' && status !== 'pending_update') return;

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    ApiRequestError,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  try {
    await ensureApiLoggedIn();
    const payload = attachPushOccFields({
      id: local.id,
      context: local.context,
      name: local.name,
      tag: local.tag ?? null,
      icon: local.icon,
      tone: local.tone ?? null,
      note: local.note ?? null,
      extra_data: local.extra_data ?? null,
      created_at: local.created_at,
      updated_at: local.updated_at,
      expected_rev: local.server_rev ?? 0,
    });
    delete payload.sync_status;

    let serverRow: Record<string, unknown>;
    if (status === 'pending_create') {
      try {
        serverRow = await apiCreateRecord<Record<string, unknown>>('habits', payload);
      } catch (createErr) {
        if (!isDuplicateRecordApiError(createErr)) throw createErr;
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habits', habitId, payload);
      }
    } else {
      try {
        serverRow = await apiUpdateRecord<Record<string, unknown>>('habits', habitId, payload);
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
}

async function persistHabitCheckInOnServer(params: {
  id: string;
  habitId: string;
  recordDateYmd: string;
  count: number;
  preferUpdate: boolean;
  expectedRev?: number | null;
  createdAt?: string | null;
}): Promise<Record<string, unknown>> {
  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    ApiRequestError,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  await ensureApiLoggedIn();
  const { formatWallClockDatetimeLocal } = await import('@/lib/api-mysql-datetime');
  const now = formatWallClockDatetimeLocal(new Date());
  const payload = attachPushOccFields({
    id: params.id,
    habit_id: params.habitId,
    record_date: params.recordDateYmd,
    count: params.count,
    created_at: params.createdAt || now,
    updated_at: now,
    expected_rev: params.expectedRev ?? 0,
  });
  delete payload.sync_status;

  try {
    if (params.preferUpdate) {
      try {
        const updated = await apiUpdateRecord<Record<string, unknown>>(
          'habit_check_ins',
          params.id,
          payload,
        );
        return assertCrudRowPersisted(updated, '打卡');
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
      }
    }
    try {
      const created = await apiCreateRecord<Record<string, unknown>>('habit_check_ins', payload);
      return assertCrudRowPersisted(created, '打卡');
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      const updated = await apiUpdateRecord<Record<string, unknown>>(
        'habit_check_ins',
        params.id,
        payload,
      );
      return assertCrudRowPersisted(updated, '打卡');
    }
  } catch (e) {
    throw formatServerFirstWriteError('打卡', e);
  }
}

async function loadActiveHabitIds(): Promise<Set<string>> {
  const db = await getDatabase();
  if (!db) return new Set();
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM habits WHERE sync_status != 'pending_delete'`,
  );
  return new Set((rows ?? []).map((h) => h.id));
}

/** 仅读本地 SQLite，禁止 `/api/data/habit_check_ins` 全表 */
async function loadActiveCheckIns(): Promise<
  { habit_id: string; record_date: string; count: number }[]
> {
  const db = await getDatabase();
  if (!db) return [];
  const [habitIds, checkIns] = await Promise.all([
    loadActiveHabitIds(),
    db.getAllAsync<{ habit_id: string; record_date: string; count: number }>(
      `SELECT habit_id, record_date, count FROM habit_check_ins WHERE sync_status != 'pending_delete'`,
    ),
  ]);
  return (checkIns ?? [])
    .filter((c) => habitIds.has(c.habit_id) && (c.count ?? 0) >= 0)
    .map((c) => ({
      ...c,
      record_date: ymdPrefix(String(c.record_date ?? '')) ?? String(c.record_date ?? '').trim(),
    }))
    .filter((c) => Boolean(c.record_date));
}

/** 本地 SQLite 中该习惯的打卡次数（pending 覆盖 synced；pending_delete 视为无记录） */
async function readLocalCheckInsForHabit(habitId: string): Promise<Record<string, number>> {
  const db = await getDatabase();
  if (!db) return {};
  const rows = await db.getAllAsync<{ record_date: string; count: number; sync_status: string }>(
    `SELECT record_date, count, sync_status FROM habit_check_ins WHERE habit_id = ?`,
    [habitId],
  );
  const out: Record<string, number> = {};
  const deletedDates = new Set<string>();
  for (const r of rows) {
    const ymd = ymdPrefix(String(r.record_date ?? '')) ?? String(r.record_date ?? '').trim();
    if (!ymd) continue;
    if (r.sync_status === 'pending_delete') {
      if (!Object.prototype.hasOwnProperty.call(out, ymd)) {
        deletedDates.add(ymd);
      }
      continue;
    }
    deletedDates.delete(ymd);
    const count = Math.max(0, Math.floor(Number(r.count) || 0));
    const prev = out[ymd];
    // 同日重复行取较大 count，避免 sync 对齐期间读到旧行把次数打回 1
    out[ymd] = prev == null ? count : Math.max(prev, count);
  }
  for (const ymd of deletedDates) {
    delete out[ymd];
  }
  return out;
}

/** 当前习惯所有有效打卡日 → YYYY-MM-DD → 次数（仅本地，不打打卡全表 List） */
export async function getCheckInsMapByHabitId(habitId: string): Promise<Record<string, number>> {
  return readLocalCheckInsForHabit(habitId);
}

export type HabitCheckInMetaRow = {
  record_date: string;
  count: number;
  created_at: string;
  updated_at: string;
  /** 写入日晚于记录日 → 视为补卡 */
  isMakeup: boolean;
};

/** 习惯打卡行元数据（含补卡判定），按 record_date 降序 */
export async function listHabitCheckInMetaByHabitId(habitId: string): Promise<HabitCheckInMetaRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<{
    record_date: string;
    count: number;
    created_at: string;
    updated_at: string;
    sync_status: string;
  }>(
    `SELECT record_date, count, created_at, updated_at, sync_status
       FROM habit_check_ins WHERE habit_id = ?
       ORDER BY record_date DESC`,
    [habitId],
  );
  const byDate = new Map<string, HabitCheckInMetaRow>();
  for (const r of rows ?? []) {
    if (r.sync_status === 'pending_delete') continue;
    const ymd = ymdPrefix(String(r.record_date ?? '')) ?? String(r.record_date ?? '').trim();
    if (!ymd) continue;
    const count = Math.max(0, Math.floor(Number(r.count) || 0));
    const createdYmd = ymdPrefix(String(r.created_at ?? '')) ?? '';
    const updatedYmd = ymdPrefix(String(r.updated_at ?? '')) ?? '';
    const writeYmd = updatedYmd || createdYmd;
    const isMakeup = Boolean(writeYmd && writeYmd > ymd);
    const prev = byDate.get(ymd);
    if (!prev || count >= prev.count) {
      byDate.set(ymd, {
        record_date: ymd,
        count,
        created_at: String(r.created_at ?? ''),
        updated_at: String(r.updated_at ?? ''),
        isMakeup: prev ? prev.isMakeup || isMakeup : isMakeup,
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => b.record_date.localeCompare(a.record_date));
}

/**
 * 写入某日次数：先打后端，成功后再灌本地。
 * count<=0 时先 DELETE 后端再清本地（未上云的 pending 行只清本地）。
 * `keepZeroRecord` 为 true 时写入 count=0（戒除习惯「保持戒除」确认）。
 */
export async function upsertHabitDayCount(
  habitId: string,
  recordDateYmd: string,
  count: number,
  opts?: { keepZeroRecord?: boolean },
): Promise<void> {
  const db = await getDatabase();
  if (!db) {
    throw new Error('本地数据库不可用，无法保存打卡');
  }

  await ensureHabitOnServerForCheckIn(habitId);

  const existingRows = await db.getAllAsync<{
    id: string;
    sync_status: string;
    count: number;
    server_rev?: number | null;
    created_at?: string | null;
  }>(
    `SELECT id, sync_status, count, server_rev, created_at
       FROM habit_check_ins WHERE habit_id = ? AND record_date = ?`,
    [habitId, recordDateYmd],
  );

  if (count <= 0 && !opts?.keepZeroRecord) {
    if (!existingRows?.length) return;
    const { ensureApiLoggedIn, apiDeleteRecord, ApiRequestError } = await import('@/lib/api-client');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    await ensureApiLoggedIn();
    for (const existing of existingRows) {
      const neverSynced = existing.sync_status === 'pending_create';
      if (!neverSynced) {
        try {
          await apiDeleteRecord('habit_check_ins', existing.id, {
            expectedRev: Number(existing.server_rev ?? 0) || null,
          });
        } catch (e) {
          if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
            throw formatServerFirstWriteError('打卡', e);
          }
        }
      }
      await db.runAsync(`DELETE FROM habit_check_ins WHERE id = ?`, [existing.id]);
    }
    invalidateInflightApiTableFetch('habit_check_ins');
    notifyHabitsTodayWidget();
    return;
  }

  const activeRows = (existingRows ?? []).filter((r) => r.sync_status !== 'pending_delete');
  const deletedRows = (existingRows ?? []).filter((r) => r.sync_status === 'pending_delete');
  const keep =
    activeRows.slice().sort(
      (a, b) =>
        Math.max(0, Math.floor(Number(b.count) || 0)) -
        Math.max(0, Math.floor(Number(a.count) || 0)),
    )[0] ?? deletedRows[0];

  const id = keep?.id ?? habitCheckInRowId(habitId, recordDateYmd);
  const preferUpdate = Boolean(
    keep &&
      keep.sync_status !== 'pending_create' &&
      (Number(keep.server_rev ?? 0) > 0 || keep.sync_status === 'synced' || keep.sync_status === 'pending_update'),
  );

  const { hydrateLocalFromServerRow } = await import('@/lib/api/server-first-write');
  const serverRow = await persistHabitCheckInOnServer({
    id,
    habitId,
    recordDateYmd,
    count,
    preferUpdate,
    expectedRev: Number(keep?.server_rev ?? 0) || 0,
    createdAt: keep?.created_at ?? null,
  });
  await hydrateLocalFromServerRow('habit_check_ins', serverRow);

  // 清同日多余本地行，避免读到旧 count
  for (const extra of [...activeRows, ...deletedRows].filter((r) => r.id !== id)) {
    await db.runAsync(`DELETE FROM habit_check_ins WHERE id = ?`, [extra.id]);
  }

  invalidateInflightApiTableFetch('habit_check_ins');
  notifyHabitsTodayWidget();
}

/**
 * 戒除习惯：确认当日保持戒除（写入 count=0 记录）。
 * @returns 是否新建立有效记录（原先无有效打卡时为 true，供发奖幂等）
 */
export async function confirmBreakHabitDayClean(
  habitId: string,
  recordDateYmd: string,
): Promise<boolean> {
  const hadActive = await hasHabitCheckInRecordForDay(habitId, recordDateYmd);
  await upsertHabitDayCount(habitId, recordDateYmd, 0, { keepZeroRecord: true });
  return !hadActive;
}

/** 指定日是否有打卡记录（含 count=0 的戒除确认） */
export async function hasHabitCheckInRecordForDay(habitId: string, recordDateYmd: string): Promise<boolean> {
  const map = await getCheckInsMapByHabitId(habitId);
  return Object.prototype.hasOwnProperty.call(map, recordDateYmd);
}

/** 批量查询指定逻辑日各习惯是否有打卡记录（仅本地当日行） */
export async function getHabitDayRecordFlagsForYmd(recordDateYmd: string): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>();
  const db = await getDatabase();
  if (!db) return map;
  const rows = await db.getAllAsync<{ habit_id: string; sync_status: string }>(
    `SELECT habit_id, sync_status FROM habit_check_ins WHERE record_date = ?`,
    [recordDateYmd],
  );
  for (const r of rows ?? []) {
    if (r.sync_status === 'pending_delete') {
      // 若同日另有有效行，不因 pending_delete 清掉 flag
      if (!map.has(r.habit_id)) map.set(r.habit_id, false);
    } else {
      map.set(r.habit_id, true);
    }
  }
  for (const [habitId, flag] of [...map.entries()]) {
    if (!flag) map.delete(habitId);
  }
  return map;
}

export type IncrementTodayHabitCheckInResult = {
  nextCount: number;
  /** 本次调用是否实际增加了次数（未触顶时为 true） */
  increased: boolean;
};

/** 本地「今天」该习惯打卡次数 +1；若传入 maxDaily 则不超过当日上限 */
export async function incrementTodayHabitCheckIn(
  habitId: string,
  maxDaily: number | null
): Promise<IncrementTodayHabitCheckInResult> {
  const boundary = await loadTasksDayBoundary();
  const today = getLogicalLocalYmd(new Date(), boundary);
  const cur = await getHabitCheckInDbCountForDay(habitId, today);
  if (maxDaily !== null && cur >= maxDaily) return { nextCount: cur, increased: false };
  const next = cur + 1;
  await upsertHabitDayCount(habitId, today, next);
  return { nextCount: next, increased: true };
}

/** 指定 `recordDateYmd`（YYYY-MM-DD）当日次数 +1；若传入 `maxDaily` 则不超过当日上限 */
export async function incrementHabitCheckInForDay(
  habitId: string,
  recordDateYmd: string,
  maxDaily: number | null
): Promise<IncrementTodayHabitCheckInResult> {
  const cur = await getHabitCheckInDbCountForDay(habitId, recordDateYmd);
  if (maxDaily !== null && cur >= maxDaily) return { nextCount: cur, increased: false };
  const next = cur + 1;
  await upsertHabitDayCount(habitId, recordDateYmd, next);
  return { nextCount: next, increased: true };
}

/** 仅数据库中该日有效打卡次数（不含 extra_data 旧字段合并）；重复行取最大有效 count */
export async function getHabitCheckInDbCountForDay(habitId: string, recordDateYmd: string): Promise<number> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ count: number; sync_status: string }>(
    `SELECT count, sync_status FROM habit_check_ins WHERE habit_id = ? AND record_date = ?`,
    [habitId, recordDateYmd]
  );
  let max = 0;
  let hasActive = false;
  for (const r of rows ?? []) {
    if (r.sync_status === 'pending_delete') continue;
    hasActive = true;
    max = Math.max(max, Math.max(0, Math.floor(Number(r.count) || 0)));
  }
  return hasActive ? max : 0;
}

/** 指定日次数 -1；戒除习惯减至 0 时清除记录（回到待确认）。返回新的当日合计次数 */
export async function decrementHabitCheckInForDay(
  habitId: string,
  recordDateYmd: string,
  opts?: { breakHabit?: boolean },
): Promise<number> {
  const hasRecord = await hasHabitCheckInRecordForDay(habitId, recordDateYmd);
  if (!hasRecord) return 0;
  const cur = await getHabitCheckInDbCountForDay(habitId, recordDateYmd);
  if (cur <= 0) {
    await upsertHabitDayCount(habitId, recordDateYmd, 0);
    return 0;
  }
  const next = cur - 1;
  if (opts?.breakHabit && next <= 0) {
    await upsertHabitDayCount(habitId, recordDateYmd, 0);
    return 0;
  }
  await upsertHabitDayCount(habitId, recordDateYmd, next);
  return next;
}

/** 本地「今天」该习惯打卡次数 -1，返回新的当日合计次数 */
export async function decrementTodayHabitCheckIn(
  habitId: string,
  opts?: { breakHabit?: boolean },
): Promise<number> {
  const boundary = await loadTasksDayBoundary();
  const today = getLogicalLocalYmd(new Date(), boundary);
  return decrementHabitCheckInForDay(habitId, today, opts);
}

export type HabitCheckInListStat = {
  habitId: string;
  /** 有记录的天数（count>=1） */
  achievedDays: number;
  /** 本地「今天」该习惯合计次数 */
  todayCount: number;
};

/** 一次读取打卡表，同时构建列表页所需的 maps 与 stats */
export async function loadHabitCheckInPageData(): Promise<{
  checkInsMaps: Map<string, Record<string, number>>;
  checkStats: Map<string, HabitCheckInListStat>;
}> {
  const boundary = await loadTasksDayBoundary();
  const today = getLogicalLocalYmd(new Date(), boundary);
  const checkIns = await loadActiveCheckIns();
  const checkInsMaps = new Map<string, Record<string, number>>();
  const checkStats = new Map<string, HabitCheckInListStat>();

  for (const r of checkIns) {
    const count = Math.max(0, Math.floor(Number(r.count) || 0));
    const prevMap = checkInsMaps.get(r.habit_id) ?? {};
    const prevDay = prevMap[r.record_date];
    const isNewDay = prevDay == null;
    prevMap[r.record_date] = prevDay == null ? count : Math.max(prevDay, count);
    checkInsMaps.set(r.habit_id, prevMap);

    const prevStat = checkStats.get(r.habit_id);
    if (prevStat) {
      if (isNewDay) prevStat.achievedDays += 1;
    } else {
      checkStats.set(r.habit_id, { habitId: r.habit_id, achievedDays: 1, todayCount: 0 });
    }
    if (r.record_date === today) {
      const stat = checkStats.get(r.habit_id)!;
      stat.todayCount = Math.max(stat.todayCount, count);
    }
  }

  return { checkInsMaps, checkStats };
}

/** 各习惯在指定逻辑日的打卡次数（仅本地当日行） */
export async function getTodayHabitCountsMap(logicalTodayYmd?: string): Promise<Map<string, number>> {
  const boundary = await loadTasksDayBoundary();
  const today = logicalTodayYmd ?? getLogicalLocalYmd(new Date(), boundary);
  const map = new Map<string, number>();
  const deletedOnly = new Set<string>();
  const db = await getDatabase();
  if (!db) return map;
  const rows = await db.getAllAsync<{ habit_id: string; count: number; sync_status: string }>(
    `SELECT habit_id, count, sync_status FROM habit_check_ins WHERE record_date = ?`,
    [today],
  );
  for (const r of rows ?? []) {
    // 本地刚撤销、尚未推完删除时，按 0 次处理，避免任务页重拉仍信服务端旧完成态
    if (r.sync_status === 'pending_delete') {
      if (!map.has(r.habit_id)) deletedOnly.add(r.habit_id);
      continue;
    }
    deletedOnly.delete(r.habit_id);
    const count = Math.max(0, Math.floor(Number(r.count) || 0));
    const prev = map.get(r.habit_id);
    // 同日重复行取较大 count，避免 sync 对齐期间读到旧行
    map.set(r.habit_id, prev == null ? count : Math.max(prev, count));
  }
  for (const habitId of deletedOnly) {
    if (!map.has(habitId)) map.set(habitId, 0);
  }
  return map;
}

/** 批量加载各习惯打卡记录（YMD → 次数） */
export async function getAllHabitCheckInsMaps(): Promise<Map<string, Record<string, number>>> {
  const { checkInsMaps } = await loadHabitCheckInPageData();
  return checkInsMaps;
}

/** 列表页批量统计：累计打卡天数、今日次数 */
export async function getHabitCheckInListStats(): Promise<Map<string, HabitCheckInListStat>> {
  const { checkStats } = await loadHabitCheckInPageData();
  return checkStats;
}

/**
 * 区间内「活跃习惯数 + 打卡次数合计」（count>0 计入）。
 * 供 profile-hub 本周节奏；底层复用 range 查询。
 */
export async function getHabitCheckInWeekMeta(
  startYmd: string,
  endYmd: string,
): Promise<{ checkIns: number; habits: number }> {
  const habitIds = await loadActiveHabitIds();
  if (habitIds.size === 0) return { checkIns: 0, habits: 0 };
  const byDay = await getHabitCheckInCountsByDateRange(startYmd, endYmd, { habitIds });
  let checkIns = 0;
  for (const dayMap of byDay.values()) {
    for (const count of dayMap.values()) {
      if (count > 0) checkIns += count;
    }
  }
  return { checkIns, habits: habitIds.size };
}

/** 日期区间内各习惯每日打卡次数（仅本地，禁止打卡全表 List） */
export async function getHabitCheckInCountsByDateRange(
  startYmd: string,
  endYmd: string,
  opts?: { habitIds?: Set<string> },
): Promise<Map<string, Map<string, number>>> {
  const habitIds = opts?.habitIds ?? (await loadActiveHabitIds());
  const out = new Map<string, Map<string, number>>();
  const db = await getDatabase();
  if (!db) return out;
  const checkIns = await db.getAllAsync<{
    habit_id: string;
    record_date: string;
    count: number;
    sync_status: string;
  }>(
    `SELECT habit_id, record_date, count, sync_status FROM habit_check_ins
      WHERE record_date >= ? AND record_date <= ?`,
    [startYmd, endYmd],
  );
  for (const r of checkIns ?? []) {
    if (r.sync_status === 'pending_delete') continue;
    const count = Math.max(0, Math.floor(Number(r.count) || 0));
    if (!habitIds.has(r.habit_id) || count < 0) continue;
    if (!isYmdInRange(r.record_date, startYmd, endYmd)) continue;
    let day = out.get(r.record_date);
    if (!day) {
      day = new Map();
      out.set(r.record_date, day);
    }
    const prev = day.get(r.habit_id);
    day.set(r.habit_id, prev == null ? count : Math.max(prev, count));
  }
  return out;
}
