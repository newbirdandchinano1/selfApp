/** 周复盘网格：装载 + 字段态（2.F.1）；共享装载/自动保存/AI 弹层见 review-grid-shared。 */
import {
  dailyEntryHasContent,
  isDailySkipped,
  isoWeekNumber,
  loadReviewPeriodSnapshot,
  rollupWeeklyFieldsFromDailyEntries,
  WEEKLY_REVIEW_WEEKDAY_LABELS,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  useReviewAiSheet,
  useReviewGridAutosave,
  useReviewGridLoadLifecycle,
} from '@/hooks/review/review-grid-shared';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { countDimensionsWithContent } from '@/hooks/review/daily-review-grid-helpers';
import {
  loadReviewPeriodFacts,
  type ReviewDayFacts,
} from '@/lib/review/review-day-facts';
import {
  collectColumnIds,
  emptyFieldValues,
  parseWeeklyReviewFields,
  type ReviewFieldValues,
} from '@/lib/repositories/insights/review-journal-body';
import {
  ensureBuiltinCascadeReviewModules,
  listReviewTemplate,
} from '@/lib/repositories/insights/review-template';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import {
  getRollingSevenDayRange,
  getRollingSevenDayRangeEndingOnNextReviewDay,
  type WeeklyReviewMetrics,
} from '@/lib/repositories/insights/weekly-review';
import { fetchWeeklyReviewMetrics } from '@/lib/review-page-api';
import {
  getWeeklyReviewJournalByWeek,
  upsertWeeklyReviewJournal,
} from '@/lib/repositories/insights/weekly-review-journal';
import { syncWeeklyReviewReminderNotification } from '@/lib/review/weekly-review-reminder-notifications';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

export type WeeklyReviewStat = {
  value: number | null;
  unit: string;
  prefix: string;
};

export type WeeklyReviewGridModel = {
  loading: boolean;
  saving: boolean;
  todayYmd: string;
  canEdit: boolean;
  /** 非复盘日也可写草稿维度并落库 */
  canDraft: boolean;
  fields: ReviewFieldValues;
  weeklyTemplate: ReviewDimensionTemplate[];
  facts: ReviewDayFacts | null;
  dailyEntries: DailyEntry[];
  configuredDow: number | null;
  configuredDowLabel: string | undefined;
  periodStartYmd: string;
  reviewCycleEndYmd: string;
  weekRangeLabel: string;
  summarizedAt: Date | null;
  aiCoaching: string | null;
  aiOpen: boolean;
  skippedYmds: Set<string>;
  weekNo: number;
  weekYear: number;
  stats: WeeklyReviewStat[];
  filledDimensionCount: number;
  firstOpenDimensionId: string | undefined;
  openDimension: (dimensionId: string) => void;
  openDay: (ymd: string) => void;
  openSettings: () => void;
  openWeeklyForm: () => void;
  openCalendar: () => void;
  onOpenAi: () => void;
  onCloseAi: () => void;
  persistAiText: (text: string) => Promise<void>;
  entryHasContent: (entry: DailyEntry) => boolean;
};

