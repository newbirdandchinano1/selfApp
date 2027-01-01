/**
 * 周/月任务图点选某日：优先用 series 点上的三类明细；
 * 旧 period-facts 缺字段时回落拉取当日 facts（不扫全表）。
 */
import type { ReviewDayFactItem, ReviewTasksDayPoint } from '@/lib/review/review-day-facts';
import { fetchReviewDayFacts } from '@/lib/review/review-page-api';
import { useEffect, useMemo, useState } from 'react';

export type ReviewTasksChartDayDetail = {
  ymd: string;
  frogs: ReviewDayFactItem[];
  todos: ReviewDayFactItem[];
  habits: ReviewDayFactItem[];
  loading: boolean;
  /** series 点或拉取结果任一已有三类列表 */
  hasBreakdown: boolean;
};

function pointHasBreakdown(point: ReviewTasksDayPoint): boolean {
  return (
    (point.frogs?.length ?? 0) + (point.todos?.length ?? 0) + (point.habits?.length ?? 0) > 0 ||
    point.frogs != null ||
    point.todos != null ||
    point.habits != null
  );
}

export function useReviewTasksChartDayDetail(
  selectedPoint: ReviewTasksDayPoint | null,
): ReviewTasksChartDayDetail | null {
  const [fetched, setFetched] = useState<{
    ymd: string;
    frogs: ReviewDayFactItem[];
    todos: ReviewDayFactItem[];
    habits: ReviewDayFactItem[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const ymd = selectedPoint?.ymd ?? null;
  const embeddedReady = selectedPoint != null && pointHasBreakdown(selectedPoint);

  useEffect(() => {
    if (!ymd || !selectedPoint) {
      setFetched(null);
      setLoading(false);
      return;
    }
    if (pointHasBreakdown(selectedPoint)) {
      setFetched(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFetched(null);
    void fetchReviewDayFacts(ymd)
      .then(facts => {
        if (cancelled) return;
        setFetched({
          ymd,
          frogs: facts.frogs ?? [],
          todos: facts.todos ?? [],
          habits: facts.habits ?? [],
        });
      })
      .catch(() => {
        if (cancelled) return;
        setFetched({ ymd, frogs: [], todos: [], habits: [] });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ymd, embeddedReady, selectedPoint]);

  return useMemo(() => {
    if (!selectedPoint || !ymd) return null;
    if (pointHasBreakdown(selectedPoint)) {
      const frogs = selectedPoint.frogs ?? [];
      const todos = selectedPoint.todos ?? [];
      const habits = selectedPoint.habits ?? [];
      return {
        ymd,
        frogs,
        todos,
        habits,
        loading: false,
        hasBreakdown: frogs.length + todos.length + habits.length > 0,
      };
    }
    if (fetched && fetched.ymd === ymd) {
      const { frogs, todos, habits } = fetched;
      return {
        ymd,
        frogs,
        todos,
        habits,
        loading: false,
        hasBreakdown: frogs.length + todos.length + habits.length > 0,
      };
    }
    return {
      ymd,
      frogs: [],
      todos: [],
      habits: [],
      loading,
      hasBreakdown: false,
    };
  }, [selectedPoint, ymd, fetched, loading]);
}
