/**
 * 月复盘道路详情：本地读取当月达标清单（与 Hub / 编辑页同口径）。
 * 读取前尽量把该月节点（含清单）补传到服务端，供 period-facts 消费。
 */
import {
  acceptanceProgress,
  parseAcceptanceCriteria,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import { ensureMonthLifeRoadNodeOnServer } from '@/lib/life-road/push-local-life-road-nodes';
import { getLifeRoadNodesLocal } from '@/lib/repositories/life-road';
import type { ReviewLifeRoadAcceptanceItem } from '@/lib/review/review-life-road-facts';

export type ReviewMonthAcceptanceBundle = {
  monthTitle: string | null;
  items: ReviewLifeRoadAcceptanceItem[];
  done: number;
  total: number;
};

export const EMPTY_REVIEW_MONTH_ACCEPTANCE: ReviewMonthAcceptanceBundle = {
  monthTitle: null,
  items: [],
  done: 0,
  total: 0,
};

function toReviewItems(items: LifeRoadAcceptanceItem[]): ReviewLifeRoadAcceptanceItem[] {
  return items.map((it) => {
    const row: ReviewLifeRoadAcceptanceItem = {
      id: it.id,
      text: it.text,
      done: it.done,
      priority: it.priority,
    };
    if (it.children?.length) row.children = toReviewItems(it.children);
    return row;
  });
}

/** periodYmd：月复盘起日 `YYYY-MM-01`，或月内任意日 */
export async function loadReviewMonthAcceptanceForYmd(
  periodYmd: string,
): Promise<ReviewMonthAcceptanceBundle> {
  const ymd = periodYmd.trim();
  const m = /^(\d{4})-(\d{2})/.exec(ymd);
  if (!m) return EMPTY_REVIEW_MONTH_ACCEPTANCE;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return EMPTY_REVIEW_MONTH_ACCEPTANCE;
  }

  try {
    // 先把本机该月节点（含达标清单）补传到服务端；失败不挡本地展示
    await ensureMonthLifeRoadNodeOnServer(year, month).catch(() => false);

    const nodes = await getLifeRoadNodesLocal();
    const monthNode =
      nodes.find(
        (n) =>
          n.kind === 'month' &&
          n.calendar_year === year &&
          n.month === month &&
          n.status !== 'dropped',
      ) ?? null;
    if (!monthNode) return EMPTY_REVIEW_MONTH_ACCEPTANCE;

    const parsed = parseAcceptanceCriteria(monthNode.extra_data);
    const { done, total } = acceptanceProgress(parsed);
    return {
      monthTitle: monthNode.title?.trim() || null,
      items: toReviewItems(parsed),
      done,
      total,
    };
  } catch {
    return EMPTY_REVIEW_MONTH_ACCEPTANCE;
  }
}