export function useWeeklyReviewGrid({
  pageApiKey,
  onRegisterReload,
}: {
  pageApiKey: string;
  onRegisterReload?: (reload: () => Promise<void>) => void;
}): WeeklyReviewGridModel {
  const router = useRouter();
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const { wrapLoad } = usePageApiSync(pageApiKey);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<ReviewFieldValues>({});
  const [weeklyTemplate, setWeeklyTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [facts, setFacts] = useState<ReviewDayFacts | null>(null);
  const [dailyEntries, setDailyEntries] = useState<DailyEntry[]>([]);
  const [metrics, setMetrics] = useState<WeeklyReviewMetrics | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [configuredDow, setConfiguredDow] = useState<number | null>(null);
  const [periodStartYmd, setPeriodStartYmd] = useState('');
  const [reviewCycleEndYmd, setReviewCycleEndYmd] = useState('');
  const [weekRangeLabel, setWeekRangeLabel] = useState('');
  const [summarizedAt, setSummarizedAt] = useState<Date | null>(null);
  const [aiCoaching, setAiCoaching] = useState<string | null>(null);
  const { aiOpen, onOpenAi, onCloseAi } = useReviewAiSheet();
  const journalMetaRef = useRef({
    execution_score: 0,
    adjust_tasks: false,
    adjust_savings: false,
    adjust_plans: false,
  });

  const hydratedRef = useRef(false);

  const skippedYmds = useMemo(() => {
    const set = new Set<string>();
    for (const e of dailyEntries) {
      if (isDailySkipped(e.ymd, reviewCycleEndYmd, configuredDow)) set.add(e.ymd);
    }
    return set;
  }, [configuredDow, dailyEntries, reviewCycleEndYmd]);

  const reload = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent === true;
      hydratedRef.current = false;
      if (!silent) setLoading(true);
      try {
        await wrapLoad(async () => {
          await ensureBuiltinCascadeReviewModules();
          const [snapshot, weeklyTpl] = await Promise.all([
            loadReviewPeriodSnapshot(todayYmd),
            listReviewTemplate('weekly'),
          ]);
          setConfiguredDow(snapshot.configuredDow);
          setCanEdit(snapshot.canEditWeekly);
          setWeekRangeLabel(snapshot.weekRangeLabel);
          setDailyEntries(snapshot.dailyEntries);
          setReviewCycleEndYmd(snapshot.reviewCycleEndYmd);

          const rolling =
            snapshot.configuredDow !== null
              ? getRollingSevenDayRangeEndingOnNextReviewDay(new Date(), snapshot.configuredDow)
              : getRollingSevenDayRange(new Date());
          const startYmd = rolling.startYmd;
          setPeriodStartYmd(startYmd);
          setWeeklyTemplate(weeklyTpl);

          const wColIds = collectColumnIds(weeklyTpl);
          const skipYmds = new Set<string>();
          for (const e of snapshot.dailyEntries) {
            if (isDailySkipped(e.ymd, snapshot.reviewCycleEndYmd, snapshot.configuredDow)) {
              skipYmds.add(e.ymd);
            }
          }
          const [row, weekMetrics, periodFacts] = await Promise.all([
            getWeeklyReviewJournalByWeek(startYmd),
            fetchWeeklyReviewMetrics(rolling.end, 'rolling-7').catch(() => null),
            loadReviewPeriodFacts(startYmd, rolling.endYmd, { skipYmds }).catch(() => null),
          ]);
          const base = row ? parseWeeklyReviewFields(row, wColIds) : emptyFieldValues(wColIds);
          setFields(
            await rollupWeeklyFieldsFromDailyEntries(
              base,
              snapshot.dailyEntries,
              snapshot.reviewCycleEndYmd,
              snapshot.configuredDow,
            ),
          );
          setFacts(periodFacts);
          setAiCoaching(row?.ai_coaching ?? null);
          setMetrics(weekMetrics);
          setSummarizedAt(new Date());
          journalMetaRef.current = {
            execution_score: row?.execution_score ?? 0,
            adjust_tasks: row?.adjust_tasks === 1,
            adjust_savings: row?.adjust_savings === 1,
            adjust_plans: row?.adjust_plans === 1,
          };
        });
      } catch {
        setFields({});
        setWeeklyTemplate([]);
        setFacts(null);
        setAiCoaching(null);
        setMetrics(null);
      } finally {
        setLoading(false);
        hydratedRef.current = true;
      }
    },
    [todayYmd, wrapLoad],
  );

  useReviewGridLoadLifecycle({ reload, onRegisterReload });

  /** 复盘日全开；非复盘日也允许草稿维度落库（素材暂存） */
  const canDraft = configuredDow !== null;
  const canPersist = canEdit || canDraft;

  const persist = useCallback(async () => {
    if (!canPersist || !periodStartYmd) return;
    setSaving(true);
    try {
      const meta = journalMetaRef.current;
      await upsertWeeklyReviewJournal({
        week_start_ymd: periodStartYmd,
        fields,
        execution_score: meta.execution_score,
        adjust_tasks: meta.adjust_tasks,
        adjust_savings: meta.adjust_savings,
        adjust_plans: meta.adjust_plans,
      });
      void syncWeeklyReviewReminderNotification();
      setSummarizedAt(new Date());
    } catch (e) {
      console.warn('weekly review save', e);
      toast.error(toUserMessage(e, '复盘保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [canPersist, fields, periodStartYmd]);

  useReviewGridAutosave({
    canEdit: canPersist,
    persist,
    hydratedRef,
    watch: fields,
  });

  const openDimension = useCallback(
    (dimensionId: string) => {
      if (!periodStartYmd) return;
      router.push({
        pathname: '/weekly-review/[weekStartYmd]/[dimensionId]',
        params: { weekStartYmd: periodStartYmd, dimensionId },
      });
    },
    [periodStartYmd, router],
  );

  const persistAiText = useCallback(
    async (text: string) => {
      if (!periodStartYmd) return;
      const meta = journalMetaRef.current;
      await upsertWeeklyReviewJournal({
        week_start_ymd: periodStartYmd,
        fields,
        execution_score: meta.execution_score,
        adjust_tasks: meta.adjust_tasks,
        adjust_savings: meta.adjust_savings,
        adjust_plans: meta.adjust_plans,
        ai_coaching: text,
      });
      setAiCoaching(text);
    },
    [fields, periodStartYmd],
  );

  const openDay = useCallback(
    (ymd: string) => {
      router.push({ pathname: '/daily-review/[ymd]', params: { ymd } });
    },
    [router],
  );

  const openSettings = useCallback(() => {
    router.push('/review-settings');
  }, [router]);

  const openWeeklyForm = useCallback(() => {
    router.push('/weekly-review-form');
  }, [router]);

  const openCalendar = useCallback(() => {
    router.push('/review-calendar');
  }, [router]);

  const configuredDowLabel = useMemo(
    () => (configuredDow !== null ? WEEKLY_REVIEW_WEEKDAY_LABELS[configuredDow] : undefined),
    [configuredDow],
  );

  const weekAnchorYmd = periodStartYmd || dailyEntries[0]?.ymd || todayYmd;
  const weekNo = useMemo(() => isoWeekNumber(weekAnchorYmd), [weekAnchorYmd]);
  const weekYear = Number(weekAnchorYmd.slice(0, 4)) || new Date().getFullYear();

  const filledDimensionCount = useMemo(
    () => countDimensionsWithContent('weekly', weeklyTemplate, fields, facts),
    [weeklyTemplate, fields, facts],
  );
  const firstOpenDimensionId = useMemo(() => {
    for (const dim of weeklyTemplate) {
      const has = dim.columns.some(col => (fields[col.id] ?? '').trim().length > 0);
      // 感想空优先打开；事实卡有数据也算有内容，这里仍优先未写感想
      if (!has && (dim.title.includes('复盘') || dim.id.includes('my_review'))) return dim.id;
    }
    return weeklyTemplate.find(dim => dim.columns.every(col => !(fields[col.id] ?? '').trim()))?.id
      ?? weeklyTemplate[0]?.id;
  }, [weeklyTemplate, fields]);

  const stats: WeeklyReviewStat[] = metrics
    ? [
        { value: metrics.tasksCompleted, unit: '项任务完成', prefix: '' },
        { value: metrics.habitCheckInTotal, unit: '次打卡', prefix: '' },
        { value: metrics.savingsWeekTotal, unit: '存下', prefix: '¥' },
      ]
    : [
        { value: null, unit: '项任务完成', prefix: '' },
        { value: null, unit: '次打卡', prefix: '' },
        { value: null, unit: '存下', prefix: '¥' },
      ];

  return {
    loading,
    saving,
    todayYmd,
    canEdit,
    canDraft,
    fields,
    weeklyTemplate,
    facts,
    dailyEntries,
    configuredDow,
    configuredDowLabel,
    periodStartYmd,
    reviewCycleEndYmd,
    weekRangeLabel,
    summarizedAt,
    aiCoaching,
    aiOpen,
    skippedYmds,
    weekNo,
    weekYear,
    stats,
    filledDimensionCount,
    firstOpenDimensionId,
    openDimension,
    openDay,
    openSettings,
    openWeeklyForm,
    openCalendar,
    onOpenAi,
    onCloseAi,
    persistAiText,
    entryHasContent: entry => dailyEntryHasContent(entry.fields),
  };
}
