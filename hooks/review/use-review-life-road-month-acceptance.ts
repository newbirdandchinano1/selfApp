/**
 * 月复盘道路详情：加载与「我的道路」Hub 同口径的本月达标清单。
 */
import {
  EMPTY_REVIEW_MONTH_ACCEPTANCE,
  loadReviewMonthAcceptanceForYmd,
  type ReviewMonthAcceptanceBundle,
} from '@/lib/life-road/load-review-month-acceptance';
import { useCallback, useEffect, useState } from 'react';

export function useReviewLifeRoadMonthAcceptance(opts: {
  enabled: boolean;
  monthStartYmd: string | null | undefined;
}): {
  loading: boolean;
  bundle: ReviewMonthAcceptanceBundle;
  reload: () => void;
} {
  const { enabled, monthStartYmd } = opts;
  const [loading, setLoading] = useState(false);
  const [bundle, setBundle] = useState<ReviewMonthAcceptanceBundle>(EMPTY_REVIEW_MONTH_ACCEPTANCE);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!enabled || !monthStartYmd?.trim()) {
      setBundle(EMPTY_REVIEW_MONTH_ACCEPTANCE);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void loadReviewMonthAcceptanceForYmd(monthStartYmd)
      .then((next) => {
        if (cancelled) return;
        setBundle(next);
      })
      .catch(() => {
        if (cancelled) return;
        setBundle(EMPTY_REVIEW_MONTH_ACCEPTANCE);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, monthStartYmd, tick]);

  return { loading, bundle, reload };
}
