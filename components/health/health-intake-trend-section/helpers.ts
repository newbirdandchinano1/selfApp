import { HealthNutrientAccents } from '@/constants/design-tokens';
import { addDays as addDaysCore, formatYmd } from '@/lib/date';
import type { HealthRecordRow } from '@/lib/repositories/health/health.types';

import type { DayMetrics, MetricMode, RangeMode, TrendPoint } from './types';

export const CHART_W = 320;
export const CHART_H = 148;
export const CHART_INSET = 14;
export const VISIBLE_NODE_COUNT = 5;

export const METRIC_MODES: { key: MetricMode; label: string; color: string }[] = [
  { key: 'overall', label: '综合', color: '#10b981' },
  { key: 'hydration', label: '水分', color: HealthNutrientAccents.hydration },
  { key: 'protein', label: '蛋白质', color: HealthNutrientAccents.protein },
  { key: 'carbohydrate', label: '碳水', color: HealthNutrientAccents.carbohydrate },
  { key: 'calories', label: '热量', color: HealthNutrientAccents.calories },
];

export const RANGE_MODES: { key: RangeMode; label: string; days: number }[] = [
  { key: '7', label: '7 天', days: 7 },
  { key: '30', label: '30 天', days: 30 },
];

export function getWindowSize(rangeMode: RangeMode) {
  return RANGE_MODES.find((item) => item.key === rangeMode)?.days ?? 30;
}

