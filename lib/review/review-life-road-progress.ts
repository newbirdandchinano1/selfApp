/**
 * 复盘「我的道路」累计推进序列（纯函数，无 React / SQLite）。
 * 仅供 Data 层 facts 装载；UI 图表洞察见 components/review/review-life-road-progress-chart。
 */
import { parseYmd } from '@/lib/date';

export type ReviewLifeRoadProgressGrain = 'day' | 'week';

export type ReviewLifeRoadProgressPoint = {
  key: string;
  label: string;
  /** 当日 / 当周新增完成数 */
  added: number;
  /** 累计完成数 */
  cumulative: number;
};

const WEEKDAY_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

function weekdayFullLabel(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return ymd;
  return WEEKDAY_FULL[d.getDay()] ?? ymd;
}

/** 从「完成日 → 新增数」生成按日累计序列 */
export function buildLifeRoadDayProgressSeries(
  days: string[],
  addedByDay: Map<string, number>,
): ReviewLifeRoadProgressPoint[] {
  let cumulative = 0;
  return days.map(ymd => {
    const added = Math.max(0, addedByDay.get(ymd) ?? 0);
    cumulative += added;
    return {
      key: ymd,
      label: weekdayFullLabel(ymd),
      added,
      cumulative,
    };
  });
}

/** 按日号切第1–4周（1–7 / 8–14 / 15–21 / 22+），与财务月图同口径 */
export function buildLifeRoadMonthWeekProgressSeries(
  addedByDay: Map<string, number>,
): ReviewLifeRoadProgressPoint[] {
  const buckets = [
    { key: 'W1', label: '第1周', added: 0 },
    { key: 'W2', label: '第2周', added: 0 },
    { key: 'W3', label: '第3周', added: 0 },
    { key: 'W4', label: '第4周', added: 0 },
  ];
  for (const [ymd, n] of addedByDay) {
    const day = Number(ymd.slice(8, 10));
    if (!Number.isFinite(day) || day < 1) continue;
    const idx = Math.min(3, Math.floor((day - 1) / 7));
    buckets[idx]!.added += Math.max(0, n);
  }
  let cumulative = 0;
  return buckets.map(b => {
    cumulative += b.added;
    return {
      key: b.key,
      label: b.label,
      added: b.added,
      cumulative,
    };
  });
}
