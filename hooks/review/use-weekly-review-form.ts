/**
 * 周复盘经典表单业务 Hook（2.F.4）：加载 / 自动保存 / AI / 字段态与派生。
 * 组件只消费本 Hook 返回的 model 做 JSX；无 JSX。
 */
import {
  countEditableDailyEntries,
  countFilledDailyEntries,
  dailyEntryHasContent,
  loadReviewPeriodSnapshot,
  rollupWeeklyFieldsFromDailyEntries,
  WEEKLY_REVIEW_WEEKDAY_LABELS,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useDailyReviewOpenClock } from '@/hooks/review/use-daily-review-open-clock';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { resetPageApiSession, shouldSkipPageFocusApiRefresh } from '@/lib/page-api-session';
import {
  buildDailyDigest,
  collectColumnIds,
  emptyFieldValues,
  parseWeeklyReviewFields,
  type ReviewFieldValues,
} from '@/lib/repositories/insights/review-journal-body';
import { listReviewTemplate } from '@/lib/repositories/insights/review-template';
import { builtinReviewColumnId } from '@/lib/repositories/insights/review-template-defaults';
import type {
  ReviewColumnTemplate,
  ReviewDimensionTemplate,
} from '@/lib/repositories/insights/review-template.types';
import {
  getRollingSevenDayRangeEndingOnNextReviewDay,
  type WeeklyReviewMetrics,
} from '@/lib/repositories/insights/weekly-review';
import { fetchWeeklyReviewMetrics } from '@/lib/review-page-api';
import {
  getWeeklyReviewJournalByWeek,
  setWeeklyReviewCoachingText,
  upsertWeeklyReviewJournal,
} from '@/lib/repositories/insights/weekly-review-journal';
import {
  generateWeeklyReviewCoaching,
  weeklyReviewHasEnoughText,
} from '@/lib/review/weekly-review-coaching';
import { isDailyReviewSkippedOnWeeklyReviewDay } from '@/lib/review/weekly-review-settings';
import {
  clockLabel,
  compactMonthDay,
  isoWeekNumber,
  SCORE_NOTES,
  type ScoreNote,
  weekdayOfYmd,
} from '@/hooks/review/weekly-review-form-helpers';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_API_KEY = 'weekly-review-form';
const AUTO_SAVE_MS = 900;

export type WeeklyReviewDayDot = {
  ymd: string;
  label: string;
  skipped: boolean;
  filled: boolean;
  today: boolean;
};

export type WeeklyReviewFormModel = {
  embedded: boolean;
  insetsTop: number;
  insetsBottom: number;
  loading: boolean;
  saving: boolean;
  aiBusy: boolean;
  metricsOpen: boolean;
  dailyReviewsOpen: boolean;
  fieldsOpen: boolean;
  canEdit: boolean;
  configuredDow: number | null;
  weekRangeLabel: string;
  metrics: WeeklyReviewMetrics | null;
  weeklyTemplate: ReviewDimensionTemplate[];
  weeklyFields: ReviewFieldValues;
  executionScore: number;
  aiCoaching: string | null;
  adjustTasks: boolean;
  adjustSavings: boolean;
  adjustPlans: boolean;
  lastSavedAt: string | null;
  refreshControl: React.ReactElement<RefreshControlProps>;
  scoreNote: ScoreNote;
  dailyFilledCount: number;
  editableDayTotal: number;
  dayDots: WeeklyReviewDayDot[];
  filledDailyEntries: DailyEntry[];
  referenceEntries: DailyEntry[];
  allDailyColumns: ReviewColumnTemplate[];
  quoteColumnId: string | null;
  quoteValue: string;
  filledFieldCount: number;
  weeklyColumnIds: string[];
  detailDimensions: ReviewDimensionTemplate[];
  aiReady: boolean;
  weekSubtitle: string;
  toggleDailyRefs: () => void;
  toggleMetricsRefs: () => void;
  toggleFieldsOpen: () => void;
  setWeeklyField: (columnId: string, value: string) => void;
  onToggleScore: (n: number) => void;
  onChangeAdjust: (key: 'tasks' | 'savings' | 'plans', value: boolean) => void;
  goDailyReview: (ymd: string) => void;
  onOpenDailyList: () => void;
  onOpenTemplateSettings: () => void;
  onOpenReviewSettings: () => void;
  onCopyDailyDigest: () => void;
  onInsertDailyDigest: () => void;
  onGenerateAi: () => void;
  onGoTasks: () => void;
  onGoFinanceCalendar: () => void;
  onSaveDraft: () => void;
  onBack: () => void;
};

export type UseWeeklyReviewFormOptions = {
  embedded?: boolean;
  pageApiKey?: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: () => Promise<void>) => void;
};

export function useWeeklyReviewForm({
  embedded = false,
  pageApiKey,
  refreshControl: externalRefreshControl,
  onRegisterReload,
}: UseWeeklyReviewFormOptions = {}): WeeklyReviewFormModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const apiKey = pageApiKey ?? PAGE_API_KEY;
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const { openClock, openTick } = useDailyReviewOpenClock(todayYmd, todayYmd);
  const { wrapLoad } = usePageApiSync(apiKey);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [dailyReviewsOpen, setDailyReviewsOpen] = useState(false);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [configuredDow, setConfiguredDow] = useState<number | null>(null);
  const [periodStartYmd, setPeriodStartYmd] = useState('');
  const [weekRangeLabel, setWeekRangeLabel] = useState('');
  const [reviewCycleEndYmd, setReviewCycleEndYmd] = useState('');
  const [metrics, setMetrics] = useState<WeeklyReviewMetrics | null>(null);
  const [dailyTemplate, setDailyTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [weeklyTemplate, setWeeklyTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [dailyEntries, setDailyEntries] = useState<DailyEntry[]>([]);
  const [weeklyFields, setWeeklyFields] = useState<ReviewFieldValues>({});
  const [executionScore, setExecutionScore] = useState(0);
  const [aiCoaching, setAiCoaching] = useState<string | null>(null);
  const [adjustTasks, setAdjustTasks] = useState(false);
  const [adjustSavings, setAdjustSavings] = useState(false);
  const [adjustPlans, setAdjustPlans] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const hydratedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toggleDailyRefs = useCallback(() => {
    setDailyReviewsOpen(v => !v);
  }, []);

  const toggleMetricsRefs = useCallback(() => {
    setMetricsOpen(v => !v);
  }, []);

  const toggleFieldsOpen = useCallback(() => {
    setFieldsOpen(v => !v);
  }, []);

  const reload = useCallback(
    async (forceRefresh = false) => {
      hydratedRef.current = false;
      setLoading(true);
      try {
        await wrapLoad(async () => {
          const [snapshot, weeklyTpl] = await Promise.all([
            loadReviewPeriodSnapshot(todayYmd),
            listReviewTemplate('weekly'),
          ]);
          setConfiguredDow(snapshot.configuredDow);
          setCanEdit(snapshot.canEditWeekly);
          setWeekRangeLabel(snapshot.weekRangeLabel);
          setReviewCycleEndYmd(snapshot.reviewCycleEndYmd);
          setDailyTemplate(snapshot.dailyTemplate);
          setDailyEntries(snapshot.dailyEntries);
          setWeeklyTemplate(weeklyTpl);
          const wColIds = collectColumnIds(weeklyTpl);

          const today = new Date();
          const rolling =
            snapshot.configuredDow !== null
              ? getRollingSevenDayRangeEndingOnNextReviewDay(today, snapshot.configuredDow)
              : null;
          const metricsAnchor = rolling
            ? new Date(rolling.end.getFullYear(), rolling.end.getMonth(), rolling.end.getDate())
            : today;
          const weekStart = snapshot.periodStartYmd || rolling?.startYmd || '';

          if (!snapshot.canEditWeekly || !weekStart) {
            setPeriodStartYmd('');
            setMetrics(null);
            const previewRow = weekStart ? await getWeeklyReviewJournalByWeek(weekStart) : null;
            const base = previewRow
              ? parseWeeklyReviewFields(previewRow, wColIds)
              : emptyFieldValues(wColIds);
            setWeeklyFields(
              await rollupWeeklyFieldsFromDailyEntries(
                base,
                snapshot.dailyEntries,
                snapshot.reviewCycleEndYmd,
                snapshot.configuredDow,
              ),
            );
            setExecutionScore(0);
            setAiCoaching(null);
            setAdjustTasks(false);
            setAdjustSavings(false);
            setAdjustPlans(false);
            return;
          }

          setPeriodStartYmd(weekStart);
          const [row, m] = await Promise.all([
            getWeeklyReviewJournalByWeek(weekStart),
            fetchWeeklyReviewMetrics(metricsAnchor, 'rolling-7'),
          ]);
          setMetrics(m);
          const base = row ? parseWeeklyReviewFields(row, wColIds) : emptyFieldValues(wColIds);
          setWeeklyFields(
            await rollupWeeklyFieldsFromDailyEntries(
              base,
              snapshot.dailyEntries,
              snapshot.reviewCycleEndYmd,
              snapshot.configuredDow,
            ),
          );
          if (row) {
            setExecutionScore(row.execution_score > 0 ? row.execution_score : 0);
            setAiCoaching(row.ai_coaching);
            setAdjustTasks(row.adjust_tasks === 1);
            setAdjustSavings(row.adjust_savings === 1);
            setAdjustPlans(row.adjust_plans === 1);
          } else {
            setExecutionScore(0);
            setAiCoaching(null);
            setAdjustTasks(false);
            setAdjustSavings(false);
            setAdjustPlans(false);
          }
        }, forceRefresh);
      } catch {
        setMetrics(null);
      } finally {
        setLoading(false);
        hydratedRef.current = true;
      }
    },
    [todayYmd, wrapLoad],
  );

  const { refreshControl: internalRefreshControl } = usePagePullRefresh(
    embedded && externalRefreshControl ? `${apiKey}-weekly` : apiKey,
    reload,
  );
  const refreshControl = externalRefreshControl ?? internalRefreshControl;

  useEffect(() => {
    if (!embedded || !onRegisterReload) return;
    onRegisterReload(reload);
    return () => onRegisterReload(async () => {});
  }, [embedded, onRegisterReload, reload]);

  useFocusEffect(
    useCallback(() => {
      if (shouldSkipPageFocusApiRefresh(apiKey)) {
        setLoading(false);
        return;
      }
      void reload();
    }, [apiKey, reload]),
  );

  useEffect(() => {
    if (embedded) return;
    return () => resetPageApiSession(apiKey);
  }, [apiKey, embedded]);

  const persistDraft = useCallback(async (): Promise<boolean> => {
    setSaving(true);
    try {
      await upsertWeeklyReviewJournal({
        week_start_ymd: periodStartYmd,
        fields: weeklyFields,
        execution_score: executionScore,
        adjust_tasks: adjustTasks,
        adjust_savings: adjustSavings,
        adjust_plans: adjustPlans,
      });
      setLastSavedAt(clockLabel(new Date()));
      return true;
    } catch (e) {
      console.warn('weekly review save', e);
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
      return false;
    } finally {
      setSaving(false);
    }
  }, [periodStartYmd, weeklyFields, executionScore, adjustTasks, adjustSavings, adjustPlans]);

  useEffect(() => {
    if (!hydratedRef.current || !canEdit || !periodStartYmd) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persistDraft();
    }, AUTO_SAVE_MS);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [canEdit, periodStartYmd, weeklyFields, executionScore, adjustTasks, adjustSavings, adjustPlans, persistDraft]);

  const onSaveDraft = useCallback(async () => {
    if (!canEdit || !periodStartYmd) {
      Alert.alert(
        '暂不可保存',
        '仅在已设定的「每周复盘日」当天可填写与保存；请先设置复盘日，并在对应日期打开本页。',
      );
      return;
    }
    const ok = await persistDraft();
    if (ok) toast.success('已保存');
  }, [canEdit, periodStartYmd, persistDraft]);

  const setWeeklyField = useCallback((columnId: string, value: string) => {
    setWeeklyFields(prev => ({ ...prev, [columnId]: value }));
  }, []);

  const visibleDailyEntries = useMemo(
    () =>
      dailyEntries.filter(
        e => !isDailyReviewSkippedOnWeeklyReviewDay(e.ymd, reviewCycleEndYmd, configuredDow),
      ),
    [dailyEntries, reviewCycleEndYmd, configuredDow],
  );

  const dailyFilledCount = useMemo(
    () => countFilledDailyEntries(dailyEntries, reviewCycleEndYmd, configuredDow),
    [dailyEntries, reviewCycleEndYmd, configuredDow],
  );

  const dailyEditableCount = useMemo(
    () =>
      countEditableDailyEntries(dailyEntries, reviewCycleEndYmd, configuredDow, todayYmd, {
        openClock,
      }),
    [dailyEntries, reviewCycleEndYmd, configuredDow, todayYmd, openClock, openTick],
  );

  const filledDailyEntries = useMemo(
    () => visibleDailyEntries.filter(e => dailyEntryHasContent(e.fields)),
    [visibleDailyEntries],
  );

  const dailyDigest = useMemo(
    () => buildDailyDigest(filledDailyEntries, dailyTemplate),
    [filledDailyEntries, dailyTemplate],
  );

  const onGenerateAi = useCallback(async () => {
    if (!canEdit || !periodStartYmd) {
      Alert.alert('暂不可用', '仅在复盘日当天可生成 AI 建议。');
      return;
    }
    if (executionScore < 1 || executionScore > 5) {
      Alert.alert('请先自评', '请为「本周期执行结果」选择 1～5 星后再生成建议。');
      return;
    }
    if (!weeklyReviewHasEnoughText(weeklyTemplate, weeklyFields)) {
      Alert.alert('多写一点', '每个板块哪怕几句话，也能让建议更贴近你；当前文字略少。');
      return;
    }
    setAiBusy(true);
    try {
      const saved = await persistDraft();
      if (!saved) return;
      const coaching = await generateWeeklyReviewCoaching({
        weekRangeLabel,
        template: weeklyTemplate,
        fields: weeklyFields,
        executionScore,
        metrics,
        dailyReviewsDigest: dailyDigest,
      });
      await setWeeklyReviewCoachingText(periodStartYmd, coaching);
      setAiCoaching(coaching);
    } catch (e) {
      console.warn('weekly review ai', e);
      toast.error(toUserMessage(e, '生成失败，请检查网络后重试'));
    } finally {
      setAiBusy(false);
    }
  }, [
    executionScore,
    weeklyFields,
    weeklyTemplate,
    weekRangeLabel,
    metrics,
    periodStartYmd,
    persistDraft,
    canEdit,
    dailyDigest,
  ]);

  const allDailyColumns = useMemo(
    () => dailyTemplate.flatMap(d => d.columns),
    [dailyTemplate],
  );

  const isDailySkipped = useCallback(
    (ymd: string) => isDailyReviewSkippedOnWeeklyReviewDay(ymd, reviewCycleEndYmd, configuredDow),
    [reviewCycleEndYmd, configuredDow],
  );

  const goDailyReview = useCallback(
    (ymd: string) => router.push({ pathname: '/daily-review/[ymd]', params: { ymd } }),
    [router],
  );

  const onCopyDailyDigest = useCallback(async () => {
    if (!dailyDigest.trim()) {
      Alert.alert('暂无内容', '本周期还没有已填写的日复盘。');
      return;
    }
    await Clipboard.setStringAsync(dailyDigest);
    Alert.alert('已复制', '本周期日复盘摘要已复制到剪贴板，可粘贴到周复盘任一栏目。');
  }, [dailyDigest]);

  const onInsertDailyDigest = useCallback(() => {
    if (!dailyDigest.trim()) {
      Alert.alert('暂无内容', '本周期还没有已填写的日复盘。');
      return;
    }
    const colIds = collectColumnIds(weeklyTemplate);
    const targetId = colIds.find(id => !(weeklyFields[id] ?? '').trim());
    if (!targetId) {
      Alert.alert(
        '栏目已满',
        '所有周复盘栏目都已有内容；你可以使用「复制摘要」后手动粘贴到需要的位置。',
      );
      return;
    }
    let colTitle = targetId;
    for (const dim of weeklyTemplate) {
      const col = dim.columns.find(c => c.id === targetId);
      if (col) {
        colTitle = col.title;
        break;
      }
    }
    const existing = (weeklyFields[targetId] ?? '').trim();
    const next = existing ? `${existing}\n\n---\n\n${dailyDigest}` : dailyDigest;
    setWeeklyFields(prev => ({ ...prev, [targetId]: next }));
    Alert.alert('已插入', `已将本周期日复盘摘要插入到「${colTitle}」。`);
  }, [dailyDigest, weeklyFields, weeklyTemplate]);

  const weeklyColumnIds = useMemo(() => collectColumnIds(weeklyTemplate), [weeklyTemplate]);

  const quoteColumnId = useMemo(() => {
    const columns = weeklyTemplate.flatMap(d => d.columns);
    if (columns.length === 0) return null;
    const reviewId = builtinReviewColumnId('weekly', 'my_review');
    return (
      columns.find(c => c.id === reviewId)?.id ??
      columns.find(c => /复盘|想法|一句话|收获/.test(c.title))?.id ??
      columns[columns.length - 1].id
    );
  }, [weeklyTemplate]);

  const detailDimensions = useMemo(() => {
    if (!quoteColumnId) return weeklyTemplate;
    return weeklyTemplate
      .map(dim => ({ ...dim, columns: dim.columns.filter(col => col.id !== quoteColumnId) }))
      .filter(dim => dim.columns.length > 0);
  }, [weeklyTemplate, quoteColumnId]);

  const filledFieldCount = useMemo(
    () => weeklyColumnIds.filter(id => (weeklyFields[id] ?? '').trim().length > 0).length,
    [weeklyColumnIds, weeklyFields],
  );

  const aiReady = useMemo(
    () => executionScore >= 1 && weeklyReviewHasEnoughText(weeklyTemplate, weeklyFields),
    [executionScore, weeklyTemplate, weeklyFields],
  );

  const weekSubtitle = useMemo(() => {
    const anchor = periodStartYmd || todayYmd;
    const weekNo = isoWeekNumber(anchor);
    const first = dailyEntries[0]?.ymd;
    const last = dailyEntries[dailyEntries.length - 1]?.ymd;
    const compact = first && last ? `${compactMonthDay(first)}–${compactMonthDay(last)}` : weekRangeLabel;
    return weekNo ? `第 ${weekNo} 周 · ${compact}` : compact;
  }, [periodStartYmd, todayYmd, dailyEntries, weekRangeLabel]);

  const scoreNote: ScoreNote = SCORE_NOTES[executionScore] ?? SCORE_NOTES[0];

  const dayDots = useMemo(
    () =>
      dailyEntries.map(entry => {
        const skipped = isDailySkipped(entry.ymd);
        const filled = !skipped && dailyEntryHasContent(entry.fields);
        const today = entry.ymd === todayYmd;
        const dow = weekdayOfYmd(entry.ymd);
        return {
          ymd: entry.ymd,
          label: WEEKLY_REVIEW_WEEKDAY_LABELS[dow].slice(-1),
          skipped,
          filled,
          today,
        };
      }),
    [dailyEntries, isDailySkipped, todayYmd],
  );

  const referenceEntries = useMemo(
    () => (dailyReviewsOpen ? filledDailyEntries : filledDailyEntries.slice(-3)),
    [dailyReviewsOpen, filledDailyEntries],
  );

  const editableDayTotal =
    dailyEditableCount > 0 ? dailyEditableCount : Math.max(visibleDailyEntries.length, 1);

  const quoteValue = quoteColumnId ? weeklyFields[quoteColumnId] ?? '' : '';

  const onToggleScore = useCallback((n: number) => {
    setExecutionScore(prev => (prev === n ? 0 : n));
  }, []);

  const onChangeAdjust = useCallback((key: 'tasks' | 'savings' | 'plans', value: boolean) => {
    if (key === 'tasks') setAdjustTasks(value);
    else if (key === 'savings') setAdjustSavings(value);
    else setAdjustPlans(value);
  }, []);

  return {
    embedded,
    insetsTop: insets.top,
    insetsBottom: insets.bottom,
    loading,
    saving,
    aiBusy,
    metricsOpen,
    dailyReviewsOpen,
    fieldsOpen,
    canEdit,
    configuredDow,
    weekRangeLabel,
    metrics,
    weeklyTemplate,
    weeklyFields,
    executionScore,
    aiCoaching,
    adjustTasks,
    adjustSavings,
    adjustPlans,
    lastSavedAt,
    refreshControl,
    scoreNote,
    dailyFilledCount,
    editableDayTotal,
    dayDots,
    filledDailyEntries,
    referenceEntries,
    allDailyColumns,
    quoteColumnId,
    quoteValue,
    filledFieldCount,
    weeklyColumnIds,
    detailDimensions,
    aiReady,
    weekSubtitle,
    toggleDailyRefs,
    toggleMetricsRefs,
    toggleFieldsOpen,
    setWeeklyField,
    onToggleScore,
    onChangeAdjust,
    goDailyReview,
    onOpenDailyList: () => router.push('/daily-review'),
    onOpenTemplateSettings: () => router.push('/review-template-settings?scope=weekly'),
    onOpenReviewSettings: () => router.push('/review-settings'),
    onCopyDailyDigest: () => void onCopyDailyDigest(),
    onInsertDailyDigest,
    onGenerateAi: () => void onGenerateAi(),
    onGoTasks: () => router.push('/(tabs)/tasks'),
    onGoFinanceCalendar: () => router.push('/finance-calendar'),
    onSaveDraft: () => void onSaveDraft(),
    onBack: () => router.back(),
  };
}
