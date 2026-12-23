/**
 * 周复盘道路详情：加载与「我的道路」Hub 同口径的完整本周推进树。
 */
import {
  EMPTY_ROAD_WEEK_PROGRESS_TREE,
  loadRoadWeekProgressTreeForYmd,
  weeklyReviewAnchorYmd,
  type RoadWeekProgressTree,
} from '@/lib/life-road/load-road-week-progress-tree';
import { useCallback, useEffect, useState } from 'react';

export function useReviewLifeRoadWeekTree(opts: {
  enabled: boolean;
  weekStartYmd: string | null | undefined;
}): {
  loading: boolean;
  tree: RoadWeekProgressTree;
  reload: () => void;
} {
  const { enabled, weekStartYmd } = opts;
  const [loading, setLoading] = useState(false);
  const [tree, setTree] = useState<RoadWeekProgressTree>(EMPTY_ROAD_WEEK_PROGRESS_TREE);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!enabled || !weekStartYmd?.trim()) {
      setTree(EMPTY_ROAD_WEEK_PROGRESS_TREE);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const anchor = weeklyReviewAnchorYmd(weekStartYmd);
    void loadRoadWeekProgressTreeForYmd(anchor)
      .then((next) => {
        if (cancelled) return;
        setTree(next);
      })
      .catch(() => {
        if (cancelled) return;
        setTree(EMPTY_ROAD_WEEK_PROGRESS_TREE);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, weekStartYmd, tick]);

  return { loading, tree, reload };
}
