/**
 * 复盘周期（7 日）纯规则：与「周复盘日终点」滚动窗对齐，供日条翻周 / 周刊切周共用。
 */
import {
  getRollingSevenDayRange,
  getRollingSevenDayRangeEndingOnNextReviewDay,
} from '@/hooks/bridges/repositories/insights/weekly-review';
import { addDaysToYmd, formatYmd, parseYmd } from '@/lib/date';

export type ReviewCycleRange = {
  start: Date;
  end: Date;
  startYmd: string;
  endYmd: string;
};

/** 锚定日落在哪一段复盘周期（有复盘日则以前瞻复盘日为终点；否则以锚定日倒推 7 天）。 */
export function resolveReviewCycleForYmd(
  ymd: string,
  configuredDow: number | null,
): ReviewCycleRange {
  const anchor = parseYmd(ymd) ?? new Date();
  return configuredDow !== null
    ? getRollingSevenDayRangeEndingOnNextReviewDay(anchor, configuredDow)
    : getRollingSevenDayRange(anchor);
}

export function shiftReviewCycleStartYmd(cycleStartYmd: string, deltaCycles: number): string {
  return addDaysToYmd(cycleStartYmd, deltaCycles * 7);
}

/** 0=周期首日 … 6=周期末日 */
export function dayOffsetInCycle(ymd: string, cycleStartYmd: string): number {
  const start = parseYmd(cycleStartYmd);
  const day = parseYmd(ymd);
  if (!start || !day) return 0;
  const diff = Math.round((day.getTime() - start.getTime()) / 86_400_000);
  return Math.max(0, Math.min(6, diff));
}

export function ymdInCycle(cycleStartYmd: string, offset: number): string {
  return addDaysToYmd(cycleStartYmd, Math.max(0, Math.min(6, offset)));
}

export function daysInReviewCycle(cycleStartYmd: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysToYmd(cycleStartYmd, i));
}

export function cycleStartFromDate(d: Date): string {
  return formatYmd(d);
}
