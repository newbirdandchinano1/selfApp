/**
 * 月节点「周目标」切周规则（任意年、任意月同一套，无特例）：
 * 1. 周界：周一～周日
 * 2. 范围：只落在本月 [1 … 月末]，禁止跨月
 * 3. 覆盖：从 1 号扫到月末；被月初/月末截断的残段各自成一周
 * 存于 life_road_nodes.extra_data.week_goals。
 * 每周可有多条周目标：各条先指派自月达标，再起本周名；项目挂在具体周目标条目上。
 */
import { makeTimestampEntityId } from '@/lib/entity-id';

export const LIFE_ROAD_WEEK_GOALS_KEY = 'week_goals';
export const LIFE_ROAD_WEEK_GOAL_TEXT_MAX = 120;

export type LifeRoadWeekSlot = {
  /** 1-based，对应「第 N 周」 */
  index: number;
  /** 该周在本月内起始日 YYYY-MM-DD，作稳定 key */
  weekKey: string;
  startYmd: string;
  endYmd: string;
  /** 如：第一周（11.1-11.1） / 第二周（11.2-11.8） */
  label: string;
};

/** 某一周下的一条周目标（可多条） */
export type LifeRoadWeekGoalEntry = {
  id: string;
  text: string;
  done: boolean;
  /** 指派自本月达标清单任意条目 */
  link_item_id?: string | null;
};

/** weekKey → 该周多条周目标 */
export type LifeRoadWeekGoalsMap = Record<string, LifeRoadWeekGoalEntry[]>;

const WEEK_ORDINALS = ['一', '二', '三', '四', '五', '六'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function parseYmdParts(ymd: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return null;
  return { y, m: mo, d };
}

/** 展示用短日期：11.2 */
export function formatShortMd(ymd: string): string {
  const p = parseYmdParts(ymd);
  if (!p) return ymd;
  return `${p.m}.${p.d}`;
}

/** 距本周日（含当天）还剩几天：Mon→6 … Sat→1，Sun→0 */
function daysUntilSunday(dow: number): number {
  return dow === 0 ? 0 : 7 - dow;
}

/**
 * 列出该月全部周栏。规则与年份无关：传入任意 calendar year/month 结果一致适用。
 */
export function listWeeksInMonth(year: number, month: number): LifeRoadWeekSlot[] {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return [];
  }
  const lastDay = new Date(year, month, 0).getDate();
  const out: LifeRoadWeekSlot[] = [];
  let day = 1;
  while (day <= lastDay) {
    const dow = new Date(year, month - 1, day).getDay(); // 0=Sun … 6=Sat
    const endDay = Math.min(day + daysUntilSunday(dow), lastDay);
    const index = out.length + 1;
    const startYmd = toYmd(year, month, day);
    const endYmd = toYmd(year, month, endDay);
    const ordinal = WEEK_ORDINALS[index - 1] ?? String(index);
    out.push({
      index,
      weekKey: startYmd,
      startYmd,
      endYmd,
      label: `第${ordinal}周（${formatShortMd(startYmd)}-${formatShortMd(endYmd)}）`,
    });
    day = endDay + 1;
  }
  return out;
}

function parseExtraObject(raw: string | null | undefined): Record<string, unknown> {
  if (raw == null || !String(raw).trim()) return {};
  try {
    const parsed = JSON.parse(String(raw)) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...(parsed as Record<string, unknown>) };
    }
  } catch {
    /* ignore */
  }
  return {};
}

export function createWeekGoalEntry(
  text: string,
  opts?: { link_item_id?: string | null; done?: boolean },
): LifeRoadWeekGoalEntry {
  const entry: LifeRoadWeekGoalEntry = {
    id: makeTimestampEntityId('lwg_', 6),
    text: [...text.trim()].slice(0, LIFE_ROAD_WEEK_GOAL_TEXT_MAX).join(''),
    done: Boolean(opts?.done),
  };
  const linkId = opts?.link_item_id?.trim().slice(0, 36);
  if (linkId) entry.link_item_id = linkId;
  return entry;
}

function normalizeWeekGoalEntry(raw: unknown): LifeRoadWeekGoalEntry | null {
  if (typeof raw === 'string') {
    const text = raw.trim().slice(0, LIFE_ROAD_WEEK_GOAL_TEXT_MAX);
    if (!text) return null;
    return createWeekGoalEntry(text);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const text = String(row.text ?? '')
    .trim()
    .slice(0, LIFE_ROAD_WEEK_GOAL_TEXT_MAX);
  if (!text) return null;
  const idRaw = String(row.id ?? '').trim().slice(0, 36);
  const linkRaw = String(row.link_item_id ?? '').trim().slice(0, 36);
  const entry: LifeRoadWeekGoalEntry = {
    id: idRaw || makeTimestampEntityId('lwg_', 6),
    text,
    done: Boolean(row.done),
  };
  if (linkRaw) entry.link_item_id = linkRaw;
  return entry;
}

/**
 * 读取周目标：weekKey → 条目数组。
 * 兼容旧单对象 / 纯字符串。
 */
export function parseWeekGoals(
  extraData: string | null | undefined,
): LifeRoadWeekGoalsMap {
  const obj = parseExtraObject(extraData);
  const raw = obj[LIFE_ROAD_WEEK_GOALS_KEY];
  const out: LifeRoadWeekGoalsMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const weekKey = key.trim();
    if (!weekKey) continue;
    const items: LifeRoadWeekGoalEntry[] = [];
    if (Array.isArray(val)) {
      for (const row of val) {
        const n = normalizeWeekGoalEntry(row);
        if (n) items.push(n);
      }
    } else {
      const n = normalizeWeekGoalEntry(val);
      if (n) items.push(n);
    }
    if (items.length) out[weekKey] = items;
  }
  return out;
}

