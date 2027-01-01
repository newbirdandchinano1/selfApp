/**
 * 日 / 周 / 月维度详情屏组装（2.F.2）：
 * 编辑器 → use-review-detail-editor；AI/事实 → use-review-detail-ai；本文件只装载与导航。
 */
import type { ReviewFieldEditorState } from '@/components/review/review-field-editor';
import {
  formatReviewHeaderDate,
  formatReviewMonthLabel,
  isDailyReviewEditableYmd,
  isMonthlyReviewEditable,
  loadReviewPeriodSnapshot,
  monthEndYmdFromMonthStart,
  shiftYmd,
} from '@/hooks/review/review-utils';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useDailyReviewOpenClock } from '@/hooks/review/use-daily-review-open-clock';
import { useReviewDetailAi } from '@/hooks/review/use-review-detail-ai';
import { useReviewDetailEditor } from '@/hooks/review/use-review-detail-editor';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import type {
  ReviewRewriteDimensionMode,
  ReviewRewriteDimensionResult,
} from '@/lib/ai-api-client';
import {
  reviewContentToPlainDisplay,
  type ReviewFieldModel,
  type TextSelection,
} from '@/lib/review/review-journal-format';
import { listDailyReviewsBetween } from '@/lib/repositories/insights/daily-review-journal';
import { getMonthlyReviewJournalByMonth } from '@/lib/repositories/insights/monthly-review-journal';
import {
  collectColumnIds,
  emptyFieldValues,
  migrateMonthlyLegacyFields,
  parseDailyReviewJournal,
  parseWeeklyReviewFields,
  serializeReviewBody,
  type ReviewJournalMeta,
} from '@/lib/repositories/insights/review-journal-body';
import type { ReviewJournalScope } from '@/lib/repositories/insights/review-journal-store';
import { listReviewTemplate } from '@/lib/repositories/insights/review-template';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import {
  getWeeklyReviewJournalByWeek,
  listWeeklyReviewsBetween,
} from '@/lib/repositories/insights/weekly-review-journal';
import {
  fetchReviewCatalog,
  fetchReviewDaily,
  fetchReviewJournal,
  isReviewHomeCatalogReady,
  isYmdInReviewHomeDailyWindow,
  shouldFetchReviewFromApi,
} from '@/lib/review-page-api';
import { canEditWeeklyDimension } from '@/hooks/review/weekly-draft';
import {
  SCOPE_FALLBACK_TITLE,
  SCOPE_PAGE_KEY,
  fieldModelsToValues,
  fieldValuesToModels,
  firstParam,
  getPeriodCaption,
  scopeLabel,
  serializeWeeklyPersistPayload,
  type WeeklyJournalMeta,
} from '@/hooks/review/review-dimension-detail-helpers';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import { stripAutoSeededReviewFields } from '@/lib/review/review-day-facts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type ReviewDimensionDetailModel = {
  scope: ReviewJournalScope;
  periodYmd: string;
  loading: boolean;
  showSkeleton: boolean;
  saving: boolean;
  savedFlash: boolean;
  canEdit: boolean;
  invalidParams: boolean;
  fallbackTitle: string;
  headerTitle: string;
  headerSubtitle: string;
  template: ReviewDimensionTemplate[];
  dimension: ReviewDimensionTemplate | null;
  dimensionId: string;
  periodLabel: string;
  fieldModels: Record<string, ReviewFieldModel>;
  activeColumnId: string;
  editorStateByColumn: Record<string, ReviewFieldEditorState>;
  controlledSelectionByColumn: Record<string, TextSelection | undefined>;
  periodFacts: ReviewDayFacts | null;
  yesterdayRows: { label: string; current: number; prev: number }[];
  actionFeedOpenItems?: { id: string; title: string }[];
  factsTextByColumn: Record<string, string>;
  insertFactsLabel: string;
  draftBusyColumnId: string | null;
  wordCount: number;
  meta: ReviewJournalMeta;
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
  goBack: () => void;
  persist: (opts?: { force?: boolean }) => Promise<void>;
  openDimension: (nextId: string) => void;
  commitFieldModel: (
    columnId: string,
    model: ReviewFieldModel,
    opts?: { editorState?: ReviewFieldEditorState },
  ) => void;
  setActiveColumnId: (columnId: string) => void;
  onEditorStateChange: (columnId: string, state: ReviewFieldEditorState) => void;
  onClearControlledSelection: (columnId: string) => void;
  applyToolbarAction: (kind: 'font' | 'todo' | 'image' | 'time' | 'undo' | 'redo') => void;
  insertTimeIntoColumn: (columnId: string) => void;
  insertFactsIntoColumn: (columnId: string) => void;
  appendPlainIntoColumn: (columnId: string, text: string, mode?: 'append' | 'replace') => void;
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

