/**
 * 任务日历 · 完成热力（Domain）：按可见月窗口拉取完成计数，导出与完成热力同口径的色阶。
 */
import { fetchCompletionHeatmap } from '@/hooks/bridges/tasks-completion-heatmap-api';
import { formatYmd } from '@/lib/date';
import {
  computeMonthlyAverageMap,
  heatmapLevelFromMonthlyAverage,
} from '@/lib/tasks/tasks-global-heatmap';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import React from 'react';

const HEAT_MONTH_PAD = 3;

function addMonths(monthStart: Date, delta: number): Date {
  return new Date(monthStart.getFullYear(), monthStart.getMonth() + delta, 1);
}

function mergeDailyCountMaps(...maps: Map<string, number>[]): Map<string, number> {
  const merged = new Map<string, number>();
  for (const map of maps) {
    for (const [ymd, count] of map) {
      merged.set(ymd, (merged.get(ymd) ?? 0) + count);
    }
  }
  return merged;
}

function eachYmdInRange(startYmd: string, endYmd: string): string[] {
  const out: string[] = [];
  const cursor = new Date(
    Number(startYmd.slice(0, 4)),
    Number(startYmd.slice(5, 7)) - 1,
    Number(startYmd.slice(8, 10)),
  );
  const end = new Date(
    Number(endYmd.slice(0, 4)),
    Number(endYmd.slice(5, 7)) - 1,
    Number(endYmd.slice(8, 10)),
  );
  while (cursor.getTime() <= end.getTime()) {
    out.push(formatYmd(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function buildHeatLevelByYmd(
  countByYmd: Map<string, number>,
  startYmd: string,
  endYmd: string,
): Map<string, number> {
  const validDayYmds = eachYmdInRange(startYmd, endYmd);
  const monthAvgMap = computeMonthlyAverageMap(validDayYmds, countByYmd);
  const levels = new Map<string, number>();
  for (const ymd of validDayYmds) {
    const count = countByYmd.get(ymd) ?? 0;
    levels.set(ymd, heatmapLevelFromMonthlyAverage(count, ymd.slice(0, 7), monthAvgMap));
  }
  return levels;
}

export function useTasksCalendarHeat(params: {
  boundary: TasksDayBoundary;
  logicalTodayYmd: string;
  todayMonthStart: Date;
  /** 已提交的换月偏移 */
  monthOffset: number;
  /** 滑动预览偏移，扩大预取窗口 */
  visibleMonthOffset: number;
  reloadToken: number;
}): { heatLevelByYmd: Map<string, number>; heatEpoch: number } {
  const {
    boundary,
    logicalTodayYmd,
    todayMonthStart,
    monthOffset,
    visibleMonthOffset,
    reloadToken,
  } = params;

  const [heatLevelByYmd, setHeatLevelByYmd] = React.useState<Map<string, number>>(
    () => new Map(),
  );
  const [heatEpoch, setHeatEpoch] = React.useState(0);

  const range = React.useMemo(() => {
    const lo = Math.min(monthOffset, visibleMonthOffset) - HEAT_MONTH_PAD;
    const hi = Math.max(monthOffset, visibleMonthOffset) + HEAT_MONTH_PAD;
    const start = addMonths(todayMonthStart, lo);
    const endMonth = addMonths(todayMonthStart, hi);
    const end = new Date(endMonth.getFullYear(), endMonth.getMonth() + 1, 0);
    const startYmd = formatYmd(start);
    const endYmdRaw = formatYmd(end);
    const endYmd = endYmdRaw > logicalTodayYmd ? logicalTodayYmd : endYmdRaw;
    return { startYmd, endYmd };
  }, [logicalTodayYmd, monthOffset, todayMonthStart, visibleMonthOffset]);

  React.useEffect(() => {
    if (reloadToken <= 0) return;
    if (!range.startYmd || !range.endYmd || range.startYmd > range.endYmd) {
      setHeatLevelByYmd(new Map());
      setHeatEpoch((n) => n + 1);
      return;
    }
    let cancelled = false;
    const idleId = requestIdleCallback(() => {
      void (async () => {
        try {
          const data = await fetchCompletionHeatmap({
            boundary,
            heatmapStart: range.startYmd,
            heatmapEnd: range.endYmd,
          });
          if (cancelled) return;
          const combined = mergeDailyCountMaps(data.frogCountByYmd, data.todoCountByYmd);
          setHeatLevelByYmd(buildHeatLevelByYmd(combined, range.startYmd, range.endYmd));
          setHeatEpoch((n) => n + 1);
        } catch (e) {
          console.warn('任务日历加载完成热力失败', e);
          if (!cancelled) {
            setHeatLevelByYmd(new Map());
            setHeatEpoch((n) => n + 1);
          }
        }
      })();
    });
    return () => {
      cancelled = true;
      cancelIdleCallback(idleId);
    };
  }, [boundary, logicalTodayYmd, range.endYmd, range.startYmd, reloadToken]);

  return { heatLevelByYmd, heatEpoch };
}
