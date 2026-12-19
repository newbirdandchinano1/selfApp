/**
 * 复盘页编排（3.B.3）：专用 REST → 灌入本地 SQLite → 返回页 DTO。
 * 边界：只调 endpoints/review + page-api-fetch + insights 本地粗算；
 * 不含 UI 文案状态；禁止 `/api/data/*` 全表 List。
 * repository/insights 只读本地，不反向 import 本文件。
 */
import {
  apiGetReviewCatalog,
  apiGetReviewDaily,
  apiGetReviewHome,
  apiGetReviewMonthly,
  apiGetReviewPeriodFacts,
  apiGetReviewWeekMetrics,
  apiGetReviewWeekly,
  type ReviewPeriodFactsPayload,
  type ReviewPeriodFactsScope,
  type ReviewWeekMetricsPayload,
} from '@/lib/api/endpoints/review';
import {
  asRecordArray,
  fetchPage,
  shouldFetchPageFromApi,
  upsertPageRows,
} from '@/lib/page-api-fetch';
import type { DailyReviewJournalRow } from '@/lib/repositories/insights/daily-review-journal.types';
import type { MonthlyReviewJournalRow } from '@/lib/repositories/insights/monthly-review-journal.types';
import type { ReviewJournalScope } from '@/lib/repositories/insights/review-journal-store';
import { REVIEW_JOURNAL_SCOPE } from '@/lib/repositories/insights/review-journal-store';
import type { ReviewColumnRow, ReviewDimensionRow } from '@/lib/repositories/insights/review-template.types';
import {
  computeWeeklyReviewMetricsFromLocal,
  formatWeeklyReviewRangeChinese,
  getCurrentWeekRange,
  getRollingSevenDayRange,
  type WeeklyReviewMetrics,
} from '@/lib/repositories/insights/weekly-review';
import type { WeeklyReviewJournalRow } from '@/lib/repositories/insights/weekly-review-journal.types';
import {
  coerceReviewDayFacts,
  emptyReviewDayFacts,
  type ReviewDayFacts,
} from '@/lib/review/review-day-facts';

/** @deprecated 请用 shouldFetchPageFromApi；复盘 home 请用 shouldFetchReviewHome */
export function shouldFetchReviewFromApi(): boolean {
  return shouldFetchPageFromApi();
}

export type ReviewHomeData = {
  dimensions: ReviewDimensionRow[];
  columns: ReviewColumnRow[];
  dailyJournals: DailyReviewJournalRow[];
  weeklyJournal: WeeklyReviewJournalRow | null;
  monthlyJournal: MonthlyReviewJournalRow | null;
  fromApi: boolean;
};

/** 进程内：同 key 的 home 共用一个 Promise，避免 Hub/网格叠打 */
const reviewHomeInflight = new Map<string, Promise<ReviewHomeData>>();

type ReviewHomeSession = {
  key: string;
  dailyStart: string;
  dailyEnd: string;
  catalogReady: boolean;
};

let reviewHomeSession: ReviewHomeSession | null = null;

function reviewHomeCacheKey(opts: {
  logicalToday: string;
  dailyStart: string;
  dailyEnd: string;
  weekStart?: string;
  monthStart?: string;
}): string {
  return [
    opts.logicalToday,
    opts.dailyStart,
    opts.dailyEnd,
    opts.weekStart ?? '',
    opts.monthStart ?? '',
  ].join('|');
}

/** 本会话 home 已成功灌库（含 catalog reconcile） */
export function isReviewHomeCatalogReady(): boolean {
  return reviewHomeSession?.catalogReady === true;
}

/** ymd 是否落在最近一次成功 home 的日刊窗内 */
export function isYmdInReviewHomeDailyWindow(ymd: string): boolean {
  const s = reviewHomeSession;
  if (!s?.catalogReady) return false;
  return ymd >= s.dailyStart && ymd <= s.dailyEnd;
}

/**
 * 是否再打 /pages/review/home。
 * 同 key 已成功且未 forceRefresh → 跳过；不改全局 shouldFetchPageFromApi。
 */
export function shouldFetchReviewHome(
  opts: {
    logicalToday: string;
    dailyStart: string;
    dailyEnd: string;
    weekStart?: string;
    monthStart?: string;
  },
  flags?: { forceRefresh?: boolean },
): boolean {
  if (!shouldFetchPageFromApi()) return false;
  if (flags?.forceRefresh) return true;
  const key = reviewHomeCacheKey(opts);
  if (reviewHomeSession?.catalogReady && reviewHomeSession.key === key) return false;
  return true;
}

