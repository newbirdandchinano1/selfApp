/** 月复盘网格：装载 + 字段态（2.F.1）；共享装载/自动保存见 review-grid-shared。 */
import {
  formatReviewMonthLabel,
  isMonthlyReviewEditable,
  monthEndYmdFromMonthStart,
  monthStartYmdFromYmd,
  rollupMonthlyFieldsFromWeeklyJournals,
  shiftMonthStartYmd,
} from '@/hooks/review/review-utils';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  useReviewGridAutosave,
  useReviewGridLoadLifecycle,
  type ReviewGridReloadFn,
} from '@/hooks/review/review-grid-shared';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import type { ReviewPeriodInsightsResult } from '@/lib/ai-api-client';
import { generateReviewAiAnalysis, reviewCanRunAiAnalysis } from '@/lib/review/review-ai-analysis';
import { hrefForReviewAiSuggestion } from '@/lib/review/review-ai-quick-create';
import {
  formatReviewAiPayloadForCopy,
  parseReviewAiPayload,
  reviewAiPreviewTitle,
  type ReviewAiSuggestion,
  type ReviewAiSuggestionAction,
} from '@/lib/review/review-ai-sections';
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import { buildReviewPeriodInsightPeriods } from '@/lib/review/review-period-insights';
import { stripAutoSeededReviewFields, type ReviewDayFacts } from '@/lib/review/review-day-facts';
import { periodInsightsReview } from '@/lib/zhipu-image-parse';
import {
  collectColumnIds,
  migrateMonthlyLegacyFields,
  parseDailyReviewJournal,
  serializeReviewBody,
  type ReviewFieldValues,
  type ReviewJournalMeta,
} from '@/lib/repositories/insights/review-journal-body';
import {
  getMonthlyReviewJournalByMonth,
  upsertMonthlyReviewJournal,
} from '@/lib/repositories/insights/monthly-review-journal';
import { listWeeklyReviewsBetween } from '@/lib/repositories/insights/weekly-review-journal';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  ensureBuiltinCascadeReviewModules,
  listReviewTemplate,
} from '@/lib/repositories/insights/review-template';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import {
  fetchReviewCatalog,
  fetchReviewJournal,
  fetchReviewPeriodFacts,
  isReviewHomeCatalogReady,
  shouldFetchReviewFromApi,
} from '@/lib/review-page-api';
import { clockLabel, daysInMonth } from '@/hooks/review/monthly-review-grid-helpers';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type MonthlyReviewGridModel = {
  loading: boolean;
  /** 仅首屏未就绪时 true；已出过刊文后不再全屏骨架 */
  showSkeleton: boolean;
  saving: boolean;
  canEdit: boolean;
  canGoNext: boolean;
  isCurrentMonth: boolean;
  monthStartYmd: string;
  monthLabel: string;
  totalDays: number;
  fields: ReviewFieldValues;
  monthlyTemplate: ReviewDimensionTemplate[];
  facts: ReviewDayFacts | null;
  weeklyLinkedCount: number;
  emptyDimensionIds: string[];
  importingRollup: boolean;
  aiText: string;
  aiPreview: string;
  aiReadable: string;
  aiBusy: boolean;
  lastSavedAt: string | null;
  insightsOpen: boolean;
  insightsBusy: boolean;
  insightsError: string | null;
  insightsData: ReviewPeriodInsightsResult | null;
  goPrevMonth: () => void;
  goCurrentMonth: () => void;
  goNextMonth: () => void;
  openDimension: (dimensionId: string) => void;
  openTemplateSettings: () => void;
  importEmptyFromWeekly: () => Promise<void>;
  runAi: () => Promise<void>;
  openPeriodInsights: () => void;
  retryPeriodInsights: () => void;
  closePeriodInsights: () => void;
  onAddInsightSuggestion: (suggestion: ReviewAiSuggestion, action: ReviewAiSuggestionAction) => void;
};

