/**
 * AI 复盘分析业务 Hook（2.F.5）：无 JSX。
 * 图表/文案纯规则 → review-ai-analysis-derived。
 */
import type { DailyEntry } from '@/hooks/review/review-utils';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import {
  buildAreaPath,
  buildEnergySeries,
  buildMoodSeries,
  buildReviewAiHeadline,
  buildReviewAiHeroTags,
  buildReviewAiOverviewBody,
  buildSeriesPath,
  listFilledDimensions,
  parseReviewAiText,
  REVIEW_AI_SHIMMER_MS,
  seriesPoints,
  suggestListTitle,
  weekEndYmdFromStart,
} from '@/hooks/review/review-ai-analysis-derived';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  generateReviewAiAnalysis,
  reviewCanRunAiAnalysis,
  type ReviewAiScope,
} from '@/lib/review/review-ai-analysis';
import {
  enrichReviewTodoPrefill,
  hrefForReviewAiSuggestion,
} from '@/lib/review/review-ai-quick-create';
import {
  formatReviewAiPayloadForCopy,
  type ReviewAiPayload,
  type ReviewAiSuggestion,
  type ReviewAiSuggestionAction,
} from '@/lib/review/review-ai-sections';
import { listDailyReviewsBetween } from '@/lib/repositories/insights/daily-review-journal';
import {
  parseDailyReviewJournal,
  type ReviewFieldValues,
} from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type ReviewAiAnalysisScreenProps = {
  visible: boolean;
  onClose: () => void;
  scope: ReviewAiScope;
  scopeLabel: string;
  weekNo: number;
  periodLabel: string;
  weekStartYmd: string;
  /** 日：当日；周：周起始；月：月初。用于 coaching 拼 facts */
  periodYmd?: string;
  template: ReviewDimensionTemplate[];
  fields: ReviewFieldValues;
  dailyEntries: DailyEntry[];
  initialText: string | null;
  canEdit: boolean;
  onPersist: (text: string) => Promise<void> | void;
};

export type ReviewAiAnalysisScreenModel = ReviewAiAnalysisScreenProps & {
  busy: boolean;
  phase: 'idle' | 'shimmer' | 'reveal';
  text: string;
  hasBody: boolean;
  showMotion: boolean;
  streamReady: boolean;
  headlineDone: boolean;
  bodyDone: boolean;
  createPickerIndex: number | null;
  createPickerItem: ReviewAiSuggestion | null;
  createPickerOpen: boolean;
  payload: ReviewAiPayload;
  heroTags: string[];
  headline: string;
  overviewBody: string;
  moodValues: (number | null)[];
  energyValues: (number | null)[];
  suggestionItems: ReviewAiSuggestion[];
  tryListTitle: string;
  chartMoodPath: string;
  chartMoodArea: string;
  chartEnergyPath: string;
  moodPts: { x: number; y: number }[];
  energyPts: { x: number; y: number }[];
  moodEnd: { x: number; y: number } | undefined;
  energyEnd: { x: number; y: number } | undefined;
  showShimmer: boolean;
  showContent: boolean;
  cardsAnimate: boolean;
  generate: () => void;
  writeIn: () => void;
  handleClose: () => void;
  copyText: () => void;
  openCreatePicker: (index: number) => void;
  closeCreatePicker: () => void;
  confirmSuggestionCreate: (action: ReviewAiSuggestionAction) => void;
  setHeadlineDone: (done: boolean) => void;
  setBodyDone: (done: boolean) => void;
};