export function clearReviewHomeSession(): void {
  reviewHomeSession = null;
}

function markReviewHomeSession(
  opts: {
    logicalToday: string;
    dailyStart: string;
    dailyEnd: string;
    weekStart?: string;
    monthStart?: string;
  },
): void {
  reviewHomeSession = {
    key: reviewHomeCacheKey(opts),
    dailyStart: opts.dailyStart,
    dailyEnd: opts.dailyEnd,
    catalogReady: true,
  };
}

async function syncCatalogParts(
  payload: {
    dimensions?: unknown;
    columns?: unknown;
  },
  opts?: { reconcileSnapshot?: boolean },
): Promise<{ dimensions: ReviewDimensionRow[]; columns: ReviewColumnRow[] }> {
  const dimensions = asRecordArray(payload.dimensions) as ReviewDimensionRow[];
  const columns = asRecordArray(payload.columns) as ReviewColumnRow[];
  // 完整目录才 reconcile：避免按 scope 局部拉取时误删其它 scope 的本地维度/栏目
  const reconcile = opts?.reconcileSnapshot === true;
  await Promise.all([
    upsertPageRows('review_dimensions', dimensions as Record<string, unknown>[], {
      reconcileSnapshot: reconcile,
    }),
    upsertPageRows('review_columns', columns as Record<string, unknown>[], {
      reconcileSnapshot: reconcile,
    }),
  ]);
  return { dimensions, columns };
}

export type ReviewCatalogData = {
  dimensions: ReviewDimensionRow[];
  columns: ReviewColumnRow[];
  fromApi: boolean;
};

export async function fetchReviewCatalog(opts?: {
  scope?: 'daily' | 'weekly' | 'monthly' | 'all';
  /** 失败时是否允许调用方自行回退；本函数仍打网，失败抛错 */
  serverFallback?: boolean;
  signal?: AbortSignal;
}): Promise<ReviewCatalogData> {
  return fetchPage<{ dimensions?: unknown; columns?: unknown }, ReviewCatalogData>({
    domain: 'review',
    op: 'catalog',
    opts,
    fetch: (signal) => apiGetReviewCatalog({ scope: opts?.scope, signal }),
    apply: async (payload) => {
      const reconcileSnapshot = !opts?.scope || opts.scope === 'all';
      const { dimensions, columns } = await syncCatalogParts(payload, { reconcileSnapshot });
      return { dimensions, columns, fromApi: true };
    },
  });
}

export async function fetchReviewHome(opts: {
  logicalToday: string;
  dailyStart: string;
  dailyEnd: string;
  weekStart?: string;
  monthStart?: string;
  /** 失败时是否允许调用方自行回退；本函数仍打网，失败抛错 */
  serverFallback?: boolean;
  signal?: AbortSignal;
  /** 下拉刷新：忽略会话去重，仍与同 key inflight 共用 */
  forceRefresh?: boolean;
}): Promise<ReviewHomeData> {
  const key = reviewHomeCacheKey(opts);
  const existing = reviewHomeInflight.get(key);
  if (existing) return existing;

  const pending = (async (): Promise<ReviewHomeData> => {
    try {
      const result = await fetchPage<
        {
          dimensions?: unknown;
          columns?: unknown;
          dailyJournals?: unknown;
          weeklyJournal?: unknown;
          monthlyJournal?: unknown;
        },
        ReviewHomeData
      >({
        domain: 'review',
        op: 'home',
        opts,
        fetch: (signal) =>
          apiGetReviewHome({
            logicalToday: opts.logicalToday,
            dailyStart: opts.dailyStart,
            dailyEnd: opts.dailyEnd,
            weekStart: opts.weekStart,
            monthStart: opts.monthStart,
            signal,
          }),
        apply: async (payload) => {
          // home 返回全量维度/栏目，可用 reconcile 清掉服务端已删、本地残留的行
          const { dimensions, columns } = await syncCatalogParts(payload, { reconcileSnapshot: true });
          const dailyJournals = asRecordArray(payload.dailyJournals) as DailyReviewJournalRow[];
          await upsertPageRows('daily_review_journal', dailyJournals as Record<string, unknown>[]);

          const weeklyRaw =
            payload.weeklyJournal && typeof payload.weeklyJournal === 'object'
              ? (payload.weeklyJournal as WeeklyReviewJournalRow)
              : null;
          if (weeklyRaw) {
            await upsertPageRows('weekly_review_journal', [weeklyRaw as Record<string, unknown>]);
          }

          const monthlyRaw =
            payload.monthlyJournal && typeof payload.monthlyJournal === 'object'
              ? (payload.monthlyJournal as MonthlyReviewJournalRow)
              : null;
          if (monthlyRaw) {
            await upsertPageRows('monthly_review_journal', [monthlyRaw as Record<string, unknown>]);
          }

          return {
            dimensions,
            columns,
            dailyJournals,
            weeklyJournal: weeklyRaw,
            monthlyJournal: monthlyRaw,
            fromApi: true,
          };
        },
      });
      markReviewHomeSession(opts);
      return result;
    } finally {
      reviewHomeInflight.delete(key);
    }
  })();

  reviewHomeInflight.set(key, pending);
  return pending;
}