export function normalizeDate(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function formatLocalYmd(d: Date) {
  return formatYmd(d);
}

export function formatDateLabel(d: Date) {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatTrendDayLabel(d: Date, logicalToday: Date) {
  if (formatLocalYmd(d) === formatLocalYmd(logicalToday)) return '今天';
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatWindowRangeLabel(start: Date, end: Date) {
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  if (sameMonth) {
    return `${end.getFullYear()}年${end.getMonth() + 1}月${start.getDate()}日 - ${end.getDate()}日`;
  }
  if (sameYear) {
    return `${end.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 - ${end.getMonth() + 1}月${end.getDate()}日`;
  }
  return `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 - ${end.getFullYear()}年${end.getMonth() + 1}月${end.getDate()}日`;
}

export function buildTrendWindow(end: Date, windowSize: number, logicalToday: Date, historyStart: Date) {
  const normalizedEnd = end > logicalToday ? logicalToday : end;
  let start = addDays(normalizedEnd, -(windowSize - 1));
  if (start < historyStart) start = historyStart;
  return { start, end: normalizedEnd };
}

export function canShiftWindowOlder(windowEnd: Date, windowSize: number, historyStart: Date) {
  const { start } = buildTrendWindow(windowEnd, windowSize, windowEnd, historyStart);
  return start > historyStart;
}

export function canShiftWindowNewer(windowEnd: Date, logicalToday: Date) {
  return windowEnd < logicalToday;
}

export function calcPercent(value: number, target: number) {
  if (!Number.isFinite(target) || target <= 0) return 0;
  return Math.min(100, Math.round((value / target) * 100));
}

export function addDays(base: Date, delta: number) {
  return normalizeDate(addDaysCore(base, delta));
}

export function sumDayTotals(dayRows: HealthRecordRow[]) {
  let hydration = 0;
  let protein = 0;
  let carbohydrate = 0;
  let calories = 0;
  for (const row of dayRows) {
    hydration += Number(row.hydration ?? 0);
    protein += Number(row.protein ?? 0);
    carbohydrate += Number(row.carbohydrate ?? 0);
    calories += Number(row.calories ?? 0);
  }
  return { hydration, protein, carbohydrate, calories };
}

/** 与每周趋势一致：记录缺目标（后端已拆到 health_daily_targets）时回退全局目标 */
export function resolveDayTargets(latest: HealthRecordRow) {
  const fallback = getResolvedGlobalIntakeTargets();
  const pick = (raw: number | null | undefined, fallbackValue: number) => {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return n;
    return Math.max(0, fallbackValue);
  };
  return {
    hydrationTarget: pick(latest.target_hydration, fallback.hydrationMl),
    proteinTarget: pick(latest.target_protein, fallback.proteinG),
    carbohydrateTarget: pick(latest.target_carbohydrate, fallback.carbohydrateG),
    caloriesTarget: pick(latest.target_calories, fallback.caloriesKcal),
  };
}

export function healthRowYmd(row: HealthRecordRow): string {
  const raw = typeof row.record_date === 'string' ? row.record_date.trim() : '';
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : raw;
}

export function compareUpdatedDesc(a: HealthRecordRow, b: HealthRecordRow) {
  return b.updated_at.localeCompare(a.updated_at);
}

export function buildDayMetricsMap(
  records: HealthRecordRow[],
  completionMap: Map<string, 'full' | 'partial'>,
): Map<string, DayMetrics> {
  const datesByDay = new Map<string, HealthRecordRow[]>();
  for (const row of records) {
    const ymd = healthRowYmd(row);
    if (!ymd) continue;
    const bucket = datesByDay.get(ymd);
    if (bucket) bucket.push(row);
    else datesByDay.set(ymd, [row]);
  }

  const map = new Map<string, DayMetrics>();
  for (const [ymd, dayRows] of datesByDay) {
    const totals = sumDayTotals(dayRows);
    const latest = [...dayRows].sort(compareUpdatedDesc)[0];
    if (!latest) continue;

    const { hydrationTarget, proteinTarget, carbohydrateTarget, caloriesTarget } = resolveDayTargets(latest);

    const metricPercents = {
      hydration: calcPercent(totals.hydration, hydrationTarget),
      protein: calcPercent(totals.protein, proteinTarget),
      carbohydrate: calcPercent(totals.carbohydrate, carbohydrateTarget),
      calories: calcPercent(totals.calories, caloriesTarget),
    };

    map.set(ymd, {
      hydration: totals.hydration,
      protein: totals.protein,
      carbohydrate: totals.carbohydrate,
      calories: totals.calories,
      hydrationTarget,
      proteinTarget,
      carbohydrateTarget,
      caloriesTarget,
      metricPercents,
      overallPercent: Math.round(
        (metricPercents.hydration +
          metricPercents.protein +
          metricPercents.carbohydrate +
          metricPercents.calories) /
          4,
      ),
      hasRecord: true,
      completion: completionMap.get(ymd),
    });
  }
  return map;
}

export function buildTrendPoints(
  windowEnd: Date,
  rangeStart: Date,
  dayMetricsMap: Map<string, DayMetrics>,
  metricMode: MetricMode,
  logicalToday: Date,
): TrendPoint[] {
  const points: TrendPoint[] = [];
  let cursor = new Date(rangeStart);
  while (cursor <= windowEnd) {
    const key = formatLocalYmd(cursor);
    const metrics = dayMetricsMap.get(key) ?? null;
    const value =
      metricMode === 'overall'
        ? metrics?.overallPercent ?? 0
        : metrics?.metricPercents[metricMode] ?? 0;
    points.push({
      key,
      date: new Date(cursor),
      label: formatTrendDayLabel(cursor, logicalToday),
      value,
      hasRecord: metrics?.hasRecord ?? false,
      metrics,
    });
    cursor = addDays(cursor, 1);
  }
  return points;
}

export function trendIndexFromLocationX(locationX: number, plotWidth: number, pointCount: number) {
  if (pointCount <= 1) return 0;
  if (plotWidth <= 0) return pointCount - 1;
  const innerW = CHART_W - CHART_INSET * 2;
  const viewBoxX = (locationX / plotWidth) * CHART_W;
  const t = (viewBoxX - CHART_INSET) / innerW;
  const clamped = Math.max(0, Math.min(1, t));
  return Math.round(clamped * (pointCount - 1));
}

export function getSparseTrendNodeIndices(length: number, count = VISIBLE_NODE_COUNT) {
  if (length <= 0) return [];
  if (length === 1) return [0];
  const n = Math.min(count, length);
  const indices = new Set<number>();
  for (let k = 0; k < n; k++) {
    indices.add(Math.round((k * (length - 1)) / (n - 1)));
  }
  return [...indices].sort((a, b) => a - b);
}

export function buildTrendChartGeometry(points: TrendPoint[]) {
  const w = CHART_W;
  const h = CHART_H;
  const inset = CHART_INSET;
  if (points.length < 2) return null;

  const innerW = w - inset * 2;
  const innerH = h - inset * 2;
  const baselineY = h - inset;
  const maxValue = 100;
  const minValue = 0;
  const span = maxValue - minValue || 1;

  const chartPoints = points.map((point, i) => ({
    x: inset + (i / (points.length - 1)) * innerW,
    y: inset + (1 - (point.value - minValue) / span) * innerH,
    raw: point,
  }));

  const pathD = chartPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const first = chartPoints[0];
  const last = chartPoints[chartPoints.length - 1];
  const areaD = `${pathD} L${last.x.toFixed(1)},${baselineY.toFixed(1)} L${first.x.toFixed(1)},${baselineY.toFixed(1)} Z`;

  return { points: chartPoints, pathD, areaD };
}
