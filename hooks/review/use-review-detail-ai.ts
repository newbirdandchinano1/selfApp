/**
 * 复盘维度详情 · AI / 事实操作（2.F.2b）。
 * 依赖编辑器的 appendPlainIntoColumn / persist / flashSaved；不含加载与导航。
 */
import {
  formatReviewMonthLabel,
  getYesterdayYmd,
  monthEndYmdFromMonthStart,
} from '@/hooks/review/review-utils';
import type {
  ReviewRewriteDimensionMode,
  ReviewRewriteDimensionResult,
} from '@/lib/ai-api-client';
import { addDaysToYmd } from '@/lib/date';
import { Alert, toast, toUserMessage } from '@/lib/app-feedback';
import { buildReviewDraftFactsText } from '@/lib/review/review-ai-context';
import { generateReviewAiAnalysis, reviewCanRunAiAnalysis } from '@/lib/review/review-ai-analysis';
import {
  reviewFactsTextForColumn,
  type ReviewDayFacts,
} from '@/lib/review/review-day-facts';
import {
  fetchReviewDayFacts,
  fetchReviewPeriodFacts,
} from '@/lib/review-page-api';
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import {
  serializeReviewBody,
  type ReviewFieldValues,
  type ReviewJournalMeta,
} from '@/lib/repositories/insights/review-journal-body';
import type { ReviewJournalScope } from '@/lib/repositories/insights/review-journal-store';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { upsertMonthlyReviewJournal } from '@/lib/repositories/insights/monthly-review-journal';
import { draftReviewDimension, rewriteReviewDimension } from '@/lib/zhipu-image-parse';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';

export type ReviewDetailAiModel = {
  periodFacts: ReviewDayFacts | null;
  yesterdayRows: { label: string; current: number; prev: number }[];
  actionFeedOpenItems?: { id: string; title: string }[];
  factsTextByColumn: Record<string, string>;
  insertFactsLabel: string;
  draftBusyColumnId: string | null;
  aiBusy: boolean;
  rewriteOpen: boolean;
  rewriteBusy: boolean;
  rewriteError: string | null;
  rewriteMode: ReviewRewriteDimensionMode;
  rewriteDraft: ReviewRewriteDimensionResult | null;
  voiceOpen: boolean;
  voiceBusy: boolean;
  voiceError: string | null;
  voiceText: string;
  insertFactsIntoColumn: (columnId: string) => void;
  runAiDraftForColumn: (columnId: string) => void;
  openRewriteSheet: () => void;
  runRewrite: () => void;
  setRewriteMode: (mode: ReviewRewriteDimensionMode) => void;
  acceptRewrite: (draft: ReviewRewriteDimensionResult) => void;
  closeRewrite: () => void;
  openVoiceDraft: (columnId?: string) => void;
  runVoiceDraft: () => void;
  setVoiceText: (text: string) => void;
  closeVoice: () => void;
  runAi: () => void;
};

