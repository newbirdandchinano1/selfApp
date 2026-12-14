/**
 * habit-detail 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import {
  checkInsMapsEqual,
  formatRecentDayLabel,
  habitOverviewEqual,
  loadLinkedProjectForHabit,
  monthMatrix,
  normalizeCheckIns,
  parseExtra,
  pickParam,
  toYMD,
  type LinkedProjectInfo,
} from '@/hooks/tasks/habit-detail-helpers';
import { pad2 } from '@/hooks/tasks/add-habit-form';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { addDaysToYmd } from '@/lib/date';
import { playHabitCheckInDing } from '@/lib/tasks/play-habit-check-in-ding';
import {
  acknowledgeHabitInbox,
  applyBreakHabitReward,
  computeBuildExpectedGoalProgress,
  computeConsecutiveGoalMetDays,
  computeTaskPeriodGoalProgress,
  decrementCheckInForDay,
  formatBuildExpectedGoalProgressUnit,
  formatBuildExpectedGoalShort,
  formatHabitReminderClock,
  formatProjectProgressHabitsFullMessage,
  habitBoundToTask,
  habitKindLabel,
  habitSubItemsLabel,
  hasActiveSubHabits,
  hasCheckInRecordForDay,
  incrementCheckInForDay,
  isBreakHabitSucceeded,
  isBuildHabitSucceeded,
  isHabitDayGoalMet,
  isTaskHabitPeriodGoalMet,
  isTaskTerminalStatus,
  loadCheckInsMapByHabitId,
  loadHabitById,
  loadHabitCheckInMeta,
  loadProjectById,
  loadTasks,
  notifyProgressHabitsAfterCheckIn,
  parseBreakHabitCycle,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
  parseHabitIncrementCap,
  parseHabitKind,
  parseHabitReminder,
  parseHabitRewardPoints,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
  resolveBreakCycleStartYmd,
  resyncHabitReminder,
  syncBreakCompletions,
  syncBreakPenaltyPoints,
  syncBuildCompletions,
  syncBuildDayPoints,
  syncHabitDetailFromApi,
  syncTaskPeriodPoints,
  tryMarkBreakCompleted,
  tryMarkBuildCompleted,
  type HabitCheckInMetaRow,
  type HabitKind,
  type HabitRow,
} from '@/hooks/tasks/habit-detail-entity-writes';
import {
  logicalYmdToLocalDate,
  refreshYmdFocusAfterLogicalDayChange,
} from '@/lib/tasks/tasks-logical-day';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 设计稿 shot 24 月历热力色阶 */

const SCREEN_TITLE = '习惯详情';
const PAGE_API_KEY = 'habit-detail';
const HABIT_DETAIL_PRESS_DEBOUNCE_MS = 500;

export type HabitDetailScreenModel = Record<string, any>;

