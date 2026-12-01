/**
 * 衣橱穿着周历 / 「我的」穿着补充（3.C.6）。
 */
import { addDaysToYmd, formatYmd, parseYmd } from '@/lib/date';
import { apiWardrobeWearWeek } from '@/lib/api/endpoints/wardrobe';
import { getDatabase } from '@/lib/database';
import { WARDROBE_DEFAULT_CLOSET_ID } from './wardrobe-normalize';

function asRecord(row: unknown): Record<string, unknown> {
  if (row && typeof row === 'object') return row as Record<string, unknown>;
  return {};
}

export type WardrobeWearDay = {
  ymd: string;
  worn: boolean;
};

/** 对齐 GET /wardrobe/wear/week；prevWornDays 用于「比上周」文案 */
export type WardrobeWearWeek = {
  closetId: string;
  anchor: string;
  weekStart: string;
  weekEnd: string;
  days: WardrobeWearDay[];
  wornDaysThisWeek: number;
  streakDays: number;
  prevWornDays: number;
};

/** 本地日历周一（与后端 mondayOf 一致，不用任务逻辑日） */
function mondayOfYmd(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return ymd;
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatYmd(d);
}

function emptyWearWeek(closetId: string, anchor: string): WardrobeWearWeek {
  const weekStart = mondayOfYmd(anchor);
  const days: WardrobeWearDay[] = Array.from({ length: 7 }, (_, i) => ({
    ymd: addDaysToYmd(weekStart, i),
    worn: false,
  }));
  return {
    closetId,
    anchor,
    weekStart,
    weekEnd: addDaysToYmd(weekStart, 6),
    days,
    wornDaysThisWeek: 0,
    streakDays: 0,
    prevWornDays: 0,
  };
}

export function parseWearWeekPayload(
  raw: Record<string, unknown> | null | undefined,
  fallbackClosetId: string,
  prevWornDays = 0,
): WardrobeWearWeek | null {
  if (!raw) return null;
  const anchor = String(raw.anchor ?? '').trim() || formatYmd(new Date());
  const closetId = String(raw.closet_id ?? fallbackClosetId).trim() || fallbackClosetId;
  const weekStart =
    String(raw.week_start ?? '').trim() || mondayOfYmd(anchor);
  const weekEnd = String(raw.week_end ?? '').trim() || addDaysToYmd(weekStart, 6);
  const rawDays = Array.isArray(raw.days) ? raw.days : [];
  const days: WardrobeWearDay[] = Array.from({ length: 7 }, (_, i) => {
    const row = rawDays[i] as Record<string, unknown> | undefined;
    const ymd =
      (row && String(row.ymd ?? '').trim()) || addDaysToYmd(weekStart, i);
    return { ymd, worn: Boolean(row?.worn) };
  });
  const wornDaysThisWeek = Number.isFinite(Number(raw.worn_days_this_week))
    ? Math.max(0, Math.floor(Number(raw.worn_days_this_week)))
    : days.filter((d) => d.worn).length;
  const streakDays = Number.isFinite(Number(raw.streak_days))
    ? Math.max(0, Math.floor(Number(raw.streak_days)))
    : 0;
  return {
    closetId,
    anchor,
    weekStart,
    weekEnd,
    days,
    wornDaysThisWeek,
    streakDays,
    prevWornDays,
  };
}

async function countWornDaysLocal(
  db: NonNullable<Awaited<ReturnType<typeof getDatabase>>>,
  closetId: string,
  startYmd: string,
  endYmd: string,
): Promise<number> {
  const rows =
    (await db.getAllAsync<{ worn_on: string }>(
      `SELECT DISTINCT worn_on FROM wardrobe_wear_logs
       WHERE closet_id = ?
         AND worn_on >= ? AND worn_on <= ?
         AND sync_status != 'pending_delete'`,
      [closetId, startYmd, endYmd],
    )) ?? [];
  return rows.length;
}

