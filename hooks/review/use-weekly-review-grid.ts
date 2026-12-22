/** 周复盘网格：装载 + 字段态（2.F.1）；共享装载/自动保存/AI 弹层见 review-grid-shared。 */
import {
  dailyEntryHasContent,
  formatRangeLabel,
  isDailySkipped,
  isoWeekNumber,
  loadReviewPeriodSnapshot,
  resolveReviewPeriodRolling,
  rollupWeeklyFieldsFromDailyEntries,
  WEEKLY_REVIEW_WEEKDAY_LABELS,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import {
  resolveReviewCycleForYmd,
  shiftReviewCycleStartYmd,
} from '@/hooks/review/review-cycle';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  useReviewAiSheet,
  useReviewGridAutosave,
  useReviewGridLoadLifecycle,
  type ReviewGridReloadFn,
} from '@/hooks/review/review-grid-shared';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { countDimensionsWithContent } from '@/hooks/review/daily-review-grid-helpers';
import { type ReviewDayFacts } from '@/lib/review/review-day-facts';
import { parseYmd } from '@/lib/date';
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
import { type WeeklyReviewMetrics } from '@/lib/repositories/insights/weekly-review';
import {
  fetchReviewPeriodFacts,
  fetchReviewWeekly,
  fetchWeeklyReviewMetrics,
  shouldFetchReviewFromApi,
} from '@/lib/review-page-api';
import {
  getWeeklyReviewJournalByWeek,
  upsertWeeklyReviewJournal,
} from '@/lib/repositories/insights/weekly-review-journal';
import { syncWeeklyReviewReminderNotification } from '@/lib/review/weekly-review-reminder-notifications';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type WeeklyReviewStat = {
  value: number | null;
  unit: string;
  prefix: string;
};

export type WeeklyReviewGridModel = {
  loading: boolean;
  /** 仅首屏未就绪时 true；已出过刊文后不再全屏骨架 */
  showSkeleton: boolean;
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
  goPrevWeek: () => void;
  goNextWeek: () => void;
  goCurrentWeek: () => void;
  canGoNextWeek: boolean;
  isCurrentWeek: boolean;
};

