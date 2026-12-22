/**
 * 内置事实维度「AI 观察与复盘建议」：调 Agent L1，失败回退本地规则文案。
 */
import {
  buildReviewBuiltinObservation,
  buildReviewBuiltinObservationFactsText,
  type ReviewFactBuiltinKey,
} from '@/hooks/review/review-builtin-observation';
import type { ReviewDayFacts, ReviewFactsScope } from '@/lib/review/review-day-facts';
import { moduleObservationReview } from '@/lib/zhipu-image-parse';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type ReviewBuiltinObservationSource = 'ai' | 'fallback' | 'empty';

export type UseReviewBuiltinObservationResult = {
  observation: string;
  tips: string[];
  busy: boolean;
  source: ReviewBuiltinObservationSource;
  refresh: () => void;
};

export function useReviewBuiltinObservation(opts: {
  moduleKey: ReviewFactBuiltinKey | null;
  scope: ReviewFactsScope;
  periodLabel: string;
  facts: ReviewDayFacts | null;
  columnFactsText?: string | null;
  enabled?: boolean;
}): UseReviewBuiltinObservationResult {
  const { moduleKey, scope, periodLabel, facts, columnFactsText, enabled = true } = opts;

  const fallback = useMemo(() => {
    if (!moduleKey) return '';
    return buildReviewBuiltinObservation(moduleKey, scope, facts);
  }, [moduleKey, scope, facts]);

  const factsText = useMemo(() => {
    if (!moduleKey) return null;
    return buildReviewBuiltinObservationFactsText(moduleKey, scope, facts, columnFactsText);
  }, [moduleKey, scope, facts, columnFactsText]);

  const [observation, setObservation] = useState(fallback);
  const [tips, setTips] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<ReviewBuiltinObservationSource>(
    fallback ? 'fallback' : 'empty',
  );
  const [refreshToken, setRefreshToken] = useState(0);
  const reqSeq = useRef(0);

  useEffect(() => {
    setObservation(fallback);
    setTips([]);
    setSource(fallback ? 'fallback' : 'empty');
  }, [fallback]);

  useEffect(() => {
    if (!enabled || !moduleKey) return;
    const text = (factsText ?? '').trim();
    if (!text) {
      setObservation(fallback);
      setTips([]);
      setSource(fallback ? 'fallback' : 'empty');
      setBusy(false);
      return;
    }

    const seq = ++reqSeq.current;
    let cancelled = false;
    setBusy(true);

    void (async () => {
      const result = await moduleObservationReview({
        moduleKey,
        scope,
        periodLabel,
        factsText: text,
      });
      if (cancelled || seq !== reqSeq.current) return;
      if (result.ok) {
        setObservation(result.data.observation);
        setTips(result.data.tips ?? []);
        setSource('ai');
      } else {
        setObservation(fallback);
        setTips([]);
        setSource(fallback ? 'fallback' : 'empty');
      }
      setBusy(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, moduleKey, scope, periodLabel, factsText, fallback, refreshToken]);

  const refresh = useCallback(() => {
    setRefreshToken(n => n + 1);
  }, []);

  return { observation, tips, busy, source, refresh };
}