export function useReviewDetailAi(opts: {
  scope: ReviewJournalScope;
  periodYmd: string;
  periodLabel: string;
  canEdit: boolean;
  fields: ReviewFieldValues;
  meta: ReviewJournalMeta;
  setMeta: Dispatch<SetStateAction<ReviewJournalMeta>>;
  template: ReviewDimensionTemplate[];
  dimension: ReviewDimensionTemplate | null;
  activeColumnId: string;
  setActiveColumnId: (columnId: string) => void;
  appendPlainIntoColumn: (columnId: string, text: string, mode?: 'append' | 'replace') => void;
  persist: (opts?: { force?: boolean }) => Promise<void>;
  flashSaved: () => void;
  lastPersistedPayloadRef: MutableRefObject<string | null>;
}): ReviewDetailAiModel {
  const {
    scope,
    periodYmd,
    periodLabel,
    canEdit,
    fields,
    meta,
    setMeta,
    template,
    dimension,
    activeColumnId,
    setActiveColumnId,
    appendPlainIntoColumn,
    persist,
    flashSaved,
    lastPersistedPayloadRef,
  } = opts;

  const [aiBusy, setAiBusy] = useState(false);
  const [draftBusyColumnId, setDraftBusyColumnId] = useState<string | null>(null);
  const [rewriteOpen, setRewriteOpen] = useState(false);
  const [rewriteBusy, setRewriteBusy] = useState(false);
  const [rewriteMode, setRewriteMode] = useState<ReviewRewriteDimensionMode>('tighten');
  const [rewriteError, setRewriteError] = useState<string | null>(null);
  const [rewriteDraft, setRewriteDraft] = useState<ReviewRewriteDimensionResult | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceText, setVoiceText] = useState('');
  const [voiceColumnId, setVoiceColumnId] = useState<string | null>(null);
  const [periodFacts, setPeriodFacts] = useState<ReviewDayFacts | null>(null);
  const [yesterdayFacts, setYesterdayFacts] = useState<ReviewDayFacts | null>(null);

  const activeColumn = useMemo(
    () => dimension?.columns.find(c => c.id === activeColumnId) ?? dimension?.columns[0] ?? null,
    [activeColumnId, dimension],
  );

  useEffect(() => {
    if (!periodYmd) return;
    let cancelled = false;
    void (async () => {
      if (scope === 'daily') {
        const yesterday = getYesterdayYmd(periodYmd);
        const [today, prev] = await Promise.all([
          fetchReviewDayFacts(periodYmd).catch(() => null),
          fetchReviewDayFacts(yesterday).catch(() => null),
        ]);
        if (cancelled) return;
        setPeriodFacts(today);
        setYesterdayFacts(prev);
        return;
      }
      setYesterdayFacts(null);
      try {
        if (scope === 'weekly') {
          const endYmd = addDaysToYmd(periodYmd, 6);
          const facts = await fetchReviewPeriodFacts({
            start: periodYmd,
            end: endYmd,
            scope: 'weekly',
            skipYmds: new Set([endYmd]),
          });
          if (!cancelled) setPeriodFacts(facts);
          return;
        }
        const monthEnd = monthEndYmdFromMonthStart(periodYmd);
        const facts = await fetchReviewPeriodFacts({
          start: periodYmd,
          end: monthEnd,
          scope: 'monthly',
        });
        if (!cancelled) setPeriodFacts(facts);
      } catch {
        if (!cancelled) setPeriodFacts(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [periodYmd, scope]);

  const factsTextByColumn = useMemo(() => {
    const out: Record<string, string> = {};
    if (!periodFacts) return out;
    for (const dim of template) {
      for (const col of dim.columns) {
        const text = reviewFactsTextForColumn(periodFacts, scope, col.id);
        if (text) out[col.id] = text;
      }
    }
    return out;
  }, [periodFacts, scope, template]);

  const insertFactsLabel =
    scope === 'weekly' ? '写入本周数据' : scope === 'monthly' ? '写入本月数据' : '写入今日数据';

  const insertFactsIntoColumn = useCallback(
    (columnId: string) => {
      const text = factsTextByColumn[columnId];
      if (!text) return;
      appendPlainIntoColumn(columnId, text, 'append');
    },
    [appendPlainIntoColumn, factsTextByColumn],
  );

  const runAi = useCallback(async () => {
    if (scope !== 'monthly') return;
    if (!canEdit) {
      Alert.alert('暂不可用', '未来月份仅可查看，不可生成 AI 分析。');
      return;
    }
    const gate = reviewCanRunAiAnalysis({ scope: 'monthly', template, fields });
    if (!gate.ok) {
      Alert.alert('暂不可用', gate.reason);
      return;
    }
    setAiBusy(true);
    try {
      await persist();
      const text = await generateReviewAiAnalysis({
        scope: 'monthly',
        periodLabel: periodLabel || formatReviewMonthLabel(periodYmd),
        template,
        fields,
        periodYmd,
      });
      const nextMeta = { ...meta, ai_analysis: text };
      setMeta(nextMeta);
      const body = serializeReviewBody(fields, nextMeta);
      await upsertMonthlyReviewJournal(periodYmd, body);
      lastPersistedPayloadRef.current = body;
      flashSaved();
    } catch (e) {
      console.warn('monthly review dimension ai analysis', e);
      toast.error(toUserMessage(e, '分析失败，请稍后重试'));
    } finally {
      setAiBusy(false);
    }
  }, [
    canEdit,
    fields,
    flashSaved,
    lastPersistedPayloadRef,
    meta,
    periodLabel,
    periodYmd,
    persist,
    scope,
    setMeta,
    template,
  ]);

  const runAiDraftForColumn = useCallback(
    async (columnId: string) => {
      if (!canEdit || !periodYmd || !dimension) return;
      const col = dimension.columns.find(c => c.id === columnId);
      if (!col) return;
      const existingPlain = reviewContentToPlainDisplay(fields[columnId] ?? '').trim();
      setDraftBusyColumnId(columnId);
      try {
        const factsText = await buildReviewDraftFactsText({ scope, periodYmd, columnId });
        if (!factsText.trim() && !existingPlain) {
          toast.error('暂无系统事实可起草，请先记任务 / 健康 / 财务，或手写几句');
          return;
        }
        const r = await draftReviewDimension({
          scope,
          periodLabel: periodLabel || periodYmd,
          dimensionTitle: dimension.title,
          columnTitle: col.title,
          factsText,
          existingText: existingPlain || null,
        });
        if (!r.ok) {
          toast.error(r.error || 'AI 起草失败');
          return;
        }
        const draft = r.data.draft_text.trim();
        if (!draft) {
          toast.error('AI 未返回草稿');
          return;
        }
        if (!existingPlain) {
          appendPlainIntoColumn(columnId, draft, 'replace');
          toast.success('已填入 AI 草稿，请确认后保存');
          return;
        }
        Alert.alert('AI 草稿', '当前栏目已有内容，如何处理？', [
          { text: '取消', style: 'cancel' },
          {
            text: '追加',
            onPress: () => {
              appendPlainIntoColumn(columnId, draft, 'append');
              toast.success('已追加 AI 草稿');
            },
          },
          {
            text: '替换',
            style: 'destructive',
            onPress: () => {
              appendPlainIntoColumn(columnId, draft, 'replace');
              toast.success('已替换为 AI 草稿');
            },
          },
        ]);
      } catch (e) {
        console.warn('review dimension ai draft', e);
        toast.error(toUserMessage(e, 'AI 起草失败，请稍后重试'));
      } finally {
        setDraftBusyColumnId(null);
      }
    },
    [appendPlainIntoColumn, canEdit, dimension, fields, periodLabel, periodYmd, scope],
  );

  const openRewriteSheet = useCallback(() => {
    if (!canEdit || !activeColumn) {
      toast.info('当前不可编辑');
      return;
    }
    const plain = reviewContentToPlainDisplay(fields[activeColumn.id] ?? '').trim();
    if (!plain) {
      toast.info('当前栏目还没有正文，可先手写或用 AI 起草');
      return;
    }
    setRewriteError(null);
    setRewriteDraft(null);
    setRewriteOpen(true);
  }, [activeColumn, canEdit, fields]);

  const runRewrite = useCallback(async () => {
    if (!canEdit || !activeColumn || !dimension) return;
    const plain = reviewContentToPlainDisplay(fields[activeColumn.id] ?? '').trim();
    if (!plain) {
      setRewriteError('复盘正文为空');
      return;
    }
    setRewriteBusy(true);
    setRewriteError(null);
    try {
      const r = await rewriteReviewDimension({
        text: plain,
        mode: rewriteMode,
        dimensionTitle: dimension.title,
        columnTitle: activeColumn.title,
        scope,
        periodLabel: periodLabel || periodYmd,
      });
      if (!r.ok) {
        setRewriteError(r.error || 'AI 改写失败');
        setRewriteDraft(null);
        return;
      }
      setRewriteDraft(r.data);
    } catch (e) {
      console.warn('review dimension rewrite', e);
      setRewriteError(toUserMessage(e, 'AI 改写失败，请稍后重试'));
      setRewriteDraft(null);
    } finally {
      setRewriteBusy(false);
    }
  }, [activeColumn, canEdit, dimension, fields, periodLabel, periodYmd, rewriteMode, scope]);

  const acceptRewrite = useCallback(
    (draft: ReviewRewriteDimensionResult) => {
      if (!activeColumnId) return;
      appendPlainIntoColumn(activeColumnId, draft.text, 'replace');
      setRewriteOpen(false);
      setRewriteDraft(null);
      toast.success('已应用到编辑器，记得确认保存');
    },
    [activeColumnId, appendPlainIntoColumn],
  );

  const openVoiceDraft = useCallback(
    (columnId?: string) => {
      if (!canEdit) {
        toast.info('当前不可编辑');
        return;
      }
      const target = columnId || activeColumnId || dimension?.columns[0]?.id || '';
      if (!target) {
        toast.info('暂无栏目可写入');
        return;
      }
      setVoiceColumnId(target);
      setActiveColumnId(target);
      setVoiceText('');
      setVoiceError(null);
      setVoiceOpen(true);
    },
    [activeColumnId, canEdit, dimension, setActiveColumnId],
  );

  const runVoiceDraft = useCallback(async () => {
    if (!canEdit || !dimension || !periodYmd) return;
    const columnId = voiceColumnId || activeColumnId;
    const col = dimension.columns.find(c => c.id === columnId);
    if (!col || !columnId) {
      setVoiceError('请先选择栏目');
      return;
    }
    const hint = voiceText.trim();
    if (!hint) {
      setVoiceError('请粘贴转写文本或输入几句');
      return;
    }
    setVoiceBusy(true);
    setVoiceError(null);
    try {
      const factsText = await buildReviewDraftFactsText({ scope, periodYmd, columnId });
      const existingPlain = reviewContentToPlainDisplay(fields[columnId] ?? '').trim();
      const r = await draftReviewDimension({
        scope,
        periodLabel: periodLabel || periodYmd,
        dimensionTitle: dimension.title,
        columnTitle: col.title,
        factsText,
        existingText: existingPlain || null,
        userHint: hint,
      });
      if (!r.ok) {
        setVoiceError(r.error || 'AI 起草失败');
        return;
      }
      const draft = r.data.draft_text.trim();
      if (!draft) {
        setVoiceError('AI 未返回草稿');
        return;
      }
      if (!existingPlain) {
        appendPlainIntoColumn(columnId, draft, 'replace');
        setVoiceOpen(false);
        setVoiceText('');
        toast.success('已填入语音草稿，请确认后保存');
        return;
      }
      Alert.alert('语音草稿', '当前栏目已有内容，如何处理？', [
        { text: '取消', style: 'cancel' },
        {
          text: '追加',
          onPress: () => {
            appendPlainIntoColumn(columnId, draft, 'append');
            setVoiceOpen(false);
            setVoiceText('');
            toast.success('已追加语音草稿');
          },
        },
        {
          text: '替换',
          style: 'destructive',
          onPress: () => {
            appendPlainIntoColumn(columnId, draft, 'replace');
            setVoiceOpen(false);
            setVoiceText('');
            toast.success('已替换为语音草稿');
          },
        },
      ]);
    } catch (e) {
      console.warn('review dimension voice draft', e);
      setVoiceError(toUserMessage(e, 'AI 起草失败，请稍后重试'));
    } finally {
      setVoiceBusy(false);
    }
  }, [
    activeColumnId,
    appendPlainIntoColumn,
    canEdit,
    dimension,
    fields,
    periodLabel,
    periodYmd,
    scope,
    voiceColumnId,
    voiceText,
  ]);

  const closeRewrite = useCallback(() => {
    setRewriteOpen(false);
    setRewriteDraft(null);
    setRewriteError(null);
  }, []);

  const closeVoice = useCallback(() => {
    setVoiceOpen(false);
    setVoiceError(null);
  }, []);

  const yesterdayRows = useMemo(() => {
    if (scope !== 'daily' || !periodFacts || !yesterdayFacts) return [];
    const rows = [
      {
        label: '热量',
        current: Math.round(periodFacts.health.calories),
        prev: Math.round(yesterdayFacts.health.calories),
      },
      {
        label: '饮水',
        current: Math.round(periodFacts.health.hydration),
        prev: Math.round(yesterdayFacts.health.hydration),
      },
      {
        label: '蛋白',
        current: Math.round(periodFacts.health.protein),
        prev: Math.round(yesterdayFacts.health.protein),
      },
      {
        label: '碳水',
        current: Math.round(periodFacts.health.carbohydrate),
        prev: Math.round(yesterdayFacts.health.carbohydrate),
      },
    ];
    return rows.filter(row => row.current > 0 || row.prev > 0);
  }, [scope, periodFacts, yesterdayFacts]);

  const actionFeedOpenItems = useMemo(
    () =>
      periodFacts
        ? [...periodFacts.frogs, ...periodFacts.todos]
            .filter(item => !item.done)
            .slice(0, 12)
            .map(item => ({ id: item.id, title: item.title }))
        : undefined,
    [periodFacts],
  );

  return {
    periodFacts,
    yesterdayRows,
    actionFeedOpenItems,
    factsTextByColumn,
    insertFactsLabel,
    draftBusyColumnId,
    aiBusy,
    rewriteOpen,
    rewriteBusy,
    rewriteError,
    rewriteMode,
    rewriteDraft,
    voiceOpen,
    voiceBusy,
    voiceError,
    voiceText,
    insertFactsIntoColumn,
    runAiDraftForColumn,
    openRewriteSheet,
    runRewrite,
    setRewriteMode,
    acceptRewrite,
    closeRewrite,
    openVoiceDraft,
    runVoiceDraft,
    setVoiceText,
    closeVoice,
    runAi,
  };
}