export function useMonthlyReviewGrid({
  pageApiKey,
  onRegisterReload,
  onMonthLabelChange,
  embedded = false,
  skipMountReload = false,
  active = true,
}: {
  pageApiKey: string;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onMonthLabelChange?: (label: string) => void;
  /** Hub 内嵌：聚焦静默 skipNetwork */
  embedded?: boolean;
  /** Hub 内嵌：跳过挂载自动 reload */
  skipMountReload?: boolean;
  /** Hub 常驻栏是否当前可见 */
  active?: boolean;
}): MonthlyReviewGridModel {
  const router = useRouter();
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const { wrapLoad } = usePageApiSync(pageApiKey);

  const [monthStartYmd, setMonthStartYmd] = useState(() => monthStartYmdFromYmd(todayYmd));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<ReviewFieldValues>({});
  const [meta, setMeta] = useState<ReviewJournalMeta>({});
  const [monthlyTemplate, setMonthlyTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [facts, setFacts] = useState<ReviewDayFacts | null>(null);
  const [weeklyLinkedCount, setWeeklyLinkedCount] = useState(0);
  const [importingRollup, setImportingRollup] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsBusy, setInsightsBusy] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsData, setInsightsData] = useState<ReviewPeriodInsightsResult | null>(null);

  const hydratedRef = useRef(false);
  const readyOnceRef = useRef(false);
  const loadGenRef = useRef(0);
  const lastPersistedBodyRef = useRef<string | null>(null);

  const canEdit = isMonthlyReviewEditable(monthStartYmd, todayYmd);
  const currentMonthStart = monthStartYmdFromYmd(todayYmd);
  const canGoNext = monthStartYmd < currentMonthStart;
  const monthLabel = formatReviewMonthLabel(monthStartYmd);
  const totalDays = daysInMonth(monthStartYmd);

  useEffect(() => {
    onMonthLabelChange?.(monthLabel);
  }, [monthLabel, onMonthLabelChange]);

  const reload = useCallback(
    async (opts?: { silent?: boolean; skipNetwork?: boolean }) => {
      const silent = opts?.silent === true || readyOnceRef.current;
      const skipNetwork = opts?.skipNetwork === true;
      const gen = ++loadGenRef.current;
      hydratedRef.current = false;
      if (!silent) setLoading(true);

      const runBody = async () => {
        await ensureBuiltinCascadeReviewModules();
        const monthEnd = monthEndYmdFromMonthStart(monthStartYmd);
        // home 已 reconcile catalog → 禁止再打；否则最多一次 all
        if (!skipNetwork && !isReviewHomeCatalogReady() && shouldFetchReviewFromApi()) {
          const localTpl = await listReviewTemplate('monthly');
          if (localTpl.length === 0) {
            await fetchReviewCatalog({ scope: 'all' });
          }
        }
        // skipNetwork：只读本地（Hub 已 home）；否则缺刊才打 monthly+weekly
        if (!skipNetwork && shouldFetchReviewFromApi()) {
          await Promise.all([
            fetchReviewJournal({ scope: 'monthly', start: monthStartYmd, end: monthEnd }),
            fetchReviewJournal({
              scope: 'weekly',
              start: monthStartYmd,
              end: monthEnd,
            }),
          ]);
        }
        if (gen !== loadGenRef.current) return;

        const [tpl, row, weeklyRows] = await Promise.all([
          listReviewTemplate('monthly'),
          getMonthlyReviewJournalByMonth(monthStartYmd),
          listWeeklyReviewsBetween(monthStartYmd, monthEnd),
        ]);
        if (gen !== loadGenRef.current) return;

        setMonthlyTemplate(tpl);
        const colIds = collectColumnIds(tpl);
        const journal = parseDailyReviewJournal(row?.body ?? null, colIds);
        const migrated = migrateMonthlyLegacyFields(journal.fields, row?.body);
        // 空栏默认空白；清掉旧版自动灌入，汇总仅经「从周复盘补入」等显式操作写入
        const { fields: cleaned, stripped } = stripAutoSeededReviewFields(migrated, 'monthly');
        setFields(cleaned);
        setMeta(journal.meta);
        const cleanedBody = serializeReviewBody(cleaned, journal.meta);
        // stripped 时保留旧 body 作 lastPersisted，触发自动保存落空栏
        lastPersistedBodyRef.current = stripped
          ? serializeReviewBody(migrated, journal.meta)
          : cleanedBody;

        const linkedWeeks = weeklyRows.filter(weeklyRow => {
          const bodyBits = [
            weeklyRow.section_summary,
            weeklyRow.section_plans,
            weeklyRow.section_reflect,
            weeklyRow.section_learnings,
            weeklyRow.section_next_week,
            weeklyRow.extra_data,
          ];
          return bodyBits.some(bit => (bit ?? '').trim().length > 0);
        }).length;
        setWeeklyLinkedCount(linkedWeeks);

        setLoading(false);
        hydratedRef.current = true;
        readyOnceRef.current = true;

        // period-facts 后台补（只供摘要卡，不灌入刊文字段）
        void fetchReviewPeriodFacts({
          start: monthStartYmd,
          end: monthEnd,
          scope: 'monthly',
        })
          .then(periodFacts => {
            if (gen !== loadGenRef.current) return;
            setFacts(periodFacts);
          })
          .catch(() => {
            if (gen !== loadGenRef.current) return;
            setFacts(null);
          });
      };

      try {
        if (skipNetwork) {
          await runBody();
        } else {
          await wrapLoad(runBody);
        }
      } catch {
        if (gen !== loadGenRef.current) return;
        setFields({});
        setMeta({});
        setMonthlyTemplate([]);
        setFacts(null);
        setWeeklyLinkedCount(0);
        lastPersistedBodyRef.current = null;
      } finally {
        if (gen !== loadGenRef.current) return;
        setLoading(false);
        hydratedRef.current = true;
        readyOnceRef.current = true;
      }
    },
    [monthStartYmd, wrapLoad],
  );

  const getInitialSilent = useCallback(() => readyOnceRef.current, []);
  useReviewGridLoadLifecycle({
    reload,
    onRegisterReload,
    getInitialSilent,
    skipMountReload: skipMountReload || embedded,
    embedded,
    active,
  });

  const persist = useCallback(async () => {
    if (!canEdit) return;
    const body = serializeReviewBody(fields, meta);
    if (body === lastPersistedBodyRef.current) return;
    setSaving(true);
    try {
      await upsertMonthlyReviewJournal(monthStartYmd, body);
      lastPersistedBodyRef.current = body;
      setLastSavedAt(clockLabel(new Date()));
    } catch (e) {
      console.warn('monthly review save', e);
      toast.error(toUserMessage(e, '复盘保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [canEdit, fields, meta, monthStartYmd]);

  useReviewGridAutosave({
    canEdit,
    persist,
    hydratedRef,
    watch: { fields, meta },
  });

  const openDimension = useCallback(
    (dimensionId: string) => {
      router.push(`/monthly-review/${monthStartYmd}/${dimensionId}` as never);
    },
    [monthStartYmd, router],
  );

  const importEmptyFromWeekly = useCallback(async () => {
    if (!canEdit) return;
    setImportingRollup(true);
    try {
      const next = await rollupMonthlyFieldsFromWeeklyJournals(fields, monthStartYmd);
      setFields(next);
      const body = serializeReviewBody(next, meta);
      if (body !== lastPersistedBodyRef.current) {
        await upsertMonthlyReviewJournal(monthStartYmd, body);
        lastPersistedBodyRef.current = body;
        setLastSavedAt(clockLabel(new Date()));
      }
      toast.success('已从本月周复盘补入空栏');
    } catch (e) {
      console.warn('monthly import from weekly', e);
      toast.error(toUserMessage(e, '导入失败，请稍后重试'));
    } finally {
      setImportingRollup(false);
    }
  }, [canEdit, fields, meta, monthStartYmd]);

  const goPrevMonth = useCallback(() => {
    setMonthStartYmd(prev => shiftMonthStartYmd(prev, -1));
  }, []);

  const goCurrentMonth = useCallback(() => {
    setMonthStartYmd(currentMonthStart);
  }, [currentMonthStart]);

  const goNextMonth = useCallback(() => {
    setMonthStartYmd(prev => shiftMonthStartYmd(prev, 1));
  }, []);

  const openTemplateSettings = useCallback(() => {
    router.push('/review-template-settings?scope=monthly');
  }, [router]);

  const runAi = useCallback(async () => {
    if (!canEdit) {
      toast.info('未来月份仅可查看，不可生成 AI 分析。');
      return;
    }
    const gate = reviewCanRunAiAnalysis({ scope: 'monthly', template: monthlyTemplate, fields });
    if (!gate.ok) {
      toast.info(gate.reason);
      return;
    }
    setAiBusy(true);
    try {
      await persist();
      const text = await generateReviewAiAnalysis({
        scope: 'monthly',
        periodLabel: monthLabel,
        template: monthlyTemplate,
        fields,
        periodYmd: monthStartYmd,
      });
      const nextMeta = { ...meta, ai_analysis: text };
      setMeta(nextMeta);
      const body = serializeReviewBody(fields, nextMeta);
      await upsertMonthlyReviewJournal(monthStartYmd, body);
      lastPersistedBodyRef.current = body;
      setLastSavedAt(clockLabel(new Date()));
    } catch (e) {
      console.warn('monthly ai analysis', e);
      toast.error(toUserMessage(e, '分析失败，请稍后重试'));
    } finally {
      setAiBusy(false);
    }
  }, [canEdit, fields, meta, monthLabel, monthStartYmd, monthlyTemplate, persist]);

  const runPeriodInsights = useCallback(async () => {
    setInsightsBusy(true);
    setInsightsError(null);
    try {
      const packed = await buildReviewPeriodInsightPeriods({
        scope: 'monthly',
        anchorYmd: monthStartYmd,
      });
      if (packed.periods.length === 0 && !packed.aggregateMetrics) {
        setInsightsData(null);
        setInsightsError('近几月暂无足够月刊正文，写满一两期后再看模式');
        return;
      }
      const r = await periodInsightsReview({
        scope: 'monthly',
        periods: packed.periods,
        aggregateMetrics: packed.aggregateMetrics,
      });
      if (!r.ok) {
        setInsightsData(null);
        setInsightsError(r.error || '跨周期洞察失败');
        return;
      }
      setInsightsData(r.data);
    } catch (e) {
      console.warn('monthly period-insights', e);
      setInsightsData(null);
      setInsightsError(toUserMessage(e, '跨周期洞察失败，请稍后重试'));
    } finally {
      setInsightsBusy(false);
    }
  }, [monthStartYmd]);

  const openPeriodInsights = useCallback(() => {
    setInsightsOpen(true);
    void runPeriodInsights();
  }, [runPeriodInsights]);

  const closePeriodInsights = useCallback(() => setInsightsOpen(false), []);
  const retryPeriodInsights = useCallback(() => {
    void runPeriodInsights();
  }, [runPeriodInsights]);

  const onAddInsightSuggestion = useCallback(
    (suggestion: ReviewAiSuggestion, action: ReviewAiSuggestionAction) => {
      setInsightsOpen(false);
      router.push(hrefForReviewAiSuggestion(suggestion, action));
    },
    [router],
  );

  const emptyDimensionIds = useMemo(
    () =>
      monthlyTemplate
        .filter(
          dim =>
            !dim.columns.some(
              col => reviewContentToPlainDisplay(fields[col.id] ?? '').replace(/\s/g, '').length > 0,
            ),
        )
        .map(dim => dim.id),
    [fields, monthlyTemplate],
  );

  const aiText = (meta.ai_analysis ?? '').trim();
  const aiPreview = reviewAiPreviewTitle(aiText);
  const aiReadable = aiText ? formatReviewAiPayloadForCopy(parseReviewAiPayload(aiText)) : '';

  return {
    loading,
    showSkeleton: loading && !readyOnceRef.current,
    saving,
    canEdit,
    canGoNext,
    isCurrentMonth: monthStartYmd === currentMonthStart,
    monthStartYmd,
    monthLabel,
    totalDays,
    fields,
    monthlyTemplate,
    facts,
    weeklyLinkedCount,
    emptyDimensionIds,
    importingRollup,
    aiText,
    aiPreview,
    aiReadable,
    aiBusy,
    lastSavedAt,
    insightsOpen,
    insightsBusy,
    insightsError,
    insightsData,
    goPrevMonth,
    goCurrentMonth,
    goNextMonth,
    openDimension,
    openTemplateSettings,
    importEmptyFromWeekly,
    runAi,
    openPeriodInsights,
    retryPeriodInsights,
    closePeriodInsights,
    onAddInsightSuggestion,
  };
}