export type ReviewJournalRow = DailyReviewJournalRow | WeeklyReviewJournalRow | MonthlyReviewJournalRow;

export type ReviewJournalData = {
  journals: ReviewJournalRow[];
  fromApi: boolean;
};

export type ReviewDailyData = {
  journals: DailyReviewJournalRow[];
  fromApi: boolean;
};

export type ReviewWeeklyData = {
  journals: WeeklyReviewJournalRow[];
  fromApi: boolean;
};

export type ReviewMonthlyData = {
  journals: MonthlyReviewJournalRow[];
  fromApi: boolean;
};

/**
 * 日 / 周 / 月刊 journal：按 scope 打专用 REST 并灌库。
 * 日刊要 start+end；周/月可用 weekStart / monthStart 或 start/end。
 */
export async function fetchReviewJournal(opts: {
  scope: ReviewJournalScope;
  start?: string;
  end?: string;
  weekStart?: string;
  monthStart?: string;
  /** 失败时是否允许调用方自行回退；本函数仍打网，失败抛错 */
  serverFallback?: boolean;
  signal?: AbortSignal;
}): Promise<ReviewJournalData> {
  const { scope } = opts;
  const table = REVIEW_JOURNAL_SCOPE[scope].table;

  return fetchPage<{ journals?: unknown }, ReviewJournalData>({
    domain: 'review',
    op: scope,
    opts,
    fetch: async (signal) => {
      if (scope === 'daily') {
        if (!opts.start || !opts.end) {
          throw new Error('fetchReviewJournal(daily) 需要 start 与 end');
        }
        return apiGetReviewDaily({ start: opts.start, end: opts.end, signal });
      }
      if (scope === 'weekly') {
        return apiGetReviewWeekly({
          weekStart: opts.weekStart,
          start: opts.start,
          end: opts.end,
          signal,
        });
      }
      return apiGetReviewMonthly({
        monthStart: opts.monthStart,
        start: opts.start,
        end: opts.end,
        signal,
      });
    },
    apply: async (payload) => {
      const journals = asRecordArray(payload.journals) as ReviewJournalRow[];
      await upsertPageRows(table, journals as Record<string, unknown>[]);
      return { journals, fromApi: true };
    },
  });
}

export async function fetchReviewDaily(opts: {
  start: string;
  end: string;
  signal?: AbortSignal;
}): Promise<ReviewDailyData> {
  const result = await fetchReviewJournal({ scope: 'daily', ...opts });
  return { journals: result.journals as DailyReviewJournalRow[], fromApi: result.fromApi };
}

export async function fetchReviewWeekly(opts: {
  weekStart?: string;
  start?: string;
  end?: string;
  signal?: AbortSignal;
}): Promise<ReviewWeeklyData> {
  const result = await fetchReviewJournal({ scope: 'weekly', ...opts });
  return { journals: result.journals as WeeklyReviewJournalRow[], fromApi: result.fromApi };
}

export async function fetchReviewMonthly(opts: {
  monthStart?: string;
  start?: string;
  end?: string;
  signal?: AbortSignal;
}): Promise<ReviewMonthlyData> {
  const result = await fetchReviewJournal({ scope: 'monthly', ...opts });
  return { journals: result.journals as MonthlyReviewJournalRow[], fromApi: result.fromApi };
}

