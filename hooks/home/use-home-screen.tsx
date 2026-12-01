/**
 * 首页 Tab 页级组装 Hook（2.C.5）：只拼子 Hook + 导出 HomeScreenModel。
 */
import { buildHomeWeekDaysPages } from '@/hooks/home/home-screen-derived';
import { syncHomeHealthMetricPointsForDay } from '@/hooks/home/home-entity-writes';
import { formatLocalYmd } from '@/hooks/home/home-health-aggregation';
import { useHomeHealthReload } from '@/hooks/home/use-home-health-reload';
import { useHomeIntakeActions } from '@/hooks/home/use-home-intake-actions';
import { useHomeQuickAdd } from '@/hooks/home/use-home-quick-add';
import { useHomeScreenChrome } from '@/hooks/home/use-home-screen-chrome';
import { useHomeScreenLists } from '@/hooks/home/use-home-screen-lists';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { addDays } from '@/lib/date';
import {
  getResolvedGlobalIntakeTargets,
  loadPersistedIntakeTargets,
} from '@/lib/home/global-intake-targets';
import {
  DEFAULT_HEALTH_METRIC_POINTS_SETTINGS,
  loadHealthMetricPointsSettings,
  type HealthMetricPointsSettings,
} from '@/lib/home/health-metric-points-settings';
import { type DailyAiIntakeTargetsRow } from '@/lib/home/daily-intake-ai-targets';
import { type FoodTextIntakeJson } from '@/lib/zhipu-image-parse';
import { type QuickAddCardItem } from '@/lib/home/quick-add-cards';
import { acknowledgeInboxSources } from '@/lib/repositories/notifications/notification-inbox';
import { refreshAnchorAfterLogicalDayChange } from '@/lib/tasks/tasks-logical-day';
import { isFutureDate, normalizeDate } from '@/hooks/home/home-screen-helpers';
import { useFocusEffect } from 'expo-router';
import React from 'react';
import {
  Animated,
  Easing,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
} from 'react-native';