async function loadLocalWearWeek(
  closetId: string,
  anchorRaw?: string,
): Promise<WardrobeWearWeek> {
  const anchor = (anchorRaw ?? formatYmd(new Date())).trim() || formatYmd(new Date());
  const base = emptyWearWeek(closetId, anchor);
  const db = await getDatabase();
  if (!db) return base;

  const weekRows =
    (await db.getAllAsync<{ worn_on: string }>(
      `SELECT DISTINCT worn_on FROM wardrobe_wear_logs
       WHERE closet_id = ?
         AND worn_on >= ? AND worn_on <= ?
         AND sync_status != 'pending_delete'`,
      [closetId, base.weekStart, base.weekEnd],
    )) ?? [];
  const wornSet = new Set(weekRows.map((r) => String(r.worn_on).slice(0, 10)));
  const days = base.days.map((d) => ({ ...d, worn: wornSet.has(d.ymd) }));
  const wornDaysThisWeek = days.filter((d) => d.worn).length;

  const prevStart = addDaysToYmd(base.weekStart, -7);
  const prevEnd = addDaysToYmd(base.weekStart, -1);
  const prevWornDays = await countWornDaysLocal(db, closetId, prevStart, prevEnd);

  const today = formatYmd(new Date());
  let streakDays = 0;
  let cursor = today;
  for (let i = 0; i < 400; i += 1) {
    const hit = await db.getFirstAsync<{ ok: number }>(
      `SELECT 1 AS ok FROM wardrobe_wear_logs
       WHERE closet_id = ? AND worn_on = ? AND sync_status != 'pending_delete'
       LIMIT 1`,
      [closetId, cursor],
    );
    if (!hit) break;
    streakDays += 1;
    cursor = addDaysToYmd(cursor, -1);
  }

  return {
    ...base,
    days,
    wornDaysThisWeek,
    streakDays,
    prevWornDays,
  };
}

export type WardrobeMineWearExtras = {
  /** 本月有穿着日志的不重复单品数 */
  wornThisMonth: number;
  /** 近 8 日每日穿着日志条数（旧→新），供迷你柱图 */
  sparkDayCounts: number[];
};

/** 「我的」页穿着补充：本月穿过件数 + 近 8 日柱图，读本地 wear_logs */
export async function loadWardrobeMineWearExtras(
  closetId: string,
): Promise<WardrobeMineWearExtras> {
  const empty: WardrobeMineWearExtras = {
    wornThisMonth: 0,
    sparkDayCounts: Array.from({ length: 8 }, () => 0),
  };
  const db = await getDatabase();
  if (!db) return empty;

  const today = formatYmd(new Date());
  const todayDate = parseYmd(today) ?? new Date();
  const monthStart = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-01`;

  const monthRow = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(DISTINCT item_id) AS c FROM wardrobe_wear_logs
     WHERE closet_id = ?
       AND item_id IS NOT NULL AND TRIM(item_id) != ''
       AND worn_on >= ? AND worn_on <= ?
       AND sync_status != 'pending_delete'`,
    [closetId, monthStart, today],
  );

  const sparkStart = addDaysToYmd(today, -7);
  const sparkRows =
    (await db.getAllAsync<{ worn_on: string; c: number }>(
      `SELECT worn_on, COUNT(*) AS c FROM wardrobe_wear_logs
       WHERE closet_id = ?
         AND worn_on >= ? AND worn_on <= ?
         AND sync_status != 'pending_delete'
       GROUP BY worn_on`,
      [closetId, sparkStart, today],
    )) ?? [];
  const byDay = new Map(sparkRows.map((r) => [String(r.worn_on).slice(0, 10), Number(r.c) || 0]));
  const sparkDayCounts = Array.from({ length: 8 }, (_, i) => {
    const ymd = addDaysToYmd(sparkStart, i);
    return byDay.get(ymd) ?? 0;
  });

  return {
    wornThisMonth: Math.max(0, Math.floor(Number(monthRow?.c) || 0)),
    sparkDayCounts,
  };
}

/** 拉本周穿搭周历；失败回退本地 wear_logs */
export async function fetchWardrobeWearWeek(opts?: {
  closet_id?: string;
  anchor?: string;
  signal?: AbortSignal;
}): Promise<WardrobeWearWeek> {
  const closetId = opts?.closet_id?.trim() || WARDROBE_DEFAULT_CLOSET_ID;
  const anchor = opts?.anchor?.trim() || formatYmd(new Date());
  try {
    const payload = await apiWardrobeWearWeek({
      closet_id: closetId,
      anchor,
      signal: opts?.signal,
    });
    const parsed = parseWearWeekPayload(asRecord(payload), closetId);
    if (!parsed) return loadLocalWearWeek(closetId, anchor);

    let prevWornDays = 0;
    try {
      const prevAnchor = addDaysToYmd(parsed.weekStart, -1);
      const prevPayload = await apiWardrobeWearWeek({
        closet_id: parsed.closetId,
        anchor: prevAnchor,
        signal: opts?.signal,
      });
      const prev = parseWearWeekPayload(asRecord(prevPayload), parsed.closetId);
      prevWornDays = prev?.wornDaysThisWeek ?? 0;
    } catch {
      const local = await loadLocalWearWeek(parsed.closetId, anchor);
      prevWornDays = local.prevWornDays;
    }
    return { ...parsed, prevWornDays };
  } catch (e) {
    if (__DEV__) console.warn('[wardrobe] wear/week failed, use local', e);
    return loadLocalWearWeek(closetId, anchor);
  }
}


