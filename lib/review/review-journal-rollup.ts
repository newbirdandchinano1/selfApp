/**
 * 复盘空栏汇总（Data）：周←日、月←周。
 * 供助手 commit 与 Domain review-utils 共用，避免 Data 反向 import components/hooks。
 */
import { addDaysToYmd, parseYmd } from '@/lib/date';
import {
  builtinReviewFactsFieldPatch,
  reviewDayFactsIsEmpty,
  type ReviewDayFacts,
} from '@/lib/review/review-day-facts';
import { fetchReviewPeriodFacts } from '@/lib/review/review-page-api';
import {
  aggregateBuiltinFieldsFromChildren,
  collectColumnIds,
  parseWeeklyReviewFields,
  type ReviewFieldValues,
} from '@/lib/repositories/insights/review-journal-body';
import { listReviewTemplate } from '@/lib/repositories/insights/review-template';
import { BUILTIN_REVIEW_COLUMN_IDS } from '@/lib/repositories/insights/review-template-defaults';
import { listWeeklyReviewsBetween } from '@/lib/repositories/insights/weekly-review-journal';
import { isDailyReviewSkippedOnWeeklyReviewDay } from '@/lib/review/weekly-review-settings';

export type DailyEntry = {
  ymd: string;
  label: string;
  fields: ReviewFieldValues;
  /** 最近一次落笔时间（数据库时间戳原样），用于列表右侧「4 维 · 18:40」 */
  updatedAt?: string | null;
};

export type ReviewRollupFactsOpts = {
  /**
   * 已预取的 period-facts。传入（含 null）则不再打网；
   * 省略则自行 fetch（助手 import / 旧调用兼容）。
   */
  facts?: ReviewDayFacts | null;
};

/** 取自然月月初 YYYY-MM-01 */
export function monthStartYmdFromYmd(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return ymd;
  return `${m[1]}-${m[2]}-01`;
}

/** 自然月月末 YYYY-MM-DD */
export function monthEndYmdFromMonthStart(monthStartYmd: string): string {
  const start = parseYmd(monthStartYmdFromYmd(monthStartYmd));
  if (!start) return monthStartYmd;
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  const yyyy = end.getFullYear();
  const mm = String(end.getMonth() + 1).padStart(2, '0');
  const dd = String(end.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** 健康 / 任务 / 财务：优先用结构化周期事实；其余栏仍用子周期原文拼接 */
function mergeStructuredFactsIntoEmpty(
  fields: ReviewFieldValues,
  textRollup: ReviewFieldValues,
  factsPatch: ReviewFieldValues,
  scope: 'weekly' | 'monthly',
): ReviewFieldValues {
  const structuredIds = new Set([
    BUILTIN_REVIEW_COLUMN_IDS[scope].health,
    BUILTIN_REVIEW_COLUMN_IDS[scope].tasks,
    BUILTIN_REVIEW_COLUMN_IDS[scope].finance,
  ]);
  const out = { ...fields };
  const prefer = { ...textRollup, ...factsPatch };
  for (const [id, value] of Object.entries(prefer)) {
    if ((out[id] ?? '').trim()) continue;
    const v = (value ?? '').trim();
    if (!v) continue;
    if (structuredIds.has(id) && (factsPatch[id] ?? '').trim()) {
      out[id] = factsPatch[id]!;
      continue;
    }
    out[id] = value;
  }
  return out;
}

function factsPatchFromPeriod(
  scope: 'weekly' | 'monthly',
  facts: ReviewDayFacts | null | undefined,
): ReviewFieldValues {
  if (!facts || reviewDayFactsIsEmpty(facts)) return {};
  return builtinReviewFactsFieldPatch(scope, facts);
}

/** 从近六天（跳过周复盘日）汇总到周复盘空栏；健康/任务/财务用统一排版 */
export async function rollupWeeklyFieldsFromDailyEntries(
  fields: ReviewFieldValues,
  dailyEntries: DailyEntry[],
  reviewCycleEndYmd: string,
  configuredDow: number | null,
  opts?: ReviewRollupFactsOpts,
): Promise<ReviewFieldValues> {
  const activeEntries = dailyEntries.filter(
    e => !isDailyReviewSkippedOnWeeklyReviewDay(e.ymd, reviewCycleEndYmd, configuredDow),
  );
  const children = activeEntries.map(e => ({ label: e.label, fields: e.fields }));
  const textRollup = aggregateBuiltinFieldsFromChildren({
    children,
    childScope: 'daily',
    parentScope: 'weekly',
  });

  let factsPatch: ReviewFieldValues = {};
  if (opts && 'facts' in opts) {
    factsPatch = factsPatchFromPeriod('weekly', opts.facts);
  } else if (activeEntries.length > 0) {
    const startYmd = activeEntries[0]!.ymd;
    const endYmd = activeEntries[activeEntries.length - 1]!.ymd;
    const skip = new Set(
      dailyEntries
        .filter(e => isDailyReviewSkippedOnWeeklyReviewDay(e.ymd, reviewCycleEndYmd, configuredDow))
        .map(e => e.ymd),
    );
    try {
      const facts = await fetchReviewPeriodFacts({
        start: startYmd,
        end: endYmd,
        scope: 'weekly',
        skipYmds: skip,
      });
      factsPatch = factsPatchFromPeriod('weekly', facts);
    } catch (e) {
      if (__DEV__) console.warn('[rollup-weekly-facts]', e);
    }
  }

  return mergeStructuredFactsIntoEmpty(fields, textRollup, factsPatch, 'weekly');
}

/** 从本月各周复盘汇总到月复盘空栏；健康/任务/财务用统一排版 */
export async function rollupMonthlyFieldsFromWeeklyJournals(
  fields: ReviewFieldValues,
  monthStartYmd: string,
  opts?: ReviewRollupFactsOpts,
): Promise<ReviewFieldValues> {
  const monthEnd = monthEndYmdFromMonthStart(monthStartYmd);
  const weeklyTpl = await listReviewTemplate('weekly');
  const wColIds = collectColumnIds(weeklyTpl);
  const rows = await listWeeklyReviewsBetween(monthStartYmd, monthEnd);
  const children = rows.map(row => {
    const start = parseYmd(row.week_start_ymd);
    const end = start ? addDaysToYmd(row.week_start_ymd, 6) : row.week_start_ymd;
    const startLabel = start
      ? `${start.getMonth() + 1}月${start.getDate()}日`
      : row.week_start_ymd;
    const endDate = parseYmd(end);
    const endLabel = endDate ? `${endDate.getMonth() + 1}月${endDate.getDate()}日` : end;
    return {
      label: `${startLabel}–${endLabel}`,
      fields: parseWeeklyReviewFields(row, wColIds),
    };
  });
  const textRollup = aggregateBuiltinFieldsFromChildren({
    children,
    childScope: 'weekly',
    parentScope: 'monthly',
  });

  let factsPatch: ReviewFieldValues = {};
  if (opts && 'facts' in opts) {
    factsPatch = factsPatchFromPeriod('monthly', opts.facts);
  } else {
    try {
      const facts = await fetchReviewPeriodFacts({
        start: monthStartYmdFromYmd(monthStartYmd),
        end: monthEnd,
        scope: 'monthly',
      });
      factsPatch = factsPatchFromPeriod('monthly', facts);
    } catch (e) {
      if (__DEV__) console.warn('[rollup-monthly-facts]', e);
    }
  }

  return mergeStructuredFactsIntoEmpty(fields, textRollup, factsPatch, 'monthly');
}