/** 写回周目标；空 map 时删除键 */
export function writeWeekGoals(
  extraData: string | null | undefined,
  goals: LifeRoadWeekGoalsMap,
): string | null {
  const obj = parseExtraObject(extraData);
  const cleaned: Record<string, Record<string, unknown>[]> = {};
  for (const [key, list] of Object.entries(goals)) {
    const weekKey = key.trim();
    if (!weekKey || !Array.isArray(list)) continue;
    const rows: Record<string, unknown>[] = [];
    for (const entry of list) {
      const text = (entry?.text ?? '').trim().slice(0, LIFE_ROAD_WEEK_GOAL_TEXT_MAX);
      if (!text) continue;
      const id = String(entry?.id ?? '')
        .trim()
        .slice(0, 36);
      const row: Record<string, unknown> = {
        id: id || makeTimestampEntityId('lwg_', 6),
        text,
        done: Boolean(entry?.done),
      };
      const linkId = entry?.link_item_id?.trim().slice(0, 36);
      if (linkId) row.link_item_id = linkId;
      rows.push(row);
    }
    if (rows.length) cleaned[weekKey] = rows;
  }
  if (Object.keys(cleaned).length === 0) {
    delete obj[LIFE_ROAD_WEEK_GOALS_KEY];
  } else {
    obj[LIFE_ROAD_WEEK_GOALS_KEY] = cleaned;
  }
  if (Object.keys(obj).length === 0) return null;
  return JSON.stringify(obj);
}

export function weekGoalFingerprint(goals: LifeRoadWeekGoalsMap): string {
  return Object.keys(goals)
    .sort()
    .map((k) => {
      const items = goals[k] ?? [];
      return `${k}:[${items
        .map(
          (it) =>
            `${it.id}:${it.done ? 1 : 0}:${(it.text ?? '').trim()}:li${it.link_item_id ?? ''}`,
        )
        .join(',')}]`;
    })
    .join('|');
}

export function weekGoalsOf(
  goals: LifeRoadWeekGoalsMap,
  weekKey: string,
): LifeRoadWeekGoalEntry[] {
  return goals[weekKey] ?? [];
}

/** 替换某一周的周目标列表；空则删掉该周 key */
export function replaceWeekGoalsForKey(
  goals: LifeRoadWeekGoalsMap,
  weekKey: string,
  list: LifeRoadWeekGoalEntry[],
): LifeRoadWeekGoalsMap {
  const key = weekKey.trim();
  if (!key) return goals;
  const next = { ...goals };
  if (list.length === 0) delete next[key];
  else next[key] = list;
  return next;
}

/** 追加一条周目标（指派自月达标 + 本周名） */
export function appendWeekGoal(
  goals: LifeRoadWeekGoalsMap,
  weekKey: string,
  input: { text: string; linkItemId: string; done?: boolean },
): LifeRoadWeekGoalsMap {
  const entry = createWeekGoalEntry(input.text, {
    link_item_id: input.linkItemId,
    done: input.done,
  });
  return replaceWeekGoalsForKey(goals, weekKey, [
    ...weekGoalsOf(goals, weekKey),
    entry,
  ]);
}

/** 更新指定 id 的周目标；找不到则原样返回 */
export function patchWeekGoal(
  goals: LifeRoadWeekGoalsMap,
  weekKey: string,
  goalId: string,
  patch: Partial<Pick<LifeRoadWeekGoalEntry, 'text' | 'done' | 'link_item_id'>>,
): LifeRoadWeekGoalsMap {
  const id = goalId.trim();
  if (!id) return goals;
  const list = weekGoalsOf(goals, weekKey);
  const idx = list.findIndex((g) => g.id === id);
  if (idx < 0) return goals;
  const prev = list[idx];
  const nextEntry: LifeRoadWeekGoalEntry = {
    ...prev,
    ...patch,
    id: prev.id,
    text:
      patch.text !== undefined
        ? [...String(patch.text).trim()].slice(0, LIFE_ROAD_WEEK_GOAL_TEXT_MAX).join('')
        : prev.text,
  };
  if (!nextEntry.text.trim()) {
    return replaceWeekGoalsForKey(
      goals,
      weekKey,
      list.filter((g) => g.id !== id),
    );
  }
  const nextList = [...list];
  nextList[idx] = nextEntry;
  return replaceWeekGoalsForKey(goals, weekKey, nextList);
}