export function useReviewAiAnalysisScreen(
  props: ReviewAiAnalysisScreenProps,
): ReviewAiAnalysisScreenModel {
  const {
    visible,
    onClose,
    scope,
    scopeLabel,
    weekNo,
    periodLabel,
    weekStartYmd,
    periodYmd,
    template,
    fields,
    dailyEntries,
    initialText,
    canEdit,
    onPersist,
  } = props;

  const router = useRouter();
  const { animate: motionOk } = useFoldMotionGate();

  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [moodByYmd, setMoodByYmd] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<'idle' | 'shimmer' | 'reveal'>('idle');
  const [streamReady, setStreamReady] = useState(false);
  const [headlineDone, setHeadlineDone] = useState(false);
  const [bodyDone, setBodyDone] = useState(false);
  const [createPickerIndex, setCreatePickerIndex] = useState<number | null>(null);
  const revealTokenRef = useRef(0);
  const busyRef = useRef(false);
  const shimmerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setBusySafe = useCallback((next: boolean) => {
    busyRef.current = next;
    setBusy(next);
  }, []);

  const text = draft ?? initialText ?? '';
  const hasBody = text.trim().length > 0;
  const showMotion = motionOk && visible;

  useEffect(() => {
    if (!visible || !weekStartYmd) return;
    let cancelled = false;
    const endYmd = weekEndYmdFromStart(weekStartYmd);

    void (async () => {
      try {
        const rows = await listDailyReviewsBetween(weekStartYmd, endYmd);
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const row of rows) {
          const mood = parseDailyReviewJournal(row.body ?? '', []).meta.mood;
          if (mood) map[row.record_date_ymd] = mood;
        }
        setMoodByYmd(map);
      } catch {
        if (!cancelled) setMoodByYmd({});
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, weekStartYmd]);

  const resetStreamFlags = useCallback(() => {
    setStreamReady(false);
    setHeadlineDone(false);
    setBodyDone(false);
  }, []);

  const startRevealNow = useCallback(() => {
    resetStreamFlags();
    setPhase('reveal');
    requestAnimationFrame(() => setStreamReady(true));
  }, [resetStreamFlags]);

  useEffect(() => {
    if (!visible) {
      setPhase('idle');
      setDraft(null);
      setBusySafe(false);
      resetStreamFlags();
      if (shimmerTimerRef.current) {
        clearTimeout(shimmerTimerRef.current);
        shimmerTimerRef.current = null;
      }
      return;
    }
    if (busyRef.current) return;
    if ((initialText ?? '').trim()) {
      revealTokenRef.current += 1;
      startRevealNow();
    } else {
      setPhase('idle');
      resetStreamFlags();
    }
  }, [initialText, resetStreamFlags, setBusySafe, startRevealNow, visible]);

  const payload = useMemo(() => parseReviewAiText(text), [text]);
  const filledDimensions = useMemo(() => listFilledDimensions(template, fields), [fields, template]);
  const heroTags = useMemo(
    () => buildReviewAiHeroTags({ payload, filledDimensions, scope }),
    [filledDimensions, payload, scope],
  );
  const headline = useMemo(
    () => buildReviewAiHeadline({ payload, filledDimensions, scope }),
    [filledDimensions, payload, scope],
  );
  const overviewBody = useMemo(
    () => buildReviewAiOverviewBody({ payload, periodLabel }),
    [payload, periodLabel],
  );
  const moodValues = useMemo(() => buildMoodSeries(dailyEntries, moodByYmd), [dailyEntries, moodByYmd]);
  const energyValues = useMemo(() => buildEnergySeries(dailyEntries), [dailyEntries]);
  const suggestionItems = payload.suggestions;
  const tryListTitleValue = suggestListTitle(scope);

  const generate = useCallback(async () => {
    if (!canEdit) {
      toast.error(scope === 'daily' ? '当前日期不可编辑，无法生成分析' : '请在每周复盘日生成 AI 分析');
      return;
    }
    const gate = reviewCanRunAiAnalysis({ scope, template, fields });
    if (!gate.ok) {
      toast.error(gate.reason);
      return;
    }
    const token = ++revealTokenRef.current;
    setBusySafe(true);
    resetStreamFlags();
    setPhase('shimmer');
    const startedAt = Date.now();
    try {
      const result = await generateReviewAiAnalysis({
        scope,
        periodLabel,
        template,
        fields,
        periodYmd: (periodYmd || weekStartYmd || '').trim() || undefined,
      });
      if (revealTokenRef.current !== token) return;
      setDraft(result);
      await onPersist(result);
      const remain = motionOk ? Math.max(0, REVIEW_AI_SHIMMER_MS - (Date.now() - startedAt)) : 0;
      if (remain > 0) {
        await new Promise<void>((resolve) => {
          shimmerTimerRef.current = setTimeout(resolve, remain);
        });
      }
      if (revealTokenRef.current !== token) return;
      startRevealNow();
      toast.success('已生成新的 AI 分析');
    } catch (e) {
      console.warn('review ai analysis', e);
      toast.error(toUserMessage(e, '生成失败，请检查网络后重试'));
      if (revealTokenRef.current !== token) return;
      if ((draft ?? initialText ?? '').trim()) startRevealNow();
      else setPhase('idle');
    } finally {
      if (revealTokenRef.current === token) setBusySafe(false);
    }
  }, [
    canEdit,
    draft,
    fields,
    initialText,
    motionOk,
    onPersist,
    periodLabel,
    periodYmd,
    resetStreamFlags,
    scope,
    setBusySafe,
    startRevealNow,
    template,
    weekStartYmd,
  ]);

  const writeIn = useCallback(async () => {
    if (!text.trim()) {
      await generate();
      return;
    }
    try {
      await onPersist(text);
      toast.success('已写入 AI 分析');
    } catch (e) {
      console.warn('review ai persist', e);
      toast.error(toUserMessage(e, '写入失败，请稍后重试'));
    }
  }, [generate, onPersist, text]);

  const handleClose = useCallback(() => {
    revealTokenRef.current += 1;
    setBusySafe(false);
    setCreatePickerIndex(null);
    setDraft(null);
    setPhase('idle');
    onClose();
  }, [onClose, setBusySafe]);

  const copyText = useCallback(async () => {
    const readable = formatReviewAiPayloadForCopy(payload) || text.trim();
    if (!readable) {
      toast.error('还没有可复制的内容');
      return;
    }
    await Clipboard.setStringAsync(readable);
    toast.success('已复制分析');
  }, [payload, text]);

  const openCreatePicker = useCallback(
    (index: number) => {
      if (!suggestionItems[index]) return;
      setCreatePickerIndex(index);
    },
    [suggestionItems],
  );

  const closeCreatePicker = useCallback(() => {
    setCreatePickerIndex(null);
  }, []);

  const confirmSuggestionCreate = useCallback(
    (action: ReviewAiSuggestionAction) => {
      const index = createPickerIndex;
      const item = index != null ? suggestionItems[index] : null;
      setCreatePickerIndex(null);
      if (!item) return;
      handleClose();
      void (async () => {
        let todoPrefill = null;
        if (action === 'todo') {
          toast.info('正在结构化待办…');
          todoPrefill = await enrichReviewTodoPrefill(item);
        }
        setTimeout(() => {
          router.push(hrefForReviewAiSuggestion(item, action, todoPrefill));
        }, 320);
      })();
    },
    [createPickerIndex, handleClose, router, suggestionItems],
  );

  const createPickerItem =
    createPickerIndex != null ? suggestionItems[createPickerIndex] ?? null : null;
  const createPickerOpen = createPickerItem != null;

  const chartMoodPath = useMemo(() => buildSeriesPath(moodValues), [moodValues]);
  const chartMoodArea = useMemo(() => buildAreaPath(moodValues), [moodValues]);
  const chartEnergyPath = useMemo(() => buildSeriesPath(energyValues), [energyValues]);
  const moodPts = useMemo(() => seriesPoints(moodValues), [moodValues]);
  const energyPts = useMemo(() => seriesPoints(energyValues), [energyValues]);
  const moodEnd = moodPts[moodPts.length - 1];
  const energyEnd = energyPts[energyPts.length - 1];

  const showShimmer = phase === 'shimmer' || (busy && !hasBody);
  const showContent = hasBody && phase !== 'shimmer';
  const cardsAnimate = showMotion && bodyDone;

  return {
    ...props,
    busy,
    phase,
    text,
    hasBody,
    showMotion,
    streamReady,
    headlineDone,
    bodyDone,
    createPickerIndex,
    createPickerItem,
    createPickerOpen,
    payload,
    heroTags,
    headline,
    overviewBody,
    moodValues,
    energyValues,
    suggestionItems,
    tryListTitle: tryListTitleValue,
    chartMoodPath,
    chartMoodArea,
    chartEnergyPath,
    moodPts,
    energyPts,
    moodEnd,
    energyEnd,
    showShimmer,
    showContent,
    cardsAnimate,
    generate: () => {
      void generate();
    },
    writeIn: () => {
      void writeIn();
    },
    handleClose,
    copyText: () => {
      void copyText();
    },
    openCreatePicker,
    closeCreatePicker,
    confirmSuggestionCreate,
    setHeadlineDone,
    setBodyDone,
  };
}
