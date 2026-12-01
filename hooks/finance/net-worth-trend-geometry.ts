/** 5.B.2 Domain：净资产趋势几何 */

export const NET_WORTH_TREND_CHART_W = 272;
export const NET_WORTH_TREND_CHART_H = 96;
/** 仅给折线描边与选中圆点半径留位；背景圆角单独绘制，不再靠加大 inset 躲裁切。 */
export const NET_WORTH_TREND_CHART_INSET = 8;

export type NetWorthTrendPoint = {
  value: number;
  dayKey: string;
  label: string;
};

export type NetWorthTrendGeometry = {
  points: Array<{ x: number; y: number }>;
  pathD: string;
  areaD: string;
};

export function buildNetWorthTrendGeometry(
  values: number[],
): NetWorthTrendGeometry | null {
  const w = NET_WORTH_TREND_CHART_W;
  const h = NET_WORTH_TREND_CHART_H;
  const inset = NET_WORTH_TREND_CHART_INSET;
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const rawSpan = max - min;
  const innerW = w - inset * 2;
  const innerH = h - inset * 2;
  const baselineY = h - inset;

  const flat = rawSpan <= 0;
  const yMin = flat ? min - 1 : min;
  const yMax = flat ? max + 1 : max;
  const span = yMax - yMin || 1;

  const points = values.map((value, i) => ({
    x: inset + (i / (values.length - 1)) * innerW,
    y: inset + (1 - (value - yMin) / span) * innerH,
  }));

  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  const areaD = `${pathD} L${last.x.toFixed(1)},${baselineY.toFixed(1)} L${first.x.toFixed(1)},${baselineY.toFixed(1)} Z`;

  return { points, pathD, areaD };
}

export function formatNetWorthTrendDayLabel(date: Date, isToday: boolean): string {
  if (isToday) return '今天';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function netWorthTrendIndexFromLocationX(
  locationX: number,
  plotWidth: number,
  pointCount: number,
): number {
  if (pointCount <= 1) return 0;
  if (plotWidth <= 0) return pointCount - 1;
  const inset = NET_WORTH_TREND_CHART_INSET;
  const innerW = NET_WORTH_TREND_CHART_W - inset * 2;
  const viewBoxX = (locationX / plotWidth) * NET_WORTH_TREND_CHART_W;
  const t = (viewBoxX - inset) / innerW;
  const clamped = Math.max(0, Math.min(1, t));
  return Math.round(clamped * (pointCount - 1));
}