/** 删除指定 id 的周目标 */
export function removeWeekGoal(
  goals: LifeRoadWeekGoalsMap,
  weekKey: string,
  goalId: string,
): LifeRoadWeekGoalsMap {
  const id = goalId.trim();
  if (!id) return goals;
  return replaceWeekGoalsForKey(
    goals,
    weekKey,
    weekGoalsOf(goals, weekKey).filter((g) => g.id !== id),
  );
}

/** 本地日历今日 YYYY-MM-DD */
export function lifeRoadTodayYmd(now: Date = new Date()): string {
  return toYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** 落在 [startYmd, endYmd] 内的周栏；无匹配返回 null */
export function findWeekContainingYmd(
  weeks: LifeRoadWeekSlot[],
  ymd: string,
): LifeRoadWeekSlot | null {
  const key = ymd.trim();
  if (!key) return null;
  return weeks.find((w) => w.startYmd <= key && key <= w.endYmd) ?? null;
}

/** 用 weekKey（该周在本月内起始日）找回周栏 */
export function resolveWeekSlotByKey(weekKey: string): LifeRoadWeekSlot | null {
  const parts = parseYmdParts(weekKey);
  if (!parts) return null;
  const weeks = listWeeksInMonth(parts.y, parts.m);
  return weeks.find((w) => w.weekKey === weekKey.trim()) ?? null;
}

/**
 * 周栏 → 新建项目日程预填（全天；跨日用 range，单日用 date）。
 * 形状兼容 ScheduleMeta / 桌面 ScheduleDraft 转换。
 */
export function weekSlotToScheduleSeed(slot: Pick<LifeRoadWeekSlot, 'startYmd' | 'endYmd'>): {
  mode: 'date' | 'time';
  allDay: true;
  hasExactTime: false;
  reminderOption: '不提前';
  repeatOption: '不重复';
  repeatSummary: '不重复';
  weeklyDays: number[];
  monthlyDays: number[];
  yearlyDate: '';
  date?: string;
  range?: { start: string; end: string };
} {
  const start = slot.startYmd.trim();
  const end = slot.endYmd.trim();
  const base = {
    allDay: true as const,
    hasExactTime: false as const,
    reminderOption: '不提前' as const,
    repeatOption: '不重复' as const,
    repeatSummary: '不重复' as const,
    weeklyDays: [] as number[],
    monthlyDays: [] as number[],
    yearlyDate: '' as const,
  };
  if (start && end && start !== end) {
    return {
      ...base,
      mode: 'time',
      range: { start: `${start}T00:00:00`, end: `${end}T23:59:59` },
    };
  }
  const day = start || end;
  return {
    ...base,
    mode: 'date',
    date: day ? `${day}T12:00:00` : undefined,
  };
}

/**
 * 把项目日程对齐到 weekKey 对应周栏（全天区间 / 单日）。
 * 用于「引入项目到周目标」：覆盖 extra_data.schedule，due_date=该周结束日。
 * weekKey 非法时返回 null（调用方保持原日程）。
 */
export function alignProjectExtraScheduleToWeekKey(
  extraData: string | null | undefined,
  weekKey: string,
): { extra_data: string; due_date: string | null } | null {
  const slot = resolveWeekSlotByKey(weekKey);
  if (!slot) return null;
  const schedule = weekSlotToScheduleSeed(slot);
  const next = { ...parseExtraObject(extraData), schedule };
  return {
    extra_data: JSON.stringify(next),
    due_date: slot.endYmd || slot.startYmd || null,
  };
}

function shiftCalendarMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  let y = year;
  let m = month + delta;
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return { year: y, month: m };
}

/**
 * 在月内周栏序列上平移（可跨月：月初再往前 → 上月最后一周）。
 * delta 通常为 ±1。
 */
export function shiftLifeRoadWeekSlot(
  slot: LifeRoadWeekSlot,
  delta: number,
): LifeRoadWeekSlot | null {
  if (!Number.isFinite(delta) || delta === 0) return slot;
  const parts = parseYmdParts(slot.weekKey);
  if (!parts) return null;
  const weeks = listWeeksInMonth(parts.y, parts.m);
  const idx = weeks.findIndex((w) => w.weekKey === slot.weekKey);
  if (idx < 0) return null;

  const step = delta > 0 ? 1 : -1;
  let remain = Math.abs(Math.trunc(delta));
  let curYear = parts.y;
  let curMonth = parts.m;
  let curIdx = idx;
  let curWeeks = weeks;

  while (remain > 0) {
    const nextIdx = curIdx + step;
    if (nextIdx >= 0 && nextIdx < curWeeks.length) {
      curIdx = nextIdx;
      remain -= 1;
      continue;
    }
    const neighbor = shiftCalendarMonth(curYear, curMonth, step);
    const neighborWeeks = listWeeksInMonth(neighbor.year, neighbor.month);
    if (neighborWeeks.length === 0) return null;
    curYear = neighbor.year;
    curMonth = neighbor.month;
    curWeeks = neighborWeeks;
    curIdx = step > 0 ? 0 : neighborWeeks.length - 1;
    remain -= 1;
  }
  return curWeeks[curIdx] ?? null;
}
