/** 日复盘网格：装载 + 字段态（2.F.1）；共享装载/自动保存/AI 弹层见 review-grid-shared。 */
import {
  countDailyReviewStreak,
  countEditableDailyEntries,
  countFilledDailyEntries,
  dayOfYear,
  formatClockFromDatetime,
  formatReviewHeaderDate,
  isDailyReviewEditableYmd,
  isDailySkipped,
  isoWeekNumber,
  loadReviewPeriodSnapshot,
  shiftYmd,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import type { ReviewOutlineItem, ReviewOutlineResult } from '@/lib/ai-api-client';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  useReviewAiSheet,
  useReviewGridAutosave,
  useReviewGridLoadLifecycle,
  type ReviewGridReloadFn,
} from '@/hooks/review/review-grid-shared';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import {
  formatReviewFactsMetricsText,
  loadPreviousOpenDefectHint,
} from '@/lib/review/review-ai-context';
import {
  formatDailyReviewReminderClock,
  getDailyReviewReminderSettings,
} from '@/lib/review/daily-review-reminder-settings';
import {
  findNextDailyReviewReminderFireAt,
  syncDailyReviewReminderNotification,
} from '@/lib/review/daily-review-reminder-notifications';
import { outlineReview } from '@/lib/zhipu-image-parse';
import {
  builtinDailyReviewFieldPatch,
  formatReviewDayFactsInsertText,
  type ReviewDayFacts,
} from '@/lib/review/review-day-facts';
import { reviewCanRunAiAnalysis } from '@/lib/review/review-ai-analysis';
import {
  fetchReviewDaily,
  fetchReviewDayFacts,
  isYmdInReviewHomeDailyWindow,
  shouldFetchReviewFromApi,
} from '@/lib/review-page-api';
import {
  collectColumnIds,
  emptyFieldValues,
  parseDailyReviewBody,
  parseDailyReviewJournal,
  serializeReviewBody,
  type ReviewFieldValues,
  type ReviewJournalMeta,
} from '@/lib/repositories/insights/review-journal-body';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import {
  listDailyReviewsBetween,
  upsertDailyReviewJournal,
} from '@/lib/repositories/insights/daily-review-journal';
import { ensureBuiltinDailyReviewModules, listReviewTemplate } from '@/lib/repositories/insights/review-template';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import {
  areReflectionDimensionsFilled,
  clockNow,
  countDimensionsWithContent,
  findFirstEmptyReflectionDimensionId,
  formatNextReminderShort,
  parseYmdParts,
  WEEKDAY_LABELS,
} from '@/hooks/review/daily-review-grid-helpers';
import { useDailyReviewOpenClock } from '@/hooks/review/use-daily-review-open-clock';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type DailyReviewGridModel = {
  showSkeleton: boolean;
  invalidYmd: boolean;
  saving: boolean;
  savedAt: string | null;
  appbarSub: string;
  dateLabel: string;
  weekdayLabel: string;
  subLabel: string;
  fields: ReviewFieldValues;
  meta: ReviewJournalMeta;
  dailyTemplate: ReviewDimensionTemplate[];
  facts: ReviewDayFacts | null;
  dailyReminderEnabled: boolean;
  dailyReminderTimeLabel: string | null;
  highlightDimensionId: string | null;
  skipped: boolean;
  canEdit: boolean;
  /** 不可写原因：未来日 / 今日尚未到开放时刻 */
  lockedReason: 'future' | 'before_open' | null;
  openClockLabel: string;
  weekFilled: number;
  weekTotal: number;
  streak: number;
  filledDims: number;
  allDimsFilled: boolean;
  todayTaskDimensionId: string | null;
  weekNo: number;
  weekStartYmd: string;
  ymd: string;
  todayYmd: string;
  aiPeriodLabel: string;
  dailyEntries: DailyEntry[];
  goBack: () => void;
  aiOpen: boolean;
  outlineOpen: boolean;
  outlineBusy: boolean;
  outlineError: string | null;
  outlineData: ReviewOutlineResult | null;
  setMetaPatch: (patch: Partial<ReviewJournalMeta>) => void;
  navigateDay: (delta: number) => void;
  openDimension: (dimensionId: string) => void;
  openReminderSettings: () => void;
  insertFacts: () => void;
  persistAiText: (text: string) => Promise<void>;
  openAiAnalysis: () => void;
  openMore: () => void;
  goWeekly: () => void;
  openOutlineSheet: () => void;
  runOutlineGenerate: () => Promise<void>;
  fillOutlineIntoEmpty: (items: ReviewOutlineItem[]) => void;
  openOutlineDimension: (item: ReviewOutlineItem) => void;
  closeOutlineSheet: () => void;
  onCloseAi: () => void;
};

