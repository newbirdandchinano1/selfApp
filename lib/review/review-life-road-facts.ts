/**
 * 复盘「我的道路」结构化事实：类型 + empty。
 * 加载权威在后端 period-facts（lifeRoad 字段）；App 禁止再 getTasks 拼道路卡。
 */
import {
  type LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import type { RoadWeekTasksEmptyReason } from '@/lib/life-road/road-week-tasks';
import type {
  ReviewLifeRoadProgressGrain,
  ReviewLifeRoadProgressPoint,
} from '@/lib/review/review-life-road-progress';

export type { ReviewLifeRoadProgressGrain, ReviewLifeRoadProgressPoint } from '@/lib/review/review-life-road-progress';

/** 月达标清单条目（period-facts.lifeRoad；对齐 life-road acceptance_criteria） */
export type ReviewLifeRoadAcceptanceItem = {
  id: string;
  text: string;
  done: boolean;
  priority: 'p0' | 'p1' | 'p2' | 'p3' | 'p4';
  children?: ReviewLifeRoadAcceptanceItem[];
};

export type ReviewLifeRoadFacts = {
  monthTitle: string | null;
  monthStatus: LifeRoadNodeStatus | null;
  monthStatusLabel: string | null;
  /** 如「12月」 */
  monthLabel: string;
  monthNote: string | null;
  weekRangeLabel: string | null;
  weekDone: number;
  weekTotal: number;
  /** 本周推进标题预览（最多 3） */
  weekTitles: string[];
  /** 本月绑定项目下任务完成数（月卡主轴） */
  monthDone: number;
  monthTotal: number;
  monthProjectCount: number;
  /** 本月已完成项目数 */
  monthProjectsDone: number;
  monthProgressPercent: number | null;
  emptyReason: RoadWeekTasksEmptyReason;
  /** 周/月累计推进序列（日粒或周粒） */
  progressSeries: ReviewLifeRoadProgressPoint[];
  progressGrain: ReviewLifeRoadProgressGrain | null;
  /** 本月达标清单（任务树）；无清单时为空数组 */
  acceptanceItems: ReviewLifeRoadAcceptanceItem[];
};

export type LoadReviewLifeRoadFactsOpts = {
  /** 填累计推进序列的闭区间；不传则不建序列 */
  seriesRange?: { startYmd: string; endYmd: string };
  /** day=按日（周卡）；week=按月第1–4周（月卡） */
  seriesGrain?: ReviewLifeRoadProgressGrain;
};

export function emptyReviewLifeRoadFacts(opts?: { monthLabel?: string }): ReviewLifeRoadFacts {
  return {
    monthTitle: null,
    monthStatus: null,
    monthStatusLabel: null,
    monthLabel: opts?.monthLabel ?? '',
    monthNote: null,
    weekRangeLabel: null,
    weekDone: 0,
    weekTotal: 0,
    weekTitles: [],
    monthDone: 0,
    monthTotal: 0,
    monthProjectCount: 0,
    monthProjectsDone: 0,
    monthProgressPercent: null,
    emptyReason: 'no_month_goal',
    progressSeries: [],
    progressGrain: null,
    acceptanceItems: [],
  };
}

function monthLabelFromYmd(ymd: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(ymd.trim());
  if (!m) return '';
  return `${Number(m[2])}月`;
}

/**
 * @deprecated 道路事实由 `fetchReviewPeriodFacts` 的 `facts.lifeRoad` 提供。
 * 保留空壳以免旧调用崩；不再本地全表扫。
 */
export async function loadReviewLifeRoadFacts(
  ymd: string,
  _opts?: LoadReviewLifeRoadFactsOpts,
): Promise<ReviewLifeRoadFacts> {
  return emptyReviewLifeRoadFacts({ monthLabel: monthLabelFromYmd(ymd) });
}

export function reviewLifeRoadHasStructure(lifeRoad: ReviewLifeRoadFacts | null | undefined): boolean {
  if (!lifeRoad) return false;
  return Boolean(
    lifeRoad.monthTitle ||
      lifeRoad.weekTotal > 0 ||
      lifeRoad.monthProjectCount > 0 ||
      lifeRoad.monthTotal > 0 ||
      (lifeRoad.acceptanceItems?.length ?? 0) > 0,
  );
}
