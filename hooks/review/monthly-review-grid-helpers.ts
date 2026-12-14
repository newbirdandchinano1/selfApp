/** 月复盘网格纯工具（1.F.1a）：日期拆解、热力色阶、月份标签等，无业务状态。 */
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';

/** 设计稿 `.heat-grid`：14 列连续点阵 */
export const HEAT_COLS = 14;

export function clockLabel(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function parseYmdParts(ymd: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function daysInMonth(monthStartYmd: string): number {
  const parts = parseYmdParts(monthStartYmd);
  if (!parts) return 30;
  return new Date(parts.y, parts.m, 0).getDate();
}

export function formatMonthTitle(monthStartYmd: string): string {
  const parts = parseYmdParts(monthStartYmd);
  if (!parts) return monthStartYmd;
  return `${parts.y} 年 ${parts.m} 月`;
}

export function ymdOf(monthStartYmd: string, day: number): string {
  const parts = parseYmdParts(monthStartYmd);
  if (!parts) return monthStartYmd;
  return `${parts.y}-${String(parts.m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function dailyFillLevel(fields: ReviewFieldValues): number {
  const values = Object.values(fields)
    .map(v => (v ?? '').trim())
    .filter(Boolean);
  if (values.length === 0) return 0;
  const chars = values.join('').length;
  if (values.length >= 6 || chars >= 240) return 4;
  if (values.length >= 4) return 3;
  if (values.length >= 2) return 2;
  return 1;
}

/** 热力档位文案（与 dailyFillLevel 0～4 对齐，展示时合并为 4 档） */
export function heatLevelLabel(level: number): string {
  if (level <= 0) return '未记录';
  if (level === 1) return '轻记录';
  if (level <= 3) return '较完整';
  return '完整复盘';
}

export const HEAT_LEGEND_STEPS = [
  { level: 0, label: '未记录' },
  { level: 1, label: '轻记录' },
  { level: 2, label: '较完整' },
  { level: 4, label: '完整' },
] as const;

export type MonthlyHeatCell = {
  key: string;
  ymd?: string;
  day?: number;
  level: number;
  future: boolean;
  today: boolean;
};

/** 把日复盘填充度铺成 14 列热力点阵（右侧补齐空白尾格）。 */
export function buildMonthlyHeatRows(
  dailyEntries: Array<{ ymd: string; fields: ReviewFieldValues }>,
  monthStartYmd: string,
  todayYmd: string,
  totalDays: number,
): MonthlyHeatCell[][] {
  const levelByYmd = new Map<string, number>();
  for (const entry of dailyEntries) {
    levelByYmd.set(entry.ymd, dailyFillLevel(entry.fields));
  }
  const cells: MonthlyHeatCell[] = [];
  for (let day = 1; day <= totalDays; day++) {
    const ymd = ymdOf(monthStartYmd, day);
    cells.push({
      key: ymd,
      ymd,
      day,
      level: levelByYmd.get(ymd) ?? 0,
      future: ymd > todayYmd,
      today: ymd === todayYmd,
    });
  }
  while (cells.length % HEAT_COLS !== 0) {
    cells.push({ key: `tail-${cells.length}`, level: -1, future: false, today: false });
  }
  const rows: MonthlyHeatCell[][] = [];
  for (let i = 0; i < cells.length; i += HEAT_COLS) rows.push(cells.slice(i, i + HEAT_COLS));
  return rows;
}