export function useWeeklyReviewGrid({
  pageApiKey,
  onRegisterReload,
  onWeekMetaChange,
  embedded = false,
  skipMountReload = false,
  active = true,
}: {
  pageApiKey: string;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  /** Hub 顶栏「第 N 周」跟翻周同步 */
  onWeekMetaChange?: (meta: {
    weekStartYmd: string;
    weekRangeLabel: string;
    canEdit: boolean;
  }) => void;
  /** Hub 内嵌：聚焦静默 skipNetwork */
  embedded?: boolean;
  /** Hub 内嵌：跳过挂载自动 reload */
  skipMountReload?: boolean;
  /** Hub 常驻栏是否当前可见 */
  active?: boolean;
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
  /** 翻周锚定日（落在目标周期内即可） */
  const [focusAnchorYmd, setFocusAnchorYmd] = useState(todayYmd);
  const { aiOpen, onOpenAi, onCloseAi } = useReviewAiSheet();
  const journalMetaRef = useRef({
    execution_score: 0,
    adjust_tasks: false,
    adjust_savings: false,
    adjust_plans: false,
  });

  const hydratedRef = useRef(false);
  const readyOnceRef = useRef(false);
  const loadGenRef = useRef(0);
  const focusAnchorRef = useRef(focusAnchorYmd);
  focusAnchorRef.current = focusAnchorYmd;
  const onWeekMetaChangeRef = useRef(onWeekMetaChange);
  onWeekMetaChangeRef.current = onWeekMetaChange;

  useEffect(() => {
    setFocusAnchorYmd(prev => {
      const todayCycle = resolveReviewCycleForYmd(todayYmd, configuredDow).startYmd;
      const prevCycle = resolveReviewCycleForYmd(prev, configuredDow).startYmd;
      // 逻辑日翻页：若仍停在「今天那一周」，跟到新今天
      if (prevCycle === todayCycle || prev === todayYmd) return todayYmd;
      return prev;
    });
  }, [configuredDow, todayYmd]);

  const skippedYmds = useMemo(() => {
    const set = new Set<string>();
    for (const e of dailyEntries) {
      if (isDailySkipped(e.ymd, reviewCycleEndYmd, configuredDow)) set.add(e.ymd);
    }
    return set;
  }, [configuredDow, dailyEntries, reviewCycleEndYmd]);

  const reload = useCallback(
    async (opts?: { silent?: boolean; skipNetwork?: boolean }) => {
      // 已首屏成功过则永远静默，避免快切再闪骨架
      const silent = opts?.silent === true || readyOnceRef.current;
      const skipNetwork = opts?.skipNetwork === true;
      const gen = ++loadGenRef.current;
      hydratedRef.current = false;
      if (!silent) setLoading(true);

      const runBody = async () => {
        await ensureBuiltinCascadeReviewModules();
        const anchorYmd = focusAnchorRef.current || todayYmd;
        // 网格禁止 home；本地缺周刊时才打 weekly
        const [snapshot, weeklyTpl] = await Promise.all([
          loadReviewPeriodSnapshot(todayYmd, { network: 'none', cycleAnchorYmd: anchorYmd }),
          listReviewTemplate('weekly'),
        ]);
        if (gen !== loadGenRef.current) return;

        const rolling = resolveReviewPeriodRolling(
          parseYmd(anchorYmd) ?? new Date(),
          snapshot.configuredDow,
        );
        const todayRolling = resolveReviewPeriodRolling(
          parseYmd(todayYmd) ?? new Date(),
          snapshot.configuredDow,
        );
        const startYmd = rolling.startYmd;
        /** 已结束 / 当天为终点的周期可写；未来周期只读 */
        const editableCycle = rolling.endYmd <= todayYmd;
        const isFocusCurrent = startYmd === todayRolling.startYmd;
        const nextCanEdit = editableCycle && (isFocusCurrent ? snapshot.canEditWeekly : true);

        setConfiguredDow(snapshot.configuredDow);
        setCanEdit(nextCanEdit);
        setWeekRangeLabel(snapshot.weekRangeLabel || formatRangeLabel(rolling.start, rolling.end));
        setDailyEntries(snapshot.dailyEntries);
        setReviewCycleEndYmd(snapshot.reviewCycleEndYmd || rolling.endYmd);
        setPeriodStartYmd(startYmd);
        setWeeklyTemplate(weeklyTpl);
        onWeekMetaChangeRef.current?.({
          weekStartYmd: startYmd,
          weekRangeLabel: snapshot.weekRangeLabel || formatRangeLabel(rolling.start, rolling.end),
          canEdit: nextCanEdit,
        });

        const wColIds = collectColumnIds(weeklyTpl);
        const skipYmds = new Set<string>();
        for (const e of snapshot.dailyEntries) {
          if (isDailySkipped(e.ymd, snapshot.reviewCycleEndYmd || rolling.endYmd, snapshot.configuredDow)) {
            skipYmds.add(e.ymd);
          }
        }
        let row = await getWeeklyReviewJournalByWeek(startYmd);
        if (!row && !skipNetwork && shouldFetchReviewFromApi()) {
          await fetchReviewWeekly({ weekStart: startYmd }).catch(() => null);
          row = await getWeeklyReviewJournalByWeek(startYmd);
        }
        if (gen !== loadGenRef.current) return;

        const base = row ? parseWeeklyReviewFields(row, wColIds) : emptyFieldValues(wColIds);
        // 刊文先出屏：文本 rollup，不挡骨架；facts 后台补
        setFields(
          await rollupWeeklyFieldsFromDailyEntries(
            base,
            snapshot.dailyEntries,
            snapshot.reviewCycleEndYmd || rolling.endYmd,
            snapshot.configuredDow,
            { facts: null },
          ),
        );
        setAiCoaching(row?.ai_coaching ?? null);
        setSummarizedAt(new Date());
        journalMetaRef.current = {
          execution_score: row?.execution_score ?? 0,
          adjust_tasks: row?.adjust_tasks === 1,
          adjust_savings: row?.adjust_savings === 1,
          adjust_plans: row?.adjust_plans === 1,
        };

        // 刊文就绪即结束骨架
        setLoading(false);
        hydratedRef.current = true;
        readyOnceRef.current = true;

        // metrics / period-facts 后台补，不挡住 Hub notifyAll
        void (async () => {
          const [weekMetrics, periodFacts] = await Promise.all([
            fetchWeeklyReviewMetrics(rolling.end, 'rolling-7').catch(() => null),
            fetchReviewPeriodFacts({
              start: startYmd,
              end: rolling.endYmd,
              scope: 'weekly',
              skipYmds,
            }).catch(() => null),
          ]);
          if (gen !== loadGenRef.current) return;
          setMetrics(weekMetrics);
          setFacts(periodFacts);
          setFields(
            await rollupWeeklyFieldsFromDailyEntries(
              base,
              snapshot.dailyEntries,
              snapshot.reviewCycleEndYmd || rolling.endYmd,
              snapshot.configuredDow,
              { facts: periodFacts },
            ),
          );
        })();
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
        setWeeklyTemplate([]);
        setFacts(null);
        setAiCoaching(null);
        setMetrics(null);
      } finally {
        if (gen !== loadGenRef.current) return;
        setLoading(false);
        hydratedRef.current = true;
        readyOnceRef.current = true;
      }
    },
    [todayYmd, wrapLoad],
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

  /** 翻周后重装本周刊文（静默，避免骨架闪） */
  useEffect(() => {
    if (!readyOnceRef.current) return;
    void reload({ silent: true, skipNetwork: false });
  }, [focusAnchorYmd, reload]);

  const todayCycleStart = useMemo(
    () => resolveReviewCycleForYmd(todayYmd, configuredDow).startYmd,
    [configuredDow, todayYmd],
  );
  const focusCycleStart = useMemo(
    () => resolveReviewCycleForYmd(focusAnchorYmd, configuredDow).startYmd,
    [configuredDow, focusAnchorYmd],
  );
  const isCurrentWeek = focusCycleStart === todayCycleStart;
  const canGoNextWeek = focusCycleStart < todayCycleStart;

  const goPrevWeek = useCallback(() => {
    setFocusAnchorYmd(shiftReviewCycleStartYmd(focusCycleStart, -1));
  }, [focusCycleStart]);

  const goNextWeek = useCallback(() => {
    if (!canGoNextWeek) return;
    setFocusAnchorYmd(shiftReviewCycleStartYmd(focusCycleStart, 1));
  }, [canGoNextWeek, focusCycleStart]);

  const goCurrentWeek = useCallback(() => {
    setFocusAnchorYmd(todayYmd);
  }, [todayYmd]);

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
    showSkeleton: loading && !readyOnceRef.current,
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
    goPrevWeek,
    goNextWeek,
    goCurrentWeek,
    canGoNextWeek,
    isCurrentWeek,
  };
}