export function useDailyReviewGrid({
  ymd,
  onYmdChange,
  pageApiKey,
  onRegisterReload,
  onSwitchToWeekly,
  focusEmpty = false,
  embedded = false,
  skipMountReload = false,
  active = true,
}: {
  ymd: string;
  onYmdChange?: (ymd: string) => void;
  pageApiKey: string;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onSwitchToWeekly?: () => void;
  focusEmpty?: boolean;
  /** Hub 内嵌：聚焦静默 skipNetwork */
  embedded?: boolean;
  /** Hub 内嵌：跳过挂载自动 reload */
  skipMountReload?: boolean;
  /** Hub 常驻栏是否当前可见 */
  active?: boolean;
}): DailyReviewGridModel {
  const router = useRouter();
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const { openClock, openTick } = useDailyReviewOpenClock(ymd, todayYmd);
  const { wrapLoad } = usePageApiSync(pageApiKey);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [fields, setFields] = useState<ReviewFieldValues>({});
  const [meta, setMeta] = useState<ReviewJournalMeta>({});
  const [entryLabel, setEntryLabel] = useState('');
  const [dailyTemplate, setDailyTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [reviewCycleEndYmd, setReviewCycleEndYmd] = useState('');
  const [configuredDow, setConfiguredDow] = useState<number | null>(null);
  const [periodEntries, setPeriodEntries] = useState<DailyEntry[]>([]);
  const [streakEntries, setStreakEntries] = useState<DailyEntry[]>([]);
  const [facts, setFacts] = useState<ReviewDayFacts | null>(null);
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(false);
  const [dailyReminderTimeLabel, setDailyReminderTimeLabel] = useState<string | null>(null);
  const [highlightDimensionId, setHighlightDimensionId] = useState<string | null>(null);
  const { aiOpen, openAiAfterAlert, onCloseAi } = useReviewAiSheet();
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [outlineBusy, setOutlineBusy] = useState(false);
  const [outlineError, setOutlineError] = useState<string | null>(null);
  const [outlineData, setOutlineData] = useState<ReviewOutlineResult | null>(null);
  const outlineFromFocusRef = useRef(false);

  const hydratedRef = useRef(false);
  /** 首屏成功后永为 true；快切日期时不能用 hydratedRef 判断 silent（它会被置回 false） */
  const readyOnceRef = useRef(false);
  const loadGenRef = useRef(0);
  const dirtyRef = useRef(false);
  const focusEmptyDoneRef = useRef(false);

  const skipped = isDailySkipped(ymd, reviewCycleEndYmd, configuredDow);
  const canEdit = useMemo(
    () => !skipped && isDailyReviewEditableYmd(ymd, todayYmd, { openClock }),
    [skipped, ymd, todayYmd, openClock, openTick],
  );
  const lockedReason = useMemo((): 'future' | 'before_open' | null => {
    if (skipped || canEdit) return null;
    if (ymd > todayYmd) return 'future';
    if (ymd === todayYmd) return 'before_open';
    return null;
  }, [skipped, canEdit, ymd, todayYmd]);
  const openClockLabel = formatDailyReviewReminderClock(openClock.hour, openClock.minute);

  const weekFilled = useMemo(
    () => countFilledDailyEntries(periodEntries, reviewCycleEndYmd, configuredDow),
    [configuredDow, periodEntries, reviewCycleEndYmd],
  );
  const weekTotal = useMemo(
    () =>
      Math.max(
        weekFilled,
        countEditableDailyEntries(periodEntries, reviewCycleEndYmd, configuredDow, todayYmd, {
          openClock,
        }),
      ),
    [configuredDow, openClock, openTick, periodEntries, reviewCycleEndYmd, todayYmd, weekFilled],
  );

  const streak = useMemo(
    () => countDailyReviewStreak(streakEntries, reviewCycleEndYmd, configuredDow, todayYmd),
    [configuredDow, reviewCycleEndYmd, streakEntries, todayYmd],
  );

  const filledDims = useMemo(
    () => countDimensionsWithContent('daily', dailyTemplate, fields, facts),
    [dailyTemplate, fields, facts],
  );

  const reload = useCallback(
    async (opts?: { silent?: boolean; skipNetwork?: boolean }) => {
      if (!ymd) return;
      // 已首屏成功过则永远静默，避免快切时 hydratedRef 被置 false 又闪骨架
      const silent = opts?.silent === true || readyOnceRef.current;
      const skipNetwork = opts?.skipNetwork === true;
      const gen = ++loadGenRef.current;
      hydratedRef.current = false;
      if (!silent) setLoading(true);

      const runBody = async () => {
        await ensureBuiltinDailyReviewModules();
        // 网格禁止 fetchReviewHome；窗内只读本地，窗外仅扩窗 daily
        const inHomeWindow = isYmdInReviewHomeDailyWindow(ymd);
        if (!skipNetwork && !inHomeWindow && shouldFetchReviewFromApi()) {
          const expandStart = shiftYmd(ymd, -3);
          const expandEnd = shiftYmd(ymd, 3);
          await fetchReviewDaily({ start: expandStart, end: expandEnd });
        }
        const streakStart = shiftYmd(todayYmd, -45);
        // 刊文/模板先出屏；day-facts 不挡骨架
        const [snapshot, dailyRows, reminderSettings, streakRows, dailyTpl] = await Promise.all([
          loadReviewPeriodSnapshot(todayYmd, { network: 'none' }),
          listDailyReviewsBetween(ymd, ymd),
          getDailyReviewReminderSettings(),
          listDailyReviewsBetween(streakStart, todayYmd),
          listReviewTemplate('daily'),
        ]);
        if (gen !== loadGenRef.current) return;
        setDailyReminderEnabled(reminderSettings.enabled);
        // 时刻即开放开关：关通知时仍展示开放时间
        const clockLabel = formatDailyReviewReminderClock(
          reminderSettings.hour,
          reminderSettings.minute,
        );
        let nextLabel: string | null = clockLabel;
        if (reminderSettings.enabled) {
          const nextFire = await findNextDailyReviewReminderFireAt(
            reminderSettings.hour,
            reminderSettings.minute,
          ).catch(() => null);
          if (nextFire) nextLabel = formatNextReminderShort(nextFire);
        }
        setDailyReminderTimeLabel(nextLabel);
        setDailyTemplate(snapshot.dailyTemplate.length ? snapshot.dailyTemplate : dailyTpl);
        setReviewCycleEndYmd(snapshot.reviewCycleEndYmd);
        setConfiguredDow(snapshot.configuredDow);
        setPeriodEntries(snapshot.dailyEntries);

        const colIds = collectColumnIds(snapshot.dailyTemplate.length ? snapshot.dailyTemplate : dailyTpl);
        const byYmd = new Map(
          streakRows.map(r => [r.record_date_ymd, parseDailyReviewBody(r.body ?? '', colIds)]),
        );
        const streakList: DailyEntry[] = [];
        for (let i = 0; i <= 45; i++) {
          const d = shiftYmd(streakStart, i);
          streakList.push({ ymd: d, label: d, fields: byYmd.get(d) ?? emptyFieldValues(colIds) });
        }
        setStreakEntries(streakList);

        const entry = snapshot.dailyEntries.find(e => e.ymd === ymd);
        const journal = parseDailyReviewJournal(dailyRows[0]?.body ?? null, colIds);
        setFields(journal.fields);
        setMeta(journal.meta);
        setEntryLabel(entry?.label ?? formatReviewHeaderDate(ymd));
        setSavedAt(formatClockFromDatetime(dailyRows[0]?.updated_at ?? null));

        setLoading(false);
        hydratedRef.current = true;
        readyOnceRef.current = true;

        // facts 后台补，不挡住 Hub notifyAll / 骨架结束
        if (ymd <= todayYmd) {
          void fetchReviewDayFacts(ymd)
            .then(dayFacts => {
              if (gen !== loadGenRef.current) return;
              setFacts(dayFacts);
            })
            .catch(() => {
              if (gen !== loadGenRef.current) return;
              setFacts(null);
            });
        } else {
          setFacts(null);
        }
      };

      try {
        // skipNetwork：不再开会打 home 的 wrapLoad（Hub 已编排）
        if (skipNetwork) {
          await runBody();
        } else {
          await wrapLoad(runBody);
        }
      } catch {
        if (gen !== loadGenRef.current) return;
        setFields({});
        setMeta({});
        setFacts(null);
      } finally {
        if (gen !== loadGenRef.current) return;
        setLoading(false);
        hydratedRef.current = true;
        readyOnceRef.current = true;
      }
    },
    [todayYmd, wrapLoad, ymd],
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

  useEffect(() => {
    focusEmptyDoneRef.current = false;
    outlineFromFocusRef.current = false;
    setOutlineOpen(false);
    setOutlineData(null);
    setOutlineError(null);
  }, [ymd, focusEmpty]);

  const setMetaPatch = useCallback(
    (patch: Partial<ReviewJournalMeta>) => {
      if (!canEdit) return;
      dirtyRef.current = true;
      setMeta(prev => ({ ...prev, ...patch }));
    },
    [canEdit],
  );

  const persist = useCallback(async () => {
    if (!canEdit || !ymd) return;
    setSaving(true);
    try {
      await upsertDailyReviewJournal(ymd, serializeReviewBody(fields, meta));
      if (ymd === todayYmd) {
        void syncDailyReviewReminderNotification();
      }
      setSavedAt(clockNow());
    } catch (e) {
      console.warn('daily review save', e);
      toast.error(toUserMessage(e, '复盘保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [canEdit, fields, meta, todayYmd, ymd]);

  const { flushPendingSave } = useReviewGridAutosave({
    canEdit,
    persist,
    hydratedRef,
    dirtyRef,
    watch: { fields, meta },
  });

  const navigateDay = useCallback(
    (delta: number) => {
      const next = shiftYmd(ymd, delta);
      flushPendingSave(canEdit);
      if (onYmdChange) {
        onYmdChange(next);
        return;
      }
      // 无 onYmdChange 时用 setParams，避免 replace 的切屏动画
      router.setParams({ ymd: next });
    },
    [canEdit, flushPendingSave, onYmdChange, router, ymd],
  );

  const openDimension = useCallback(
    (dimensionId: string) => {
      router.push({ pathname: '/daily-review/[ymd]/[dimensionId]', params: { ymd, dimensionId } });
    },
    [router, ymd],
  );

  const openReminderSettings = useCallback(() => {
    router.push('/review-settings');
  }, [router]);

  useEffect(() => {
    if (!focusEmpty || focusEmptyDoneRef.current || loading || !hydratedRef.current) return;
    if (skipped || !canEdit) {
      focusEmptyDoneRef.current = true;
      return;
    }
    const emptyId = findFirstEmptyReflectionDimensionId('daily', dailyTemplate, fields);
    focusEmptyDoneRef.current = true;
    if (!emptyId) return;
    setHighlightDimensionId(emptyId);
    // 提醒落地：先出写前提纲，方便起笔；关掉后再进空维
    outlineFromFocusRef.current = true;
    const t = setTimeout(() => setOutlineOpen(true), 350);
    return () => clearTimeout(t);
  }, [canEdit, dailyTemplate, fields, focusEmpty, loading, skipped]);

  const templateColumnIds = useMemo(() => new Set(collectColumnIds(dailyTemplate)), [dailyTemplate]);

  const matchDimensionByTitle = useCallback(
    (title: string): ReviewDimensionTemplate | null => {
      const needle = title.trim();
      if (!needle) return null;
      const exact = dailyTemplate.find(d => d.title.trim() === needle);
      if (exact) return exact;
      return (
        dailyTemplate.find(
          d => d.title.includes(needle) || needle.includes(d.title.trim()),
        ) ?? null
      );
    },
    [dailyTemplate],
  );

  const runOutlineGenerate = useCallback(async () => {
    if (!ymd) return;
    setOutlineBusy(true);
    setOutlineError(null);
    try {
      const dayFacts = facts ?? (await fetchReviewDayFacts(ymd).catch(() => null));
      const factsText = dayFacts ? formatReviewDayFactsInsertText(dayFacts, 'daily') : '';
      const metricsText = dayFacts ? formatReviewFactsMetricsText(dayFacts, '当日系统事实') : '';
      const defectHint = await loadPreviousOpenDefectHint(ymd);
      const r = await outlineReview({
        scope: 'daily',
        periodLabel: formatReviewHeaderDate(ymd),
        factsText,
        metricsText,
        dimensionTitles: dailyTemplate.map(d => d.title),
        openDefectHint: defectHint || null,
      });
      if (!r.ok) {
        setOutlineError(r.error || '生成提纲失败');
        setOutlineData(null);
        return;
      }
      setOutlineData(r.data);
    } catch (e) {
      console.warn('review outline', e);
      setOutlineError(toUserMessage(e, '生成提纲失败，请稍后重试'));
      setOutlineData(null);
    } finally {
      setOutlineBusy(false);
    }
  }, [dailyTemplate, facts, ymd]);

  const openOutlineSheet = useCallback(() => {
    setOutlineOpen(true);
    setOutlineError(null);
    if (!outlineData) void runOutlineGenerate();
  }, [outlineData, runOutlineGenerate]);

  useEffect(() => {
    if (!outlineOpen || outlineBusy || outlineData || outlineError) return;
    void runOutlineGenerate();
  }, [outlineBusy, outlineData, outlineError, outlineOpen, runOutlineGenerate]);

  const fillOutlineIntoEmpty = useCallback(
    (items: ReviewOutlineItem[]) => {
      if (!canEdit) return;
      const patch: ReviewFieldValues = {};
      for (const item of items) {
        const dim = matchDimensionByTitle(item.dimension_title);
        if (!dim) continue;
        const promptText = item.prompts.map(p => `· ${p}`).join('\n').trim();
        if (!promptText) continue;
        const emptyCol = dim.columns.find(c => !((patch[c.id] ?? fields[c.id] ?? '').trim()));
        if (!emptyCol) continue;
        patch[emptyCol.id] = promptText;
      }
      const filled = Object.keys(patch).length;
      if (filled === 0) {
        toast.info('没有可写入的空栏（维度已写或标题未匹配）');
        return;
      }
      setFields(prev => ({ ...prev, ...patch }));
      dirtyRef.current = true;
      toast.success(`已写入 ${filled} 个空栏提纲，请确认后保存`);
      setOutlineOpen(false);
      outlineFromFocusRef.current = false;
    },
    [canEdit, fields, matchDimensionByTitle],
  );

  const openOutlineDimension = useCallback(
    (item: ReviewOutlineItem) => {
      const dim = matchDimensionByTitle(item.dimension_title);
      if (!dim) {
        toast.info(`未找到维度「${item.dimension_title}」`);
        return;
      }
      const promptText = item.prompts.map(p => `· ${p}`).join('\n').trim();
      const firstEmpty = dim.columns.find(c => !(fields[c.id] ?? '').trim());
      if (canEdit && firstEmpty && promptText) {
        setFields(prev => ({ ...prev, [firstEmpty.id]: promptText }));
        dirtyRef.current = true;
        toast.success('已填入提纲问句，进入编辑后可改写');
      }
      setOutlineOpen(false);
      outlineFromFocusRef.current = false;
      setHighlightDimensionId(dim.id);
      setTimeout(() => openDimension(dim.id), 220);
    },
    [canEdit, fields, matchDimensionByTitle, openDimension],
  );

  const closeOutlineSheet = useCallback(() => {
    setOutlineOpen(false);
    if (outlineFromFocusRef.current) {
      outlineFromFocusRef.current = false;
      const emptyId =
        highlightDimensionId || findFirstEmptyReflectionDimensionId('daily', dailyTemplate, fields);
      if (emptyId) setTimeout(() => openDimension(emptyId), 220);
    }
  }, [dailyTemplate, fields, highlightDimensionId, openDimension]);

  /** 一键写入：把当日健康 / 任务 / 财务汇总写进对应内置栏目（只写有数据的栏） */
  const insertFacts = useCallback(() => {
    if (!canEdit || !facts) return;
    const patch = builtinDailyReviewFieldPatch(facts);
    const entries = Object.entries(patch).filter(([columnId]) => templateColumnIds.has(columnId));
    if (entries.length === 0) {
      toast.info('今天还没有可写入的健康、任务或财务数据');
      return;
    }
    setFields(prev => {
      const next = { ...prev };
      for (const [columnId, value] of entries) next[columnId] = value;
      return next;
    });
    dirtyRef.current = true;
    toast.success(`已写入 ${entries.length} 栏今日数据`);
  }, [canEdit, facts, templateColumnIds]);

  const persistAiText = useCallback(
    async (text: string) => {
      if (!ymd) return;
      const nextMeta = { ...meta, ai_analysis: text };
      setMeta(nextMeta);
      await upsertDailyReviewJournal(ymd, serializeReviewBody(fields, nextMeta));
      if (ymd === todayYmd) {
        void syncDailyReviewReminderNotification();
      }
      setSavedAt(clockNow());
    },
    [fields, meta, todayYmd, ymd],
  );

  const parts = useMemo(() => parseYmdParts(ymd), [ymd]);
  const dateLabel = parts ? `${parts.month}月${parts.day}日` : entryLabel;
  const weekdayLabel = parts ? `周${WEEKDAY_LABELS[parts.dow]}` : '';
  const subLabel = parts
    ? `${parts.year} · 第 ${isoWeekNumber(ymd)} 周 · ${foldDayMottoLocal(ymd)}`
    : foldDayMottoLocal(ymd);

  const appbarSub = `DAY ${dayOfYear(ymd)} · ${
    saving ? '保存中…' : savedAt ? `已自动保存 ${savedAt}` : '自动保存开启'
  }`;

  const weekNo = useMemo(() => isoWeekNumber(ymd), [ymd]);
  const weekStartYmd = periodEntries[0]?.ymd || ymd;

  const todayTaskDimensionId = useMemo(() => {
    const hit = dailyTemplate.find(dim => dim.title.includes('任务'));
    return hit?.id ?? dailyTemplate[0]?.id ?? null;
  }, [dailyTemplate]);

  const allDimsFilled = useMemo(
    () => areReflectionDimensionsFilled('daily', dailyTemplate, fields),
    [dailyTemplate, fields],
  );

  /** Alert 关闭后再开 Modal，避免 Android 上 Alert+Modal 叠层卡住 */
  const openAiAnalysis = useCallback(() => {
    const hasExisting = (meta.ai_analysis ?? '').trim().length > 0;
    if (!hasExisting) {
      const gate = reviewCanRunAiAnalysis({ scope: 'daily', template: dailyTemplate, fields });
      if (!gate.ok) {
        toast.info(gate.reason);
        return;
      }
    }
    openAiAfterAlert();
  }, [dailyTemplate, fields, meta.ai_analysis, openAiAfterAlert]);

  const goBack = useCallback(() => {
    router.back();
  }, [router]);

  const goWeekly = useCallback(() => {
    if (onSwitchToWeekly) onSwitchToWeekly();
    else router.push('/weekly-review-form');
  }, [onSwitchToWeekly, router]);

  const openMore = useCallback(() => {
    Alert.alert('更多', undefined, [
      { text: '一键写入今日数据', onPress: insertFacts },
      ...(canEdit
        ? [{ text: '生成写前提纲', onPress: () => setTimeout(() => openOutlineSheet(), 280) }]
        : []),
      { text: '去填写每周复盘', onPress: () => (onSwitchToWeekly ? onSwitchToWeekly() : router.push('/weekly-review-form')) },
      {
        text: allDimsFilled ? 'AI 复盘分析' : 'AI 复盘分析（请先写完格子）',
        onPress: openAiAnalysis,
      },
      { text: '取消', style: 'cancel' },
    ]);
  }, [allDimsFilled, canEdit, insertFacts, onSwitchToWeekly, openAiAnalysis, openOutlineSheet, router]);

  return {
    showSkeleton: loading && !readyOnceRef.current,
    invalidYmd: !ymd,
    saving,
    savedAt,
    appbarSub,
    dateLabel,
    weekdayLabel,
    subLabel,
    fields,
    meta,
    dailyTemplate,
    facts,
    dailyReminderEnabled,
    dailyReminderTimeLabel,
    highlightDimensionId,
    skipped,
    canEdit,
    lockedReason,
    openClockLabel,
    weekFilled,
    weekTotal,
    streak,
    filledDims,
    allDimsFilled,
    todayTaskDimensionId,
    weekNo,
    weekStartYmd,
    ymd,
    todayYmd,
    aiPeriodLabel: formatReviewHeaderDate(ymd),
    dailyEntries: periodEntries,
    goBack,
    aiOpen,
    outlineOpen,
    outlineBusy,
    outlineError,
    outlineData,
    setMetaPatch,
    navigateDay,
    openDimension,
    openReminderSettings,
    insertFacts,
    persistAiText,
    openAiAnalysis,
    openMore,
    goWeekly,
    openOutlineSheet,
    runOutlineGenerate,
    fillOutlineIntoEmpty,
    openOutlineDimension,
    closeOutlineSheet,
    onCloseAi,
  };
}

/** 与 fold-daily-overview-parts.foldDayMotto 保持等价（业务层不反向依赖展示组件）。 */
const DAY_MOTTOS = [
  '宜慢慢收束',
  '宜留一点空白',
  '宜把难事放前面',
  '宜早些睡',
  '宜只做三件事',
  '宜出门走走',
  '宜把话说清楚',
];

function foldDayMottoLocal(ymd: string): string {
  const n = Number(ymd.slice(8, 10)) + Number(ymd.slice(5, 7)) * 31;
  return DAY_MOTTOS[Math.abs(n) % DAY_MOTTOS.length] ?? DAY_MOTTOS[0]!;
}
