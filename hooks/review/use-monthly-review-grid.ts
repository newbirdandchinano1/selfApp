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
import {
  loadReviewPeriodFacts,
  type ReviewDayFacts,
} from '@/lib/review/review-day-facts';
import { periodInsightsReview } from '@/lib/zhipu-image-parse';
import {
  collectColumnIds,
  hasAnyFilledField,
  migrateMonthlyLegacyFields,
  parseDailyReviewBody,
  parseDailyReviewJournal,
  serializeReviewBody,
  type ReviewFieldValues,
  type ReviewJournalMeta,
} from '@/lib/repositories/insights/review-journal-body';
import {
  getMonthlyReviewJournalByMonth,
  listMonthlyReviewsBetween,
  upsertMonthlyReviewJournal,
} from '@/lib/repositories/insights/monthly-review-journal';
import { listDailyReviewsBetween } from '@/lib/repositories/insights/daily-review-journal';
import { listWeeklyReviewsBetween } from '@/lib/repositories/insights/weekly-review-journal';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import {
  ensureBuiltinCascadeReviewModules,
  listReviewTemplate,
} from '@/lib/repositories/insights/review-template';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import {
  fetchReviewCatalog,
  fetchReviewJournal,
  shouldFetchReviewFromApi,
} from '@/lib/review-page-api';
import {
  buildMonthlyHeatRows,
  clockLabel,
  dailyFillLevel,
  daysInMonth,
  parseYmdParts,
  type MonthlyHeatCell,
} from '@/hooks/review/monthly-review-grid-helpers';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type MonthlyHeatDaySummary = {
  ymd: string;
  day: number;
  level: number;
  preview: string;
};

