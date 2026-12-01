/** 周复盘网格纯工具（1.F.1b）：只做展示用的日期/星期拆解。 */

export function clockLabel(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function ymdDayNumber(ymd: string): string {
  const day = Number(ymd.slice(8, 10));
  return Number.isFinite(day) ? String(day) : ymd.slice(8, 10);
}

export function ymdWeekdayLabel(label: string): string {
  return label.split(' ')[1] ?? '';
}