export function useHomeScreen() {
  const {
    logicalTodayYmd: calendarTodayYmd,
    logicalTodayDate: calendarTodayDate,
    boundary: healthDayBoundary,
  } = usePageDayBoundary('health');

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [seedAiDraft, setSeedAiDraft] = React.useState<FoodTextIntakeJson | null>(null);
  const [suggestMealOpen, setSuggestMealOpen] = React.useState(false);
  const [dailyWrapupOpen, setDailyWrapupOpen] = React.useState(false);
  const [pointsSettingsOpen, setPointsSettingsOpen] = React.useState(false);
  const [metricPointsSettings, setMetricPointsSettings] = React.useState<HealthMetricPointsSettings>(
    DEFAULT_HEALTH_METRIC_POINTS_SETTINGS,
  );
  const [intakeTargetTick, setIntakeTargetTick] = React.useState(0);
  const intakeTargetsSnapshot = React.useMemo(
    () => ({
      ...getResolvedGlobalIntakeTargets(),
      tick: intakeTargetTick,
    }),
    [intakeTargetTick],
  );
  /** 每日至多一次 AI 估算的四项目标（本地缓存），用于「今日最佳」行 */
  const [dailyAiTargets, setDailyAiTargets] = React.useState<DailyAiIntakeTargetsRow | null>(null);
  const [dailyAiLoading, setDailyAiLoading] = React.useState(false);
  const today = React.useMemo(() => normalizeDate(calendarTodayDate), [calendarTodayDate]);
  const [selectedDate, setSelectedDate] = React.useState(() => normalizeDate(calendarTodayDate));
  const [weekAnchorDate, setWeekAnchorDate] = React.useState(() => normalizeDate(calendarTodayDate));

  const weekPagerRef = React.useRef<React.ElementRef<typeof ScrollView>>(null);

  const { weekDaysPrev, weekDaysCurrent, weekDaysNext } = React.useMemo(
    () => buildHomeWeekDaysPages(weekAnchorDate),
    [weekAnchorDate],
  );

  const quickAddListSettersRef = React.useRef<{
    setItems: (items: QuickAddCardItem[]) => void;
    setCatalog: (items: QuickAddCardItem[]) => void;
  }>({
    setItems: () => {},
    setCatalog: () => {},
  });
  const bridgeSetQuickAddItems = React.useCallback((items: QuickAddCardItem[]) => {
    quickAddListSettersRef.current.setItems(items);
  }, []);
  const bridgeSetQuickAddCatalog = React.useCallback((items: QuickAddCardItem[]) => {
    quickAddListSettersRef.current.setCatalog(items);
  }, []);

  const {
    user,
    setUser,
    loadUser,
    healthRecords,
    prevWeekHealthRecords,
    selectedDayIntakeTotals,
    selectedDayRecords,
    healthReminderLine,
    setHealthReminderLine,
    refreshHealthReminderLine,
    pageLoadError,
    pageLoadRetrying,
    lastSyncedAt,
    initialHealthLoadPending,
    forceFailureSkeleton,
    markPageDirty,
    reloadPage,
    reloadPageRef,
    refreshControl,
    refreshHealthSlice,
    forceSyncThenReload,
    shouldSkipFocusUserRefresh,
  } = useHomeHealthReload({
    weekAnchorDate,
    selectedDate,
    calendarTodayYmd,
    intakeTargetTick,
    setQuickAddItems: bridgeSetQuickAddItems,
    setQuickAddCatalog: bridgeSetQuickAddCatalog,
    setDailyAiTargets,
    setDailyAiLoading,
  });

  const skeletonPending = initialHealthLoadPending || forceFailureSkeleton;

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      void loadPersistedIntakeTargets().then(() => {
        if (!cancelled) setIntakeTargetTick((t) => t + 1);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const intakeParseLockedRef = React.useRef(false);
  /**
   * chrome 入场动效需读快捷卡 anim；quick-add 持有真实 ref。
   * 用 bridge 先挂 chrome，quick-add 就绪后每轮把 .current 指到同一数组。
   */
  const quickAddCardAnimsBridgeRef = React.useRef<Animated.Value[]>([]);

  const chrome = useHomeScreenChrome({
    skeletonPending,
    selectedDate,
    weekAnchorDate,
    quickAddCardAnimsRef: quickAddCardAnimsBridgeRef,
  });
  const {
    atmosphereActive,
    cardWidth,
    chartTipText,
    chartTipTimerRef,
    colors,
    ctaCombinedScale,
    ctaPressAnim,
    ctaScaleAnim,
    hh,
    hhFonts,
    homeEnterPlayedRef,
    insets,
    isDark,
    metricCardWidth,
    metricEnterAnims,
    metricImpactAnims,
    motionReady,
    motionReduced,
    pageBackground,
    pageInset,
    playHomeSectionEnterAnimation,
    playIntakeFeedbackAnimation,
    playTrendBarGrow,
    playTrendBarPulse,
    prevSelectedDayYmdRef,
    prevWeekAnchorYmdForTrendRef,
    reduceMotion,
    router,
    screenRootRef,
    sectionPanelBorder,
    sectionPanelPad,
    sectionPanelStyle,
    setChartTipText,
    setTrendDeltaOverride,
    setTrendPulseIndex,
    showSkeleton,
    skeletonMounted,
    skeletonOpacity,
    sourceBadges,
    timelineEnterAnimsRef,
    trendBarAnimsRef,
    trendDeltaOverride,
    trendPulseAnim,
    trendPulseIndex,
    wheelImpactAnim,
    weekPagerWidth,
  } = chrome;

  const quickAdd = useHomeQuickAdd({
    motionReduced,
    screenRootRef,
    intakeParseLockedRef,
    markPageDirty,
    setIntakeTargetTick,
    user,
    healthRecords,
    prevWeekHealthRecords,
    selectedDayIntakeTotals,
    calendarTodayYmd,
    selectedDate,
    intakeTargetsSnapshot,
    dailyAiTargets,
    dailyAiLoading,
  });
  quickAddListSettersRef.current = {
    setItems: quickAdd.setQuickAddItems,
    setCatalog: quickAdd.setQuickAddCatalog,
  };
  const {
    addingStarterKey,
    applyAssistantSelectionForTab,
    assistantContextRows,
    assistantLocalFormula,
    assistantOpen,
    assistantOtherGoals,
    assistantRememberedHint,
    assistantSubtitle,
    assistantSuggestSelection,
    assistantTab,
    assistantTheme,
    bestValue,
    communityValue,
    currentAssistant,
    dismissAssistantModal,
    ensureQuickAddPressAnim,
    manualGoal,
    onAssistantManualGoalChange,
    onEnableQuickAddStarter,
    playQuickAddSuccessMotion,
    quickAddCardAnimsRef,
    quickAddCardNodesRef,
    quickAddCatalog,
    quickAddEmpty,
    quickAddIconLiftAnimsRef,
    quickAddItems,
    quickAddPressAnimsRef,
    quickAddSuccessKey,
    quickFloatAnim,
    quickFloatChip,
    quickFloatSeqRef,
    quickSuccessTimerRef,
    refreshQuickAddLists,
    saveAssistantModal,
    selectAssistantSuggestKind,
    setAddingStarterKey,
    setAssistantOpen,
    setAssistantSuggestSelection,
    setAssistantTab,
    setManualGoal,
    setQuickAddCatalog,
    setQuickAddItems,
    setQuickAddSuccessKey,
    setQuickFloatChip,
    suggestNumeric,
  } = quickAdd;
  quickAddCardAnimsBridgeRef.current = quickAddCardAnimsRef.current;

  /** 跨有效日界后：锚定「今天」并重载当日健康数据 */
  const prevCalendarTodayYmdRef = React.useRef(calendarTodayYmd);
  const needReloadAfterDayChangeRef = React.useRef(false);
  const selectedDateRef = React.useRef(selectedDate);
  const weekAnchorDateRef = React.useRef(weekAnchorDate);
  selectedDateRef.current = selectedDate;
  weekAnchorDateRef.current = weekAnchorDate;

  React.useEffect(() => {
    const prev = prevCalendarTodayYmdRef.current;
    if (prev === calendarTodayYmd) return;
    prevCalendarTodayYmdRef.current = calendarTodayYmd;
    needReloadAfterDayChangeRef.current = true;
    setSelectedDate(
      normalizeDate(
        refreshAnchorAfterLogicalDayChange(
          selectedDateRef.current,
          healthDayBoundary,
          calendarTodayYmd,
          prev,
        ),
      ),
    );
    setWeekAnchorDate(
      normalizeDate(
        refreshAnchorAfterLogicalDayChange(
          weekAnchorDateRef.current,
          healthDayBoundary,
          calendarTodayYmd,
          prev,
        ),
      ),
    );
    const timer = setTimeout(() => {
      if (!needReloadAfterDayChangeRef.current) return;
      needReloadAfterDayChangeRef.current = false;
      void reloadPageRef.current?.().catch((e) => console.warn('日界切换后刷新健康页失败', e));
    }, 0);
    return () => clearTimeout(timer);
  }, [calendarTodayYmd, healthDayBoundary, reloadPageRef]);

  React.useEffect(() => {
    if (!needReloadAfterDayChangeRef.current) return;
    needReloadAfterDayChangeRef.current = false;
    void reloadPageRef.current?.().catch((e) => console.warn('日界切换后刷新健康页失败', e));
  }, [selectedDate, weekAnchorDate, reloadPageRef]);

  React.useEffect(() => {
    let cancelled = false;
    void loadHealthMetricPointsSettings()
      .then((settings) => {
        if (cancelled) return;
        setMetricPointsSettings(settings);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const openPointsSettingsModal = React.useCallback(() => {
    setPointsSettingsOpen(true);
  }, []);

  const closePointsSettingsModal = React.useCallback(() => {
    setPointsSettingsOpen(false);
  }, []);

  const closeRecordSheet = React.useCallback(() => {
    setSheetOpen(false);
  }, []);

  const {
    pendingIntake,
    setPendingIntake,
    intakeParseLocked,
    parseElapsedSec,
    setParseElapsedSec,
    deleteConfirm,
    setDeleteConfirm,
    deleteConfirming,
    setDeleteConfirming,
    persistManualIntakeDelta,
    persistFoodPhotoIntake,
    persistAiTextIntake,
    persistQuickAddIntake,
    deleteIntakeRecordNow,
    confirmDeleteIntakeRecord,
    handleRecordIntakeConfirm,
  } = useHomeIntakeActions({
    userId: user?.id,
    selectedDate,
    intakeTargetsSnapshot,
    selectedDayRecords,
    quickAddCatalog,
    metricPointsSettings,
    markPageDirty,
    refreshHealthSlice,
    playIntakeFeedbackAnimation,
    playQuickAddSuccessMotion,
    motionReduced,
    timelineEnterAnimsRef,
    closeRecordSheet,
  });

  intakeParseLockedRef.current = intakeParseLocked;

  const lists = useHomeScreenLists({
    user,
    healthRecords,
    prevWeekHealthRecords,
    selectedDayRecords,
    selectedDayIntakeTotals,
    quickAddCatalog,
    quickAddItems,
    quickAddEmpty,
    pendingIntake,
    parseElapsedSec,
    intakeParseLocked,
    intakeTargetsSnapshot,
    metricPointsSettings,
    selectedDate,
    weekAnchorDate,
    weekDaysCurrent,
    calendarTodayYmd,
    today,
    skeletonPending,
    pageLoadError,
    healthReminderLine,
    healthDayBoundary,
    lastSyncedAt,
    amberColor: hh.amber,
    sageColor: hh.sage,
  });
  const {
    canGoNextWeek,
    dayCalorieDeficit,
    dayIntakeDisplay,
    hasIntakeGap,
    headerEyebrow,
    headerStatusDotColor,
    headerStatusLine,
    intakeListPreview,
    metricPercents,
    metricPercentsForPoints,
    parseElapsedLabel,
    parseToastLabel,
    pointsSettingsDayMetrics,
    recordIntakeSheetContext,
    selectedIsToday,
    suggestMealGap,
    syncStatusLabel,
    thresholdValueLabels,
    todayScheduleLabel,
    weeklyTrend,
    weeklyTrendDeltaText,
    weekNavLabel,
    weekRecordYmds,
  } = lists;

  React.useEffect(() => {
    // 首次进页时 intake 仍为全 0：若此时同步会把已发奖误判为未达标并撤销，数据到位后再加回
    if (initialHealthLoadPending || forceFailureSkeleton) return;
    if (!metricPointsSettings.enabled) return;
    const ymd = formatLocalYmd(selectedDate);
    const percents = metricPercentsForPoints;
    const settings = metricPointsSettings;
    // 防抖：回前台/重载时 intake 会连跳多次，避免连续打积分接口卡死
    const timer = setTimeout(() => {
      void syncHomeHealthMetricPointsForDay({ ymd, percents, settings }).catch((e) => {
        if (__DEV__) console.warn('[health-metric-points]', e);
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [
    initialHealthLoadPending,
    forceFailureSkeleton,
    selectedDate,
    metricPercentsForPoints,
    metricPointsSettings,
  ]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      weekPagerRef.current?.scrollTo({ x: weekPagerWidth, animated: false });
    }, 0);
    return () => clearTimeout(t);
  }, [weekPagerWidth]);

  React.useEffect(() => {
    // 设计稿 14：解析中 FAB 停跳变灰
    if (!motionReady || reduceMotion || intakeParseLocked) {
      ctaScaleAnim.stopAnimation();
      ctaScaleAnim.setValue(1);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(ctaScaleAnim, {
          toValue: 1.035,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(ctaScaleAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();

    return () => {
      pulse.stop();
      ctaScaleAnim.stopAnimation();
    };
  }, [ctaScaleAnim, intakeParseLocked, motionReady, reduceMotion]);

  const goPrevWeek = React.useCallback(() => {
    const nextAnchor = addDays(weekAnchorDate, -7);
    setWeekAnchorDate(nextAnchor);
    if (selectedDate > weekAnchorDate) {
      setSelectedDate(nextAnchor);
    }
    weekPagerRef.current?.scrollTo({ x: weekPagerWidth, animated: false });
  }, [weekAnchorDate, selectedDate, weekPagerWidth]);

  const goNextWeek = React.useCallback(() => {
    const nextAnchor = addDays(weekAnchorDate, 7);
    if (isFutureDate(nextAnchor, today)) return;
    setWeekAnchorDate(nextAnchor);
    if (selectedDate < weekAnchorDate) {
      setSelectedDate(nextAnchor);
    }
    weekPagerRef.current?.scrollTo({ x: weekPagerWidth, animated: false });
  }, [weekAnchorDate, selectedDate, today, weekPagerWidth]);

  const onWeekPagerEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;

    if (x < weekPagerWidth * 0.5) {
      goPrevWeek();
      return;
    }

    if (x > weekPagerWidth * 1.5) {
      if (!canGoNextWeek) {
        weekPagerRef.current?.scrollTo({ x: weekPagerWidth, animated: false });
        return;
      }
      goNextWeek();
    }
  };

  const onHeaderStatusPress = React.useCallback(() => {
    if (selectedIsToday && healthReminderLine) {
      void acknowledgeInboxSources({ anchors: ['health'] });
      router.push('/notification-channel/health' as never);
    }
  }, [selectedIsToday, healthReminderLine, router]);

  const onHeaderSelectDay = React.useCallback(
    (date: Date, pageIndex: number) => {
      setSelectedDate(date);
      setTrendDeltaOverride(null);
      setChartTipText(null);
      if (pageIndex === 0) {
        setWeekAnchorDate(addDays(weekAnchorDate, -7));
        weekPagerRef.current?.scrollTo({ x: weekPagerWidth, animated: false });
      }
      if (pageIndex === 2) {
        const nextAnchor = addDays(weekAnchorDate, 7);
        if (!isFutureDate(nextAnchor, today)) {
          setWeekAnchorDate(nextAnchor);
          weekPagerRef.current?.scrollTo({ x: weekPagerWidth, animated: false });
        }
      }
    },
    [weekAnchorDate, weekPagerWidth, today, setTrendDeltaOverride, setChartTipText],
  );

  const onHeaderSyncPress = React.useCallback(() => {
    void forceSyncThenReload(false);
  }, [forceSyncThenReload]);

  const onRetryPageLoad = React.useCallback(() => {
    void forceSyncThenReload(true);
  }, [forceSyncThenReload]);

  return {
    addingStarterKey,
    applyAssistantSelectionForTab,
    assistantContextRows,
    assistantLocalFormula,
    assistantOpen,
    assistantOtherGoals,
    assistantRememberedHint,
    assistantSubtitle,
    assistantSuggestSelection,
    assistantTab,
    assistantTheme,
    atmosphereActive,
    bestValue,
    calendarTodayDate,
    calendarTodayYmd,
    canGoNextWeek,
    cardWidth,
    chartTipText,
    chartTipTimerRef,
    closePointsSettingsModal,
    colors,
    communityValue,
    confirmDeleteIntakeRecord,
    ctaCombinedScale,
    ctaPressAnim,
    ctaScaleAnim,
    currentAssistant,
    dailyAiLoading,
    dailyAiTargets,
    dailyWrapupOpen,
    dayCalorieDeficit,
    dayIntakeDisplay,
    deleteConfirm,
    deleteConfirming,
    deleteIntakeRecordNow,
    dismissAssistantModal,
    ensureQuickAddPressAnim,
    forceFailureSkeleton,
    forceSyncThenReload,
    goNextWeek,
    goPrevWeek,
    handleRecordIntakeConfirm,
    hasIntakeGap,
    headerEyebrow,
    headerStatusDotColor,
    headerStatusLine,
    healthDayBoundary,
    healthRecords,
    healthReminderLine,
    hh,
    hhFonts,
    homeEnterPlayedRef,
    initialHealthLoadPending,
    insets,
    intakeListPreview,
    intakeParseLocked,
    intakeTargetsSnapshot,
    intakeTargetTick,
    isDark,
    lastSyncedAt,
    loadUser,
    manualGoal,
    markPageDirty,
    metricCardWidth,
    metricEnterAnims,
    metricImpactAnims,
    metricPercents,
    metricPercentsForPoints,
    metricPointsSettings,
    motionReady,
    motionReduced,
    needReloadAfterDayChangeRef,
    onAssistantManualGoalChange,
    onEnableQuickAddStarter,
    onHeaderSelectDay,
    onHeaderStatusPress,
    onHeaderSyncPress,
    onRetryPageLoad,
    onWeekPagerEnd,
    openPointsSettingsModal,
    pageBackground,
    pageInset,
    pageLoadError,
    pageLoadRetrying,
    parseElapsedLabel,
    parseElapsedSec,
    parseToastLabel,
    pendingIntake,
    persistAiTextIntake,
    persistFoodPhotoIntake,
    persistManualIntakeDelta,
    persistQuickAddIntake,
    playHomeSectionEnterAnimation,
    playIntakeFeedbackAnimation,
    playQuickAddSuccessMotion,
    playTrendBarGrow,
    playTrendBarPulse,
    pointsSettingsDayMetrics,
    pointsSettingsOpen,
    prevCalendarTodayYmdRef,
    prevSelectedDayYmdRef,
    prevWeekAnchorYmdForTrendRef,
    prevWeekHealthRecords,
    quickAddCardAnimsRef,
    quickAddCardNodesRef,
    quickAddCatalog,
    quickAddEmpty,
    quickAddIconLiftAnimsRef,
    quickAddItems,
    quickAddPressAnimsRef,
    quickAddSuccessKey,
    quickFloatAnim,
    quickFloatChip,
    quickFloatSeqRef,
    quickSuccessTimerRef,
    recordIntakeSheetContext,
    reduceMotion,
    refreshControl,
    refreshHealthReminderLine,
    refreshHealthSlice,
    refreshQuickAddLists,
    reloadPage,
    reloadPageRef,
    router,
    saveAssistantModal,
    screenRootRef,
    sectionPanelBorder,
    sectionPanelPad,
    sectionPanelStyle,
    seedAiDraft,
    selectAssistantSuggestKind,
    selectedDate,
    selectedDateRef,
    selectedDayIntakeTotals,
    selectedDayRecords,
    selectedIsToday,
    setAddingStarterKey,
    setAssistantOpen,
    setAssistantSuggestSelection,
    setAssistantTab,
    setChartTipText,
    setDailyAiLoading,
    setDailyAiTargets,
    setDailyWrapupOpen,
    setDeleteConfirm,
    setDeleteConfirming,
    setHealthReminderLine,
    setIntakeTargetTick,
    setManualGoal,
    setMetricPointsSettings,
    setParseElapsedSec,
    setPendingIntake,
    setPointsSettingsOpen,
    setQuickAddCatalog,
    setQuickAddItems,
    setQuickAddSuccessKey,
    setQuickFloatChip,
    setSeedAiDraft,
    setSelectedDate,
    setSheetOpen,
    setSuggestMealOpen,
    setTrendDeltaOverride,
    setTrendPulseIndex,
    setUser,
    setWeekAnchorDate,
    sheetOpen,
    shouldSkipFocusUserRefresh,
    showSkeleton,
    skeletonMounted,
    skeletonOpacity,
    skeletonPending,
    sourceBadges,
    suggestMealGap,
    suggestMealOpen,
    suggestNumeric,
    syncStatusLabel,
    thresholdValueLabels,
    timelineEnterAnimsRef,
    today,
    todayScheduleLabel,
    trendBarAnimsRef,
    trendDeltaOverride,
    trendPulseAnim,
    trendPulseIndex,
    user,
    weekAnchorDate,
    weekAnchorDateRef,
    weekDaysCurrent,
    weekDaysNext,
    weekDaysPrev,
    weeklyTrend,
    weeklyTrendDeltaText,
    weekNavLabel,
    weekPagerRef,
    weekPagerWidth,
    weekRecordYmds,
    wheelImpactAnim,
  };
}

export type HomeScreenModel = ReturnType<typeof useHomeScreen>;