export type MonthlyReviewGridModel = {
  loading: boolean;
  saving: boolean;
  canEdit: boolean;
  canGoNext: boolean;
  isCurrentMonth: boolean;
  monthStartYmd: string;
  monthLabel: string;
  monthNumber: number;
  totalDays: number;
  fields: ReviewFieldValues;
  monthlyTemplate: ReviewDimensionTemplate[];
  facts: ReviewDayFacts | null;
  heatCells: MonthlyHeatCell[][];
  heatDayByYmd: Record<string, MonthlyHeatDaySummary>;
  reviewedDays: number;
  completionRate: number;
  monthStreak: number;
  badgeText: string;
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
  openDay: (ymd: string) => void;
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
}: {
  pageApiKey: string;
  onRegisterReload?: (reload: () => Promise<void>) => void;
  onMonthLabelChange?: (label: string) => void;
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
  const [dailyEntries, setDailyEntries] = useState<Array<{ ymd: string; fields: ReviewFieldValues }>>([]);
  const [filledMonthKeys, setFilledMonthKeys] = useState<Set<string>>(new Set());
  const [weeklyLinkedCount, setWeeklyLinkedCount] = useState(0);
  const [importingRollup, setImportingRollup] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsBusy, setInsightsBusy] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsData, setInsightsData] = useState<ReviewPeriodInsightsResult | null>(null);

  const hydratedRef = useRef(false);
  const lastPersistedBodyRef = useRef<string | null>(null);

  const canEdit = isMonthlyReviewEditable(monthStartYmd, todayYmd);
  const currentMonthStart = monthStartYmdFromYmd(todayYmd);
  const canGoNext = monthStartYmd < currentMonthStart;
  const monthLabel = formatReviewMonthLabel(monthStartYmd);
  const monthParts = parseYmdParts(monthStartYmd);
  const monthNumber = monthParts?.m ?? 1;
  const totalDays = daysInMonth(monthStartYmd);

  useEffect(() => {
    onMonthLabelChange?.(monthLabel);
  }, [monthLabel, onMonthLabelChange]);

  const reload = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent === true;
      hydratedRef.current = false;
      if (!silent) setLoading(true);
      try {
        await wrapLoad(async () => {
          await ensureBuiltinCascadeReviewModules();
          const monthEnd = monthEndYmdFromMonthStart(monthStartYmd);
          const historyStart = shiftMonthStartYmd(monthStartYmd, -11);
          if (shouldFetchReviewFromApi()) {
            await Promise.all([
              fetchReviewCatalog({ scope: 'monthly' }),
              fetchReviewCatalog({ scope: 'weekly' }),
              fetchReviewJournal({ scope: 'monthly', start: historyStart, end: monthEnd }),
              fetchReviewJournal({
                scope: 'weekly',
                start: monthStartYmd,
                end: monthEnd,
              }),
              fetchReviewJournal({
                scope: 'daily',
                start: monthStartYmd,
                end: monthEnd,
              }),
            ]);
          }
          const [tpl, row, dailyTpl, dailyRows, monthlyRows, weeklyRows, periodFacts] = await Promise.all([
            listReviewTemplate('monthly'),
            getMonthlyReviewJournalByMonth(monthStartYmd),
            listReviewTemplate('daily'),
            listDailyReviewsBetween(monthStartYmd, monthEnd),
            listMonthlyReviewsBetween(historyStart, monthEnd),
            listWeeklyReviewsBetween(monthStartYmd, monthEnd),
            loadReviewPeriodFacts(monthStartYmd, monthEnd).catch(() => null),
          ]);
          setMonthlyTemplate(tpl);
          setFacts(periodFacts);
          const colIds = collectColumnIds(tpl);
          const journal = parseDailyReviewJournal(row?.body ?? null, colIds);
          const migrated = migrateMonthlyLegacyFields(journal.fields, row?.body);
          const fieldsWithRollup = await rollupMonthlyFieldsFromWeeklyJournals(migrated, monthStartYmd);
          setFields(fieldsWithRollup);
          setMeta(journal.meta);
          lastPersistedBodyRef.current = serializeReviewBody(migrated, journal.meta);

          const dailyColIds = collectColumnIds(dailyTpl);
          setDailyEntries(
            dailyRows.map(dailyRow => ({
              ymd: dailyRow.record_date_ymd,
              fields: parseDailyReviewBody(dailyRow.body ?? '', dailyColIds),
            })),
          );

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

          const filledMonths = new Set<string>();
          for (const monthlyRow of monthlyRows) {
            const monthFields = parseDailyReviewBody(monthlyRow.body ?? '', colIds);
            if (hasAnyFilledField(monthFields)) {
              filledMonths.add(monthStartYmdFromYmd(monthlyRow.month_start_ymd));
            }
          }
          if (hasAnyFilledField(fieldsWithRollup)) filledMonths.add(monthStartYmd);
          setFilledMonthKeys(filledMonths);
        });
      } catch {
        setFields({});
        setMeta({});
        setMonthlyTemplate([]);
        setFacts(null);
        setDailyEntries([]);
        setFilledMonthKeys(new Set());
        setWeeklyLinkedCount(0);
        lastPersistedBodyRef.current = null;
      } finally {
        setLoading(false);
        hydratedRef.current = true;
      }
    },
    [monthStartYmd, wrapLoad],
  );

  useReviewGridLoadLifecycle({ reload, onRegisterReload });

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

  const openDay = useCallback(
    (ymd: string) => {
      router.push({ pathname: '/daily-review/[ymd]', params: { ymd } });
    },
    [router],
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
      Alert.alert('暂不可用', '未来月份仅可查看，不可生成 AI 分析。');
      return;
    }
    const gate = reviewCanRunAiAnalysis({ scope: 'monthly', template: monthlyTemplate, fields });
    if (!gate.ok) {
      Alert.alert('暂不可用', gate.reason);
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

  const heatCells = useMemo(
    () => buildMonthlyHeatRows(dailyEntries, monthStartYmd, todayYmd, totalDays),
    [dailyEntries, monthStartYmd, todayYmd, totalDays],
  );

  const heatDayByYmd = useMemo(() => {
    const map: Record<string, MonthlyHeatDaySummary> = {};
    for (const entry of dailyEntries) {
      const level = dailyFillLevel(entry.fields);
      const lines = Object.values(entry.fields)
        .map(v => reviewContentToPlainDisplay(v ?? '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      const day = Number(entry.ymd.slice(8, 10));
      map[entry.ymd] = {
        ymd: entry.ymd,
        day,
        level,
        preview: lines.slice(0, 2).join(' · ') || (level > 0 ? '已有记录' : '未记录'),
      };
    }
    return map;
  }, [dailyEntries]);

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

  const reviewedDays = useMemo(
    () => dailyEntries.reduce((count, entry) => count + (dailyFillLevel(entry.fields) > 0 ? 1 : 0), 0),
    [dailyEntries],
  );

  const completionRate = useMemo(() => {
    const parts = parseYmdParts(todayYmd);
    const startParts = parseYmdParts(monthStartYmd);
    if (!parts || !startParts) return 0;
    const isCurrent = parts.y === startParts.y && parts.m === startParts.m;
    const isFuture = monthStartYmd > currentMonthStart;
    if (isFuture) return 0;
    const denominator = isCurrent ? parts.d : totalDays;
    if (denominator <= 0) return 0;
    return Math.min(100, Math.round((reviewedDays / denominator) * 100));
  }, [todayYmd, monthStartYmd, currentMonthStart, totalDays, reviewedDays]);

  const monthStreak = useMemo(() => {
    let cursor = filledMonthKeys.has(monthStartYmd)
      ? monthStartYmd
      : shiftMonthStartYmd(monthStartYmd, -1);
    let streak = 0;
    for (let i = 0; i < 24; i++) {
      if (!filledMonthKeys.has(cursor)) break;
      streak += 1;
      cursor = shiftMonthStartYmd(cursor, -1);
    }
    return streak;
  }, [filledMonthKeys, monthStartYmd]);

  const badgeText =
    completionRate >= 80
      ? '稳步生长'
      : completionRate >= 50
        ? '渐入佳境'
        : reviewedDays > 0
          ? '正在积累'
          : weeklyLinkedCount > 0
            ? '可从周刊起步'
            : '新折页 · 慢慢写';

  const aiText = (meta.ai_analysis ?? '').trim();
  const aiPreview = reviewAiPreviewTitle(aiText);
  const aiReadable = aiText ? formatReviewAiPayloadForCopy(parseReviewAiPayload(aiText)) : '';

  return {
    loading,
    saving,
    canEdit,
    canGoNext,
    isCurrentMonth: monthStartYmd === currentMonthStart,
    monthStartYmd,
    monthLabel,
    monthNumber,
    totalDays,
    fields,
    monthlyTemplate,
    facts,
    heatCells,
    heatDayByYmd,
    reviewedDays,
    completionRate,
    monthStreak,
    badgeText,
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
    openDay,
    openTemplateSettings,
    importEmptyFromWeekly,
    runAi,
    openPeriodInsights,
    retryPeriodInsights,
    closePeriodInsights,
    onAddInsightSuggestion,
  };
}