export async function fetchReviewWeekMetrics(opts: {
  start: string;
  end: string;
  rangeKind?: 'rolling-7' | 'calendar-week';
  signal?: AbortSignal;
}): Promise<ReviewWeekMetricsPayload & { fromApi: boolean }> {
  type WeekMetricsResult = ReviewWeekMetricsPayload & { fromApi: boolean };
  const rangeKind = opts.rangeKind ?? 'rolling-7';
  return fetchPage<ReviewWeekMetricsPayload, WeekMetricsResult>({
    domain: 'review',
    op: 'week-metrics',
    opts,
    fetch: (signal) =>
      apiGetReviewWeekMetrics({
        start: opts.start,
        end: opts.end,
        rangeKind,
        signal,
      }),
    apply: (payload): WeekMetricsResult => ({
      rangeKind: payload.rangeKind ?? rangeKind,
      weekStartYmd: payload.weekStartYmd || opts.start,
      weekEndYmd: payload.weekEndYmd || opts.end,
      rangeDisplay: payload.rangeDisplay ?? '',
      weekTitle: payload.weekTitle ?? '',
      tasksCompleted: Number(payload.tasksCompleted) || 0,
      tasksCreated: Number(payload.tasksCreated) || 0,
      habitCheckInTotal: Number(payload.habitCheckInTotal) || 0,
      savingsWeekTotal: Math.round(Number(payload.savingsWeekTotal) || 0),
      financeIncome: Math.round(Number(payload.financeIncome) || 0),
      financeExpense: Math.round(Number(payload.financeExpense) || 0),
      fromApi: true,
    }),
  });
}

/**
 * 周复盘表单/网格指标编排：优先专用 week-metrics REST；
 * 失败或未打网成功时回退 insights 本地粗算（禁止 data List）。
 */
export async function fetchWeeklyReviewMetrics(
  anchor: Date = new Date(),
  range: 'rolling-7' | 'calendar-week' = 'rolling-7',
): Promise<WeeklyReviewMetrics> {
  const { startYmd, endYmd, start, end } =
    range === 'rolling-7' ? getRollingSevenDayRange(anchor) : getCurrentWeekRange(anchor);

  const rangeDisplay = formatWeeklyReviewRangeChinese(start, end);
  const weekTitle =
    range === 'rolling-7' ? `近七天复盘 · ${rangeDisplay}` : `本周复盘 · ${rangeDisplay}`;

  try {
    const fromApi = await fetchReviewWeekMetrics({
      start: startYmd,
      end: endYmd,
      rangeKind: range,
    });

    if (fromApi.fromApi) {
      const { fromApi: _ok, ...metrics } = fromApi;
      return {
        ...metrics,
        rangeKind: metrics.rangeKind ?? range,
        rangeDisplay: metrics.rangeDisplay || rangeDisplay,
        weekTitle: metrics.weekTitle || weekTitle,
      };
    }
  } catch (e) {
    if (__DEV__) {
      console.warn('[review-page-api] week-metrics 失败，回退本地粗算', e);
    }
  }

  const local = await computeWeeklyReviewMetricsFromLocal(startYmd, endYmd);
  return {
    rangeKind: range,
    weekStartYmd: startYmd,
    weekEndYmd: endYmd,
    rangeDisplay,
    weekTitle,
    ...local,
  };
}

export type { WeeklyReviewMetrics };

// ---------------------------------------------------------------------------
// period-facts：维度卡事实（内存缓存；不 reconcile 进业务表）
// ---------------------------------------------------------------------------

export type ReviewPeriodFactsData = {
  start: string;
  end: string;
  scope: ReviewPeriodFactsScope;
  facts: ReviewDayFacts;
  meta: { serverTime: string };
  fromApi: boolean;
};

type PeriodFactsCacheEntry = {
  data: ReviewPeriodFactsData;
  at: number;
};

const PERIOD_FACTS_CACHE_TTL_MS = 60_000;
const periodFactsCache = new Map<string, PeriodFactsCacheEntry>();
const periodFactsInflight = new Map<string, Promise<ReviewPeriodFactsData>>();

function periodFactsCacheKey(opts: {
  start: string;
  end: string;
  scope: ReviewPeriodFactsScope;
  skipYmds?: string;
  logicalToday?: string;
}): string {
  return [
    opts.scope,
    opts.start,
    opts.end,
    opts.skipYmds ?? '',
    opts.logicalToday ?? '',
  ].join('|');
}