export function useReviewDimensionDetail(scope: ReviewJournalScope): ReviewDimensionDetailModel {
  const router = useRouter();
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const params = useLocalSearchParams<{
    ymd?: string | string[];
    weekStartYmd?: string | string[];
    monthStartYmd?: string | string[];
    dimensionId?: string | string[];
  }>();

  const periodYmd =
    scope === 'daily'
      ? firstParam(params.ymd)
      : scope === 'weekly'
        ? firstParam(params.weekStartYmd)
        : firstParam(params.monthStartYmd);
  const { openClock, openTick } = useDailyReviewOpenClock(
    scope === 'daily' ? periodYmd || todayYmd : todayYmd,
    todayYmd,
  );
  const paramDimensionId = firstParam(params.dimensionId);
  const [dimensionId, setDimensionId] = useState(paramDimensionId);
  const { wrapLoad } = usePageApiSync(SCOPE_PAGE_KEY[scope]);
  const fallbackTitle = SCOPE_FALLBACK_TITLE[scope];

  const [loading, setLoading] = useState(true);
  const readyOnceRef = useRef(false);
  const loadGenRef = useRef(0);
  const dimensionIdRef = useRef(dimensionId);
  dimensionIdRef.current = dimensionId;

  const editor = useReviewDetailEditor({
    scope,
    periodYmd,
    todayYmd,
    dimensionIdRef,
    fallbackTitle,
  });

  const {
    applyLoadedState,
    resetEditorOnError,
    focusDimension,
    flushPendingSave,
    hydratedRef,
    template,
    periodLabel,
    canEdit,
    setCanEdit,
    fields,
    meta,
    setMeta,
    activeColumnId,
    setActiveColumnId,
    appendPlainIntoColumn,
    persist,
    flashSaved,
    lastPersistedPayloadRef,
    dimensionTitle,
    saving,
    savedFlash,
    fieldModels,
    editorStateByColumn,
    controlledSelectionByColumn,
    commitFieldModel,
    onEditorStateChange,
    onClearControlledSelection,
    applyToolbarAction,
    insertTimeIntoColumn,
  } = editor;

  const weeklyFullEditRef = useRef(false);

  useEffect(() => {
    if (paramDimensionId) setDimensionId(paramDimensionId);
  }, [paramDimensionId]);

  const dimension = useMemo(
    () => template.find(d => d.id === dimensionId) ?? null,
    [template, dimensionId],
  );

  const reload = useCallback(
    async (opts?: { silent?: boolean }) => {
      const activeDimId = dimensionIdRef.current;
      if (!periodYmd || !activeDimId) return;
      const silent = opts?.silent === true || readyOnceRef.current;
      const gen = ++loadGenRef.current;
      hydratedRef.current = false;
      if (!silent) setLoading(true);
      try {
        await wrapLoad(async () => {
          // 已有本地模板且含目标维度 → 不打 catalog；缺才 catalog(scope)
          let scopeTpl = await listReviewTemplate(scope);
          const hasDim = scopeTpl.some(d => d.id === activeDimId);
          if (
            shouldFetchReviewFromApi() &&
            (!hasDim || scopeTpl.length === 0) &&
            !isReviewHomeCatalogReady()
          ) {
            await fetchReviewCatalog({ scope });
            scopeTpl = await listReviewTemplate(scope);
          }

          if (scope === 'daily') {
            if (
              shouldFetchReviewFromApi() &&
              !isYmdInReviewHomeDailyWindow(periodYmd)
            ) {
              const localRows = await listDailyReviewsBetween(periodYmd, periodYmd);
              if (localRows.length === 0) {
                await fetchReviewDaily({
                  start: shiftYmd(periodYmd, -3),
                  end: shiftYmd(periodYmd, 3),
                });
              }
            }
            const [snapshot, dailyRows] = await Promise.all([
              loadReviewPeriodSnapshot(todayYmd, { network: 'none' }),
              listDailyReviewsBetween(periodYmd, periodYmd),
            ]);
            const tpl = snapshot.dailyTemplate.length ? snapshot.dailyTemplate : scopeTpl;
            const colIds = collectColumnIds(tpl);
            const journal = parseDailyReviewJournal(dailyRows[0]?.body ?? null, colIds);
            const models = fieldValuesToModels(journal.fields);
            const entry = snapshot.dailyEntries.find(e => e.ymd === periodYmd);
            applyLoadedState({
              tpl,
              models,
              payload: serializeReviewBody(fieldModelsToValues(models), journal.meta),
              title: tpl.find(d => d.id === activeDimId)?.title ?? entry?.label ?? fallbackTitle,
              label: formatReviewHeaderDate(periodYmd),
              editable: isDailyReviewEditableYmd(periodYmd, todayYmd, { openClock }),
              journalMeta: journal.meta,
            });
            return;
          }

          if (scope === 'weekly') {
            let row = await getWeeklyReviewJournalByWeek(periodYmd);
            if (!row && shouldFetchReviewFromApi()) {
              await fetchReviewJournal({ scope: 'weekly', weekStart: periodYmd });
              row = await getWeeklyReviewJournalByWeek(periodYmd);
            }
            const [snapshot, weeklyTpl] = await Promise.all([
              loadReviewPeriodSnapshot(todayYmd, { network: 'none' }),
              scopeTpl.length ? Promise.resolve(scopeTpl) : listReviewTemplate('weekly'),
            ]);
            const tpl = weeklyTpl;
            const colIds = collectColumnIds(tpl);
            // 空栏默认空白；清掉旧版自动灌入的事实汇总，仅「写入本周数据」才显式写入
            const parsed = parseWeeklyReviewFields(row, colIds);
            const weeklyMeta: WeeklyJournalMeta = {
              execution_score: row?.execution_score ?? 0,
              adjust_tasks: row?.adjust_tasks === 1,
              adjust_savings: row?.adjust_savings === 1,
              adjust_plans: row?.adjust_plans === 1,
              ai_coaching: row?.ai_coaching ?? null,
            };
            const storedPayload = serializeWeeklyPersistPayload(parsed, weeklyMeta);
            const { fields: cleaned, stripped } = stripAutoSeededReviewFields(parsed, 'weekly');
            const models = fieldValuesToModels(cleaned);
            const cleanedPayload = serializeWeeklyPersistPayload(cleaned, weeklyMeta);
            weeklyFullEditRef.current = snapshot.canEditWeekly;
            applyLoadedState({
              tpl,
              models,
              // stripped 时用旧 payload 标脏，自动保存会落空栏
              payload: stripped ? storedPayload : cleanedPayload,
              title: tpl.find(d => d.id === activeDimId)?.title ?? fallbackTitle,
              label: snapshot.weekRangeLabel,
              editable: canEditWeeklyDimension({
                canEditWeekly: snapshot.canEditWeekly,
                dimensionId: activeDimId,
              }),
              weeklyMeta,
            });
            return;
          }

          const monthEnd = monthEndYmdFromMonthStart(periodYmd);
          let row = await getMonthlyReviewJournalByMonth(periodYmd);
          if (shouldFetchReviewFromApi()) {
            if (!row) {
              await fetchReviewJournal({
                scope: 'monthly',
                monthStart: periodYmd,
              });
              row = await getMonthlyReviewJournalByMonth(periodYmd);
            }
            const weeklyLocal = await listWeeklyReviewsBetween(periodYmd, monthEnd);
            if (weeklyLocal.length === 0) {
              await fetchReviewJournal({ scope: 'weekly', start: periodYmd, end: monthEnd });
            }
          }
          const tpl = scopeTpl.length ? scopeTpl : await listReviewTemplate('monthly');
          const colIds = collectColumnIds(tpl);
          const journal = parseDailyReviewJournal(row?.body ?? null, colIds);
          const migrated = migrateMonthlyLegacyFields(journal.fields, row?.body);
          // 空栏默认空白；清掉旧版自动灌入的汇总，仅「从周复盘补入」等显式操作写入
          const storedPayload = serializeReviewBody(migrated, journal.meta);
          const { fields: cleaned, stripped } = stripAutoSeededReviewFields(migrated, 'monthly');
          const models = fieldValuesToModels(cleaned);
          const cleanedPayload = serializeReviewBody(cleaned, journal.meta);
          applyLoadedState({
            tpl,
            models,
            payload: stripped ? storedPayload : cleanedPayload,
            title: tpl.find(d => d.id === activeDimId)?.title ?? fallbackTitle,
            label: formatReviewMonthLabel(periodYmd),
            editable: isMonthlyReviewEditable(periodYmd, todayYmd),
            journalMeta: journal.meta,
          });
        });
      } catch {
        resetEditorOnError(fieldValuesToModels(emptyFieldValues([])), fallbackTitle);
      } finally {
        if (gen !== loadGenRef.current) return;
        setLoading(false);
        hydratedRef.current = true;
        readyOnceRef.current = true;
      }
    },
    [
      applyLoadedState,
      fallbackTitle,
      hydratedRef,
      openClock,
      periodYmd,
      resetEditorOnError,
      scope,
      todayYmd,
      wrapLoad,
    ],
  );

  useEffect(() => {
    void reload({ silent: readyOnceRef.current });
  }, [reload]);

  /** 到点后把日复盘详情从只读翻为可写（不整页重载） */
  useEffect(() => {
    if (scope !== 'daily' || !periodYmd || !hydratedRef.current) return;
    setCanEdit(isDailyReviewEditableYmd(periodYmd, todayYmd, { openClock }));
  }, [scope, periodYmd, todayYmd, openClock, openTick, setCanEdit, hydratedRef]);

  useEffect(() => {
    if (!hydratedRef.current || !dimensionId || template.length === 0) return;
    focusDimension(dimensionId, template);
  }, [dimensionId, focusDimension, hydratedRef, template]);

  const ai = useReviewDetailAi({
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
  });

  const openDimension = useCallback(
    (nextId: string) => {
      if (nextId === dimensionId || !periodYmd) return;
      void flushPendingSave();
      setDimensionId(nextId);
      if (scope === 'weekly') {
        setCanEdit(
          canEditWeeklyDimension({
            canEditWeekly: weeklyFullEditRef.current,
            dimensionId: nextId,
          }),
        );
      }
      if (template.length > 0) focusDimension(nextId, template);
    },
    [dimensionId, flushPendingSave, focusDimension, periodYmd, scope, setCanEdit, template],
  );

  const headerTitle = `${dimensionTitle || fallbackTitle} · ${scopeLabel(scope)}`;
  const columnCount = dimension?.columns.length ?? 0;
  const periodCaption = getPeriodCaption(scope, periodYmd, periodLabel);
  const headerSubtitle = `${periodCaption} · ${columnCount} 个栏目`;
  const wordCount = dimension
    ? dimension.columns.reduce(
        (sum, col) =>
          sum + reviewContentToPlainDisplay(fields[col.id] ?? '').replace(/\s/g, '').length,
        0,
      )
    : 0;

  const navigation = useNavigation();
  const [leaveGuard, setLeaveGuard] = useState(true);
  // 返回 Tab 前冲刷防抖保存，避免详情写了复盘、维度卡仍空白
  usePreventRemove(canEdit && leaveGuard, ({ data }) => {
    void (async () => {
      try {
        await flushPendingSave();
      } finally {
        setLeaveGuard(false);
        setTimeout(() => navigation.dispatch(data.action), 0);
      }
    })();
  });

  const goBack = useCallback(() => router.back(), [router]);

  return {
    scope,
    periodYmd,
    loading,
    showSkeleton: loading && !readyOnceRef.current,
    saving,
    savedFlash,
    canEdit,
    invalidParams: !periodYmd || !dimensionId,
    fallbackTitle,
    headerTitle,
    headerSubtitle,
    template,
    dimension,
    dimensionId,
    periodLabel,
    fieldModels,
    activeColumnId,
    editorStateByColumn,
    controlledSelectionByColumn,
    periodFacts: ai.periodFacts,
    yesterdayRows: ai.yesterdayRows,
    actionFeedOpenItems: ai.actionFeedOpenItems,
    factsTextByColumn: ai.factsTextByColumn,
    insertFactsLabel: ai.insertFactsLabel,
    draftBusyColumnId: ai.draftBusyColumnId,
    wordCount,
    meta,
    aiBusy: ai.aiBusy,
    rewriteOpen: ai.rewriteOpen,
    rewriteBusy: ai.rewriteBusy,
    rewriteError: ai.rewriteError,
    rewriteMode: ai.rewriteMode,
    rewriteDraft: ai.rewriteDraft,
    voiceOpen: ai.voiceOpen,
    voiceBusy: ai.voiceBusy,
    voiceError: ai.voiceError,
    voiceText: ai.voiceText,
    goBack,
    persist,
    openDimension,
    commitFieldModel,
    setActiveColumnId,
    onEditorStateChange,
    onClearControlledSelection,
    applyToolbarAction,
    insertTimeIntoColumn,
    insertFactsIntoColumn: ai.insertFactsIntoColumn,
    appendPlainIntoColumn,
    runAiDraftForColumn: ai.runAiDraftForColumn,
    openRewriteSheet: ai.openRewriteSheet,
    runRewrite: ai.runRewrite,
    setRewriteMode: ai.setRewriteMode,
    acceptRewrite: ai.acceptRewrite,
    closeRewrite: ai.closeRewrite,
    openVoiceDraft: ai.openVoiceDraft,
    runVoiceDraft: ai.runVoiceDraft,
    setVoiceText: ai.setVoiceText,
    closeVoice: ai.closeVoice,
    runAi: ai.runAi,
  };
}