export function useHabitDetailScreen(): HabitDetailScreenModel {

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const { boundary, logicalTodayYmd, logicalTodayDate } = usePageDayBoundary('tasks');
  const params = useLocalSearchParams<{ habitId?: string }>();
  const habitId = pickParam(params.habitId);
  const cardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.9)';

  const [loading, setLoading] = React.useState(true);
  const [habit, setHabit] = React.useState<HabitRow | null>(null);
  const [checkIns, setCheckIns] = React.useState<Record<string, number>>({});

  const [focusDate, setFocusDate] = React.useState(() => logicalTodayDate);
  const [calendarMonth, setCalendarMonth] = React.useState(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const [checkInMeta, setCheckInMeta] = React.useState<HabitCheckInMetaRow[]>([]);
  const [linkedProject, setLinkedProject] = React.useState<LinkedProjectInfo | null>(null);
  const [recentExpanded, setRecentExpanded] = React.useState(false);

  const [datePickerOpen, setDatePickerOpen] = React.useState(false);
  const [makeUpSaving, setMakeUpSaving] = React.useState(false);
  const [cancelMakeUpSaving, setCancelMakeUpSaving] = React.useState(false);
  /** 补卡/撤销连点防抖（按习惯 ID） */
  const habitDetailPressAtByIdRef = React.useRef(new Map<string, number>());
  const habitLoadGenerationRef = React.useRef(0);
  const habitRef = React.useRef(habit);
  habitRef.current = habit;
  const boundaryRef = React.useRef(boundary);
  boundaryRef.current = boundary;
  const logicalTodayYmdRef = React.useRef(logicalTodayYmd);
  logicalTodayYmdRef.current = logicalTodayYmd;

  const consumeHabitDetailPressDebounce = React.useCallback((id: string) => {
    const now = Date.now();
    const last = habitDetailPressAtByIdRef.current.get(id) ?? 0;
    if (now - last < HABIT_DETAIL_PRESS_DEBOUNCE_MS) return false;
    habitDetailPressAtByIdRef.current.set(id, now);
    return true;
  }, []);

  const focusYmd = React.useMemo(() => toYMD(focusDate), [focusDate]);

  const applyHabitOverviewState = React.useCallback((row: HabitRow | null, nextCheckIns: Record<string, number>) => {
    setHabit((prev) => (habitOverviewEqual(prev, row) ? prev : row));
    setCheckIns((prev) => (checkInsMapsEqual(prev, nextCheckIns) ? prev : nextCheckIns));
  }, []);

  const refreshSidePanels = React.useCallback(async (id: string, generation: number) => {
    try {
      const [meta, linked] = await Promise.all([
        loadHabitCheckInMeta(id),
        loadLinkedProjectForHabit(id),
      ]);
      if (generation !== habitLoadGenerationRef.current) return;
      setCheckInMeta(meta);
      setLinkedProject(linked);
    } catch (e) {
      console.warn('习惯详情：侧栏数据加载失败', e);
      if (generation !== habitLoadGenerationRef.current) return;
      setCheckInMeta([]);
      setLinkedProject(null);
    }
  }, []);

  const loadHabitOverview = React.useCallback(async (opts?: { awaitRemote?: boolean }) => {
    const awaitRemote = opts?.awaitRemote === true;
    const generation = ++habitLoadGenerationRef.current;
    if (!habitId) {
      applyHabitOverviewState(null, {});
      setCheckInMeta([]);
      setLinkedProject(null);
      return;
    }
    // 先读本地，保证长按进详情立刻有内容；REST 软同步失败不挡页面
    let row = await loadHabitById(habitId);
    if (generation !== habitLoadGenerationRef.current) return;
    if (row) {
      const localMap = await loadCheckInsMapByHabitId(row.id);
      if (generation !== habitLoadGenerationRef.current) return;
      const mergedLocal = { ...localMap };
      const legacyLocal = normalizeCheckIns(parseExtra(row.extra_data).checkIns);
      for (const [k, v] of Object.entries(legacyLocal)) {
        if (mergedLocal[k] === undefined) mergedLocal[k] = v;
      }
      applyHabitOverviewState(row, mergedLocal);
      setLoading(false);
      void refreshSidePanels(row.id, generation);
    }

    const runRemoteSync = async () => {
      try {
        await syncBreakCompletions();
        await syncBuildCompletions();
      } catch (e) {
        console.warn('习惯详情：完成态同步失败', e);
      }

      try {
        row = (await syncHabitDetailFromApi(habitId, { boundary: boundaryRef.current })) ?? row;
      } catch (e) {
        console.warn('习惯详情：服务端同步失败，回退本地', e);
        row = row ?? (await loadHabitById(habitId));
      }
      if (generation !== habitLoadGenerationRef.current) return;
      if (!row) {
        applyHabitOverviewState(null, {});
        setCheckInMeta([]);
        setLinkedProject(null);
        return;
      }
      const fromDb = await loadCheckInsMapByHabitId(row.id);
      if (generation !== habitLoadGenerationRef.current) return;
      const merged = { ...fromDb };
      const legacy = normalizeCheckIns(parseExtra(row.extra_data).checkIns);
      for (const [k, v] of Object.entries(legacy)) {
        if (merged[k] === undefined) merged[k] = v;
      }
      applyHabitOverviewState(row, merged);
      void refreshSidePanels(row.id, generation);
    };

    // 本地已有数据：软同步放后台，避免二三级页干等 REST；下拉刷新仍可 await
    if (row && !awaitRemote) {
      void runRemoteSync();
      return;
    }
    await runRemoteSync();
  }, [applyHabitOverviewState, habitId, refreshSidePanels]);

  React.useEffect(() => {
    habitLoadGenerationRef.current += 1;
    setLoading(true);
    setHabit(null);
    setCheckIns({});
    setCheckInMeta([]);
    setLinkedProject(null);
    setRecentExpanded(false);
  }, [habitId]);

  const prevLogicalTodayYmdRef = React.useRef(logicalTodayYmd);
  React.useEffect(() => {
    const prev = prevLogicalTodayYmdRef.current;
    if (prev === logicalTodayYmd) return;
    prevLogicalTodayYmdRef.current = logicalTodayYmd;
    const todayDate = logicalYmdToLocalDate(logicalTodayYmd);
    setFocusDate((focusPrev) => {
      const nextYmd = refreshYmdFocusAfterLogicalDayChange(toYMD(focusPrev), logicalTodayYmd, prev);
      return nextYmd === toYMD(focusPrev) ? focusPrev : logicalYmdToLocalDate(nextYmd);
    });
    setCalendarMonth(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
    if (habitId) void loadHabitOverview();
  }, [habitId, logicalTodayYmd, loadHabitOverview]);

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        if (!habitId) {
          applyHabitOverviewState(null, {});
          setLoading(false);
          return;
        }
        // 仅无本地缓存时亮骨架；有数据则保持现有 UI，后台软同步
        if (forceRefresh || !habitRef.current) setLoading(true);
        try {
          await loadHabitOverview({ awaitRemote: forceRefresh });
        } catch (e) {
          console.warn('加载习惯详情失败', e);
          applyHabitOverviewState(null, {});
        } finally {
          setLoading(false);
        }
      }, forceRefresh);
    },
    [applyHabitOverviewState, habitId, loadHabitOverview, wrapLoad],
  );

  const reloadRef = React.useRef(reload);
  reloadRef.current = reload;

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  // 只用稳定回调：勿依赖 reload/habit，否则 setHabit 后会反复触发 focus 重载，概览数据乱跳
  useFocusEffect(
    React.useCallback(() => {
      if (habitId) {
        void acknowledgeHabitInbox({ entity: { kind: 'habit', id: habitId } });
      }
      void reloadRef.current();
      setFocusDate((prev) => {
        const ymd = toYMD(prev);
        const today = logicalTodayYmdRef.current;
        if (ymd >= today) {
          return logicalYmdToLocalDate(today);
        }
        return prev;
      });
    }, [habitId])
  );

  const extraParsed = habit ? parseExtra(habit.extra_data) : {};
  const habitReminder = React.useMemo(
    () => (habit ? parseHabitReminder(habit.extra_data) : { enabled: false as const }),
    [habit]
  );
  const habitReminderClock = formatHabitReminderClock(habitReminder);
  const quantify = extraParsed.quantify as { unit?: string; dailyGoal?: number | null } | undefined;

  const habitKind = habit ? parseHabitKind(habit.extra_data) : 'build';
  const dailyGoal = habit ? parseHabitDailyGoal(habit.extra_data, habitKind) : null;
  const consecutiveTargetDays = habit ? parseHabitConsecutiveTargetDays(habit.extra_data) : null;
  const incrementCap = habit ? parseHabitIncrementCap(habit.extra_data, habitKind) : null;
  const focusHasRecord =
    habitKind === 'break' ? Object.prototype.hasOwnProperty.call(checkIns, focusYmd) : (checkIns[focusYmd] ?? 0) > 0;

  const { leadingBlank, daysInMonth } = monthMatrix(calendarMonth.getFullYear(), calendarMonth.getMonth());

  const breakCycle = habit ? parseBreakHabitCycle(habit.extra_data) : null;
  const breakSucceeded = habit ? isBreakHabitSucceeded(habit.extra_data) : false;
  const buildSucceeded = habit ? isBuildHabitSucceeded(habit.extra_data) : false;
  const buildExpectedGoal = habit ? parseBuildHabitExpectedGoal(habit.extra_data) : null;
  const buildExpectedProgress =
    buildExpectedGoal != null
      ? computeBuildExpectedGoalProgress({
          expectedGoal: buildExpectedGoal,
          checkIns,
          dailyGoal,
          endYmd: focusYmd,
          kind: 'build',
        })
      : 0;
  const taskExpectedGoal = habit ? parseTaskHabitExpectedGoal(habit.extra_data) : null;
  const taskRepeatPeriod = habit ? parseTaskRepeatPeriod(habit.extra_data) : '每月';
  const taskPeriodProgress =
    taskExpectedGoal != null
      ? computeTaskPeriodGoalProgress({
          expectedGoal: taskExpectedGoal,
          checkIns,
          dailyGoal,
          logicalYmd: focusYmd,
          period: taskRepeatPeriod,
        })
      : 0;
  const taskPeriodMet =
    habit != null &&
    isTaskHabitPeriodGoalMet({
      extraData: habit.extra_data,
      checkIns,
      logicalYmd: focusYmd,
    });

  const consecutiveStreak = React.useMemo(
    () =>
      computeConsecutiveGoalMetDays({
        checkIns,
        endYmd: focusYmd,
        kind: habitKind,
        dailyGoal,
        minYmd: habit ? resolveBreakCycleStartYmd(breakCycle ?? parseBreakHabitCycle(null), habit.created_at) : null,
        logicalTodayYmd,
      }),
    [breakCycle, checkIns, focusYmd, habit, habitKind, dailyGoal, logicalTodayYmd]
  );

  const monthStats = React.useMemo(() => {
    const y = calendarMonth.getFullYear();
    const m = calendarMonth.getMonth();
    const monthPrefix = `${y}-${pad2(m + 1)}-`;
    let hit = 0;
    let miss = 0;
    const makeupSet = new Set(
      checkInMeta.filter((r) => r.isMakeup && r.record_date.startsWith(monthPrefix)).map((r) => r.record_date),
    );
    for (let day = 1; day <= daysInMonth; day++) {
      const k = `${monthPrefix}${pad2(day)}`;
      if (k > logicalTodayYmd) continue;
      const hasDayRecord =
        habitKind === 'break' ? Object.prototype.hasOwnProperty.call(checkIns, k) : undefined;
      const met = isHabitDayGoalMet({
        kind: habitKind,
        todayCount: checkIns[k] ?? 0,
        dailyGoal,
        hasDayRecord,
        ymd: k,
        logicalTodayYmd,
      });
      if (met) hit += 1;
      else miss += 1;
    }
    const elapsed = hit + miss;
    const pct = elapsed > 0 ? Math.round((hit / elapsed) * 100) : 0;
    return { hit, miss, makeup: makeupSet.size, pct, elapsed };
  }, [calendarMonth, checkInMeta, checkIns, dailyGoal, daysInMonth, habitKind, logicalTodayYmd]);

  const spark14 = React.useMemo(() => {
    const arr: number[] = [];
    for (let i = 13; i >= 0; i -= 1) {
      arr.push(checkIns[addDaysToYmd(logicalTodayYmd, -i)] ?? 0);
    }
    return arr;
  }, [checkIns, logicalTodayYmd]);
  const sparkMax = Math.max(1, ...spark14, dailyGoal ?? 1);

  const rate30 = React.useMemo(() => {
    let hit = 0;
    for (let i = 0; i < 30; i += 1) {
      const ymd = addDaysToYmd(logicalTodayYmd, -i);
      const hasDayRecord = Object.prototype.hasOwnProperty.call(checkIns, ymd);
      if (
        isHabitDayGoalMet({
          kind: habitKind,
          todayCount: checkIns[ymd] ?? 0,
          dailyGoal,
          hasDayRecord: habitKind === 'break' ? hasDayRecord : undefined,
          ymd: habitKind === 'break' ? ymd : undefined,
          logicalTodayYmd,
        })
      ) {
        hit += 1;
      }
    }
    return Math.round((hit / 30) * 100);
  }, [checkIns, dailyGoal, habitKind, logicalTodayYmd]);

  const rewardPts = habit ? parseHabitRewardPoints(habit.extra_data) : 0;
  const todayDone = isHabitDayGoalMet({
    kind: habitKind,
    todayCount: checkIns[logicalTodayYmd] ?? 0,
    dailyGoal,
    hasDayRecord:
      habitKind === 'break' ? Object.prototype.hasOwnProperty.call(checkIns, logicalTodayYmd) : undefined,
    ymd: logicalTodayYmd,
    logicalTodayYmd,
  });

  /** 总完成天数：历史达标日合计（含今天，不含未来） */
  const totalCompletedDays = React.useMemo(() => {
    let metDays = 0;
    for (const [ymd, count] of Object.entries(checkIns)) {
      if (ymd > logicalTodayYmd) continue;
      const hasDayRecord =
        habitKind === 'break' ? Object.prototype.hasOwnProperty.call(checkIns, ymd) : undefined;
      if (
        isHabitDayGoalMet({
          kind: habitKind,
          todayCount: count,
          dailyGoal,
          hasDayRecord,
          ymd: habitKind === 'break' ? ymd : undefined,
          logicalTodayYmd,
        })
      ) {
        metDays += 1;
      }
    }
    return metDays;
  }, [checkIns, dailyGoal, habitKind, logicalTodayYmd]);

  const recentRows = React.useMemo(() => {
    const limit = recentExpanded ? 12 : 3;
    return checkInMeta
      .filter((r) => habitKind === 'break' || r.count > 0)
      .slice(0, limit)
      .map((r) => {
        const met = isHabitDayGoalMet({
          kind: habitKind,
          todayCount: r.count,
          dailyGoal,
          hasDayRecord: true,
          ymd: r.record_date,
          logicalTodayYmd,
        });
        const dayLabel = formatRecentDayLabel(r.record_date, logicalTodayYmd);
        let status = met ? '目标达成' : '未达标';
        if (r.isMakeup) status = met ? `补卡 · 目标达成` : `补卡 · 未达标`;
        const unit =
          typeof quantify?.unit === 'string' && quantify.unit.trim() ? quantify.unit.trim() : '次';
        const title =
          habitKind === 'break'
            ? r.count <= 0
              ? habit?.name ?? '保持戒除'
              : `${habit?.name ?? '习惯'} · 破戒 ${r.count}`
            : dailyGoal != null && r.count !== dailyGoal
              ? `${habit?.name ?? '习惯'} ${r.count} ${unit}`
              : habit?.name ?? '习惯';
        const pts = met ? rewardPts : r.isMakeup && rewardPts > 0 ? Math.max(1, Math.min(2, Math.round(rewardPts * 0.4))) : 0;
        return {
          key: r.record_date,
          title,
          meta: `${dayLabel} · ${status}`,
          pts,
          icon: habit?.icon || '📖',
        };
      });
  }, [
    checkInMeta,
    dailyGoal,
    habit?.icon,
    habit?.name,
    habitKind,
    logicalTodayYmd,
    quantify?.unit,
    recentExpanded,
    rewardPts,
  ]);

  const goalBarLabel = React.useMemo(() => {
    const monthLabel = `${calendarMonth.getMonth() + 1}月目标`;
    if (habitKind === 'task' && taskExpectedGoal != null) {
      return {
        title: monthLabel,
        sub: `本${taskRepeatPeriod.replace('每', '')} ${taskPeriodProgress} / ${taskExpectedGoal.value} ${formatBuildExpectedGoalProgressUnit(taskExpectedGoal.type)}`,
        pct: taskExpectedGoal.value > 0 ? Math.min(100, Math.round((taskPeriodProgress / taskExpectedGoal.value) * 100)) : 0,
      };
    }
    if (habitKind === 'build' && buildExpectedGoal != null) {
      return {
        title: monthLabel,
        sub: `${formatBuildExpectedGoalShort(buildExpectedGoal)} · 进度 ${buildExpectedProgress}`,
        pct: buildExpectedGoal.value > 0 ? Math.min(100, Math.round((buildExpectedProgress / buildExpectedGoal.value) * 100)) : 0,
      };
    }
    const unit =
      typeof quantify?.unit === 'string' && quantify.unit.trim() ? quantify.unit.trim() : '次';
    return {
      title: monthLabel,
      sub: dailyGoal != null ? `${dailyGoal} ${unit} / 天 · ${monthStats.elapsed} 天` : `本月已过 ${monthStats.elapsed} 天`,
      pct: monthStats.pct,
    };
  }, [
    buildExpectedGoal,
    buildExpectedProgress,
    calendarMonth,
    dailyGoal,
    habitKind,
    monthStats.elapsed,
    monthStats.pct,
    quantify?.unit,
    taskExpectedGoal,
    taskPeriodProgress,
    taskRepeatPeriod,
  ]);

  const subtitleParts = [
    habitKindLabel(habitKind),
    habit?.context,
    dailyGoal != null ? `每天 ${dailyGoal} 次` : habit?.tag,
  ].filter(Boolean);

  const goEdit = () => {
    if (!habit) return;
    router.push({
      pathname: '/add-habit',
      params: {
        mode: 'edit',
        name: habit.name,
        icon: habit.icon,
        context: habit.context,
        habitId: habit.id,
        from: 'detail',
      },
    });
  };

  /** 月视图：仅选中日期（概览等），不写打卡、不改变「目标趋势」所在周 */
  const selectCalendarDay = React.useCallback((year: number, month0: number, day: number) => {
    const d = new Date(year, month0, day);
    d.setHours(0, 0, 0, 0);
    setFocusDate(d);
  }, []);

  const handleMakeUpCheckIn = React.useCallback(async () => {
    if (!habit || makeUpSaving || cancelMakeUpSaving) return;
    if (!consumeHabitDetailPressDebounce(habit.id)) return;
    if (hasActiveSubHabits(habit.extra_data)) {
      const kind = parseHabitKind(habit.extra_data);
      const label = habitSubItemsLabel(kind).singular;
      Alert.alert('提示', `该习惯已启用${label}，请在任务页点击习惯后，在清单中完成打卡。`);
      return;
    }
    const ymd = focusYmd;
    if (ymd >= logicalTodayYmd) {
      Alert.alert('提示', '补卡仅适用于已过去的日期；今天请在任务页打卡，或先选择更早的日期。');
      return;
    }
    setMakeUpSaving(true);
    try {
      const kind = parseHabitKind(habit.extra_data);
      const prevCount = checkIns[ymd] ?? 0;
      const wasTaskPeriodMet =
        kind === 'task'
          ? isTaskHabitPeriodGoalMet({
              extraData: habit.extra_data,
              checkIns,
              logicalYmd: logicalTodayYmd,
            })
          : false;
      const { increased, nextCount } = await incrementCheckInForDay(habit.id, ymd, incrementCap);
      if (!increased) {
        Alert.alert(
          '已达上限',
          incrementCap != null
            ? `该习惯每日最多 ${incrementCap} 次，${ymd} 当日已记满。`
            : '当日次数未增加（可能已达上限）。'
        );
        return;
      }
      setCheckIns((prev) => ({ ...prev, [ymd]: nextCount }));
      void playHabitCheckInDing();
      if (kind === 'build') {
        await tryMarkBuildCompleted(habit, logicalTodayYmd);
      } else if (kind === 'break') {
        await tryMarkBreakCompleted(habit, logicalTodayYmd);
        try {
          await syncBreakPenaltyPoints({
            habitId: habit.id,
            prevCount,
            nextCount,
            dailyGoal,
            extraData: habit.extra_data,
          });
        } catch (ptsErr) {
          if (__DEV__) console.warn('[habit-detail] 补卡破戒扣分失败', ptsErr);
        }
      } else if (kind === 'task') {
        try {
          await syncTaskPeriodPoints({
            habitId: habit.id,
            extraData: habit.extra_data,
            logicalYmd: logicalTodayYmd,
            wasPeriodMet: wasTaskPeriodMet,
          });
        } catch (ptsErr) {
          if (__DEV__) console.warn('[habit-detail] 补卡任务周期积分失败', ptsErr);
        }
      }
      await reload(true);
      try {
        const progressResult = await notifyProgressHabitsAfterCheckIn(habit.id);
        const progressMsg = formatProjectProgressHabitsFullMessage(progressResult.updates);
        if (progressMsg) toast.info(progressMsg);
        else toast.success('已补卡');
      } catch (progressErr) {
        console.warn('补卡后同步项目习惯进度失败', progressErr);
        toast.success('已补卡');
      }
    } catch (e) {
      console.warn('习惯补卡失败', e);
      toast.error(toUserMessage(e, '补卡未保存，请稍后重试。'));
    } finally {
      setMakeUpSaving(false);
    }
  }, [
    cancelMakeUpSaving,
    checkIns,
    consumeHabitDetailPressDebounce,
    dailyGoal,
    focusYmd,
    habit,
    incrementCap,
    logicalTodayYmd,
    makeUpSaving,
    reload,
  ]);

  const handleDecrementFocusDayCheckIn = React.useCallback(async () => {
    if (!habit || makeUpSaving || cancelMakeUpSaving) return;
    if (!consumeHabitDetailPressDebounce(habit.id)) return;
    const ymd = focusYmd;
    if (ymd > logicalTodayYmd) {
      Alert.alert('提示', '不能撤销未来日期的记录。');
      return;
    }
    const hasRecord = await hasCheckInRecordForDay(habit.id, ymd);
    if (!hasRecord) {
      const displayCnt = checkIns[ymd] ?? 0;
      if (displayCnt > 0) {
        Alert.alert(
          '无法撤销',
          '该日次数来自旧版本地数据，未写入打卡表。如需调整请编辑习惯或清除备注中的历史打卡字段。'
        );
      } else {
        Alert.alert(
          '提示',
          ymd === logicalTodayYmd ? '今日暂无打卡记录可撤销。' : '该日暂无打卡记录可撤销。',
        );
      }
      return;
    }
    setCancelMakeUpSaving(true);
    try {
      const prevCount = checkIns[ymd] ?? 0;
      const kind = parseHabitKind(habit.extra_data);
      const isBreak = kind === 'break';
      const wasTaskPeriodMet =
        kind === 'task'
          ? isTaskHabitPeriodGoalMet({
              extraData: habit.extra_data,
              checkIns,
              logicalYmd: logicalTodayYmd,
            })
          : false;
      const wasCleanConfirm = isBreak && prevCount <= 0;
      const nextCount = await decrementCheckInForDay(habit.id, ymd, {
        breakHabit: isBreak,
      });
      setCheckIns((prev) => {
        const next = { ...prev };
        if (nextCount <= 0) delete next[ymd];
        else next[ymd] = nextCount;
        return next;
      });
      // 养成：当日目标刚回退才扣回；任务：周期目标回退时扣回；戒除：撤销超限破戒返还扣分 / 撤销保持戒除扣回加分
      if (kind === 'build' && ymd === logicalTodayYmd && nextCount < prevCount) {
        try {
          await syncBuildDayPoints({
            habitId: habit.id,
            prevCount,
            nextCount,
            dailyGoal,
            extraData: habit.extra_data,
          });
        } catch (ptsErr) {
          if (__DEV__) console.warn('[habit-detail] 撤销打卡扣回积分失败', ptsErr);
        }
      } else if (kind === 'task') {
        try {
          await syncTaskPeriodPoints({
            habitId: habit.id,
            extraData: habit.extra_data,
            logicalYmd: logicalTodayYmd,
            wasPeriodMet: wasTaskPeriodMet,
          });
        } catch (ptsErr) {
          if (__DEV__) console.warn('[habit-detail] 撤销任务周期积分失败', ptsErr);
        }
      } else if (isBreak) {
        try {
          if (nextCount < prevCount) {
            await syncBreakPenaltyPoints({
              habitId: habit.id,
              prevCount,
              nextCount,
              dailyGoal,
              extraData: habit.extra_data,
            });
          } else if (wasCleanConfirm) {
            await applyBreakHabitReward(habit.id, 'clean', 'undo', {
              forceUndo: true,
              extraData: habit.extra_data,
            });
          }
        } catch (ptsErr) {
          if (__DEV__) console.warn('[habit-detail] 撤销破戒/保持戒除积分失败', ptsErr);
        }
      }
      if (kind === 'build') {
        await tryMarkBuildCompleted(habit, logicalTodayYmd);
      }
      if (ymd === logicalTodayYmd) {
        void resyncHabitReminder(habit.id);
      }
      try {
        await notifyProgressHabitsAfterCheckIn(habit.id, { silent: true });
      } catch (progressErr) {
        console.warn('撤销后同步项目习惯进度失败', progressErr);
      }
      await reload(true);
      toast.success('已撤销');
    } catch (e) {
      console.warn('撤销打卡失败', e);
      toast.error(toUserMessage(e, '未能撤销，请稍后重试。'));
    } finally {
      setCancelMakeUpSaving(false);
    }
  }, [
    cancelMakeUpSaving,
    checkIns,
    consumeHabitDetailPressDebounce,
    dailyGoal,
    focusYmd,
    habit,
    logicalTodayYmd,
    makeUpSaving,
    reload,
  ]);


  return {
    applyHabitOverviewState,
    boundary,
    boundaryRef,
    breakCycle,
    breakSucceeded,
    buildExpectedGoal,
    buildExpectedProgress,
    buildSucceeded,
    calendarMonth,
    cancelMakeUpSaving,
    cardBg,
    checkInMeta,
    checkIns,
    consecutiveStreak,
    consecutiveTargetDays,
    consumeHabitDetailPressDebounce,
    dailyGoal,
    datePickerOpen,
    daysInMonth,
    extraParsed,
    focusDate,
    focusHasRecord,
    focusYmd,
    foldAnimate,
    fonts,
    goEdit,
    goalBarLabel,
    habit,
    habitDetailPressAtByIdRef,
    habitId,
    habitKind,
    habitLoadGenerationRef,
    habitRef,
    habitReminder,
    habitReminderClock,
    handleDecrementFocusDayCheckIn,
    handleMakeUpCheckIn,
    incrementCap,
    insets,
    isDark,
    leadingBlank,
    linkedProject,
    loadHabitOverview,
    loading,
    logicalTodayDate,
    logicalTodayYmd,
    logicalTodayYmdRef,
    makeUpSaving,
    monthStats,
    params,
    prevLogicalTodayYmdRef,
    quantify,
    rate30,
    recentExpanded,
    recentRows,
    refreshControl,
    refreshSidePanels,
    reload,
    reloadRef,
    rewardPts,
    router,
    selectCalendarDay,
    setCalendarMonth,
    setCancelMakeUpSaving,
    setCheckInMeta,
    setCheckIns,
    setDatePickerOpen,
    setFocusDate,
    setHabit,
    setLinkedProject,
    setLoading,
    setMakeUpSaving,
    setRecentExpanded,
    spark14,
    sparkMax,
    subtitleParts,
    taskExpectedGoal,
    taskPeriodMet,
    taskPeriodProgress,
    taskRepeatPeriod,
    tf,
    todayDone,
    totalCompletedDays,
    wrapLoad,
  };
}