function serializeSkipYmds(
  skip?: ReadonlySet<string> | readonly string[] | string,
): string | undefined {
  if (skip == null) return undefined;
  if (typeof skip === 'string') {
    const s = skip.trim();
    return s || undefined;
  }
  const arr = Array.isArray(skip) ? [...skip] : [...skip];
  const cleaned = arr.map(s => String(s).trim()).filter(Boolean).sort();
  return cleaned.length ? cleaned.join(',') : undefined;
}

function readPeriodFactsCache(key: string): ReviewPeriodFactsData | null {
  const hit = periodFactsCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > PERIOD_FACTS_CACHE_TTL_MS) {
    periodFactsCache.delete(key);
    return null;
  }
  return hit.data;
}

function writePeriodFactsCache(key: string, data: ReviewPeriodFactsData): void {
  periodFactsCache.set(key, { data, at: Date.now() });
}

/** 测试 / 登出：清 period-facts 内存缓存 */
export function clearReviewPeriodFactsCache(): void {
  periodFactsCache.clear();
  periodFactsInflight.clear();
}

/**
 * GET /pages/review/period-facts → 维度卡事实。
 * 同 key 共用 inflight；短 TTL 内存缓存；失败时回落上次缓存（禁止本地 getTasks 全表扫）。
 */
export async function fetchReviewPeriodFacts(opts: {
  start: string;
  end: string;
  scope: ReviewPeriodFactsScope;
  logicalToday?: string;
  skipYmds?: ReadonlySet<string> | readonly string[] | string;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<ReviewDayFacts> {
  const start = opts.start.trim();
  const end = opts.end.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return emptyReviewDayFacts();
  }
  if (!shouldFetchPageFromApi()) {
    const skip = serializeSkipYmds(opts.skipYmds);
    const key = periodFactsCacheKey({
      start,
      end,
      scope: opts.scope,
      skipYmds: skip,
      logicalToday: opts.logicalToday,
    });
    return readPeriodFactsCache(key)?.facts ?? emptyReviewDayFacts();
  }

  const skipYmds = serializeSkipYmds(opts.skipYmds);
  const key = periodFactsCacheKey({
    start,
    end,
    scope: opts.scope,
    skipYmds,
    logicalToday: opts.logicalToday,
  });

  if (!opts.forceRefresh) {
    const cached = readPeriodFactsCache(key);
    if (cached) return cached.facts;
    const inflight = periodFactsInflight.get(key);
    if (inflight) return (await inflight).facts;
  }

  const pending = (async (): Promise<ReviewPeriodFactsData> => {
    try {
      const result = await fetchPage<ReviewPeriodFactsPayload, ReviewPeriodFactsData>({
        domain: 'review',
        op: 'period-facts',
        opts,
        fetch: signal =>
          apiGetReviewPeriodFacts({
            start,
            end,
            scope: opts.scope,
            logicalToday: opts.logicalToday,
            skipYmds,
            signal,
          }),
        apply: (payload): ReviewPeriodFactsData => ({
          start: String(payload.start ?? start),
          end: String(payload.end ?? end),
          scope: (payload.scope as ReviewPeriodFactsScope) || opts.scope,
          facts: coerceReviewDayFacts(payload.facts),
          meta: {
            serverTime: String(payload.meta?.serverTime ?? new Date().toISOString()),
          },
          fromApi: true,
        }),
      });
      writePeriodFactsCache(key, result);
      return result;
    } catch (e) {
      const stale = periodFactsCache.get(key)?.data;
      if (stale) {
        if (__DEV__) {
          console.warn('[review-page-api] period-facts 失败，回落内存缓存', e);
        }
        return stale;
      }
      throw e;
    } finally {
      periodFactsInflight.delete(key);
    }
  })();

  periodFactsInflight.set(key, pending);
  return (await pending).facts;
}

/**
 * 单日事实便捷口（period-facts scope=daily）。
 * 失败返回 empty，不抛；提醒/brief 等可静默降级。
 */
export async function fetchReviewDayFacts(
  ymd: string,
  opts?: { forceRefresh?: boolean; signal?: AbortSignal; logicalToday?: string },
): Promise<ReviewDayFacts> {
  const day = ymd.trim();
  try {
    return await fetchReviewPeriodFacts({
      start: day,
      end: day,
      scope: 'daily',
      logicalToday: opts?.logicalToday,
      forceRefresh: opts?.forceRefresh,
      signal: opts?.signal,
    });
  } catch {
    return emptyReviewDayFacts();
  }
}
