/**
 * useTasksCalendarScreen（2.G.8）：无 JSX。
 */
/**
 * 任务日历 — 对齐设计稿 shot 09 / motion 09
 * 换月横移 · 点日展开 · 圆点语义色（蛙/办/习/项）
 * 1.G.5：UI 下沉 components/tasks/tasks-calendar-*；isHabitDayGoalMet 经门面
 */
import { addMonths, formatWeekday, monthStart } from '@/hooks/tasks/tasks-calendar-helpers';
import { TASKS_CALENDAR_DOT, tasksCalendarStyles as calStyles } from '@/hooks/tasks/tasks-calendar.styles';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import { useTasksCalendarSummaries } from '@/hooks/use-tasks-calendar-summaries';
import { formatYmd } from '@/lib/date';
import { emptyCalendarDay } from '@/lib/tasks/tasks-calendar-data';
import { refreshYmdFocusAfterLogicalDayChange } from '@/lib/tasks/tasks-logical-day';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Animated, FlatList, PixelRatio, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const MONTH_PAGE_SPAN = 121;
const MONTH_PAGE_CENTER_INDEX = Math.floor(MONTH_PAGE_SPAN / 2);
const PAGE_RISE_MS = 520;
const PAGE_STAGGER_MS = 42;
function roundCalendarWidth(width: number): number {
  return PixelRatio.roundToNearestPixel(width);
}
const PAGE_API_KEY = 'tasks-calendar';

export type TasksCalendarScreenModel = Record<string, any>;

export function useTasksCalendarScreen(): TasksCalendarScreenModel {
const {
  wrapLoad
} = usePageApiSync(PAGE_API_KEY);
const router = useRouter();
const {
  colors,
  isDark
} = useAppTheme();
const {
  tf,
  fonts
} = useTaskFoldTheme();
const {
  animate,
  motionReady
} = useFoldMotionGate();
const {
  logicalTodayYmd,
  logicalTodayDate,
  boundary
} = usePageDayBoundary('tasks');
const today = React.useMemo(() => {
  if (logicalTodayDate && !Number.isNaN(logicalTodayDate.getTime())) return logicalTodayDate;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(logicalTodayYmd);
  if (!m) return new Date();
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}, [logicalTodayDate, logicalTodayYmd]);
const todayMonthStart = React.useMemo(() => monthStart(today), [today]);
const [monthOffset, setMonthOffset] = React.useState(0);
const [visibleMonthOffset, setVisibleMonthOffset] = React.useState(0);
/** null = 跟随逻辑今日，保证首屏默认选中当日 */
/** null = 跟随逻辑今日，保证首屏默认选中当日 */
const [selectedYmdOverride, setSelectedYmdOverride] = React.useState<string | null>(null);
const selectedYmd = selectedYmdOverride ?? (logicalTodayYmd || formatYmd(today));
const selectedDate = React.useMemo(() => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(selectedYmd);
  if (!m) return today;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}, [selectedYmd, today]);
const prevLogicalTodayYmdRef = React.useRef(logicalTodayYmd);
React.useEffect(() => {
  const prev = prevLogicalTodayYmdRef.current;
  if (prev === logicalTodayYmd) return;
  prevLogicalTodayYmdRef.current = logicalTodayYmd;
  setSelectedYmdOverride(override => {
    if (override == null) return null;
    const next = refreshYmdFocusAfterLogicalDayChange(override, logicalTodayYmd, prev);
    return next === logicalTodayYmd ? null : next;
  });
  setMonthOffset(0);
  setVisibleMonthOffset(0);
}, [logicalTodayYmd]);
const {
  monthGrid,
  selectedSummary,
  detailLoading,
  cacheVersion,
  getMonthPageData,
  refreshControl
} = useTasksCalendarSummaries({
  pageKey: PAGE_API_KEY,
  monthOffset,
  todayMonthStart,
  selectedYmd,
  boundary,
  wrapLoad
});
const pagerRef = React.useRef<FlatList<number>>(null);
const pagerCurrentIndexRef = React.useRef(MONTH_PAGE_CENTER_INDEX);
/** 测量完成且已滚到当月中心后，才允许滚动回调改 monthOffset */
/** 测量完成且已滚到当月中心后，才允许滚动回调改 monthOffset */
const pagerSettledRef = React.useRef(false);
const calendarWidthRef = React.useRef(0);
const pagerData = React.useMemo(() => Array.from({
  length: MONTH_PAGE_SPAN
}, (_, i) => i - MONTH_PAGE_CENTER_INDEX), []);

/** 先测容器宽，再挂 FlatList，避免 initialScrollIndex 用错宽度滚到别的月 */
/** 先测容器宽，再挂 FlatList，避免 initialScrollIndex 用错宽度滚到别的月 */
const [calendarWidth, setCalendarWidth] = React.useState(0);
const [pagerMountKey, setPagerMountKey] = React.useState(0);
const pagerExtraData = React.useMemo(() => `${calendarWidth}:${cacheVersion}:${selectedYmd}:${monthOffset}`, [calendarWidth, cacheVersion, selectedYmd, monthOffset]);
React.useEffect(() => {
  calendarWidthRef.current = calendarWidth;
}, [calendarWidth]);
const commitPagerIndex = React.useCallback((nextIndex: number) => {
  if (!pagerSettledRef.current) return;
  const clamped = Math.max(0, Math.min(MONTH_PAGE_SPAN - 1, nextIndex));
  pagerCurrentIndexRef.current = clamped;
  const nextOffset = clamped - MONTH_PAGE_CENTER_INDEX;
  setVisibleMonthOffset(nextOffset);
  setMonthOffset(prev => prev === nextOffset ? prev : nextOffset);
}, []);
const snapPagerToOffset = React.useCallback((contentOffsetX: number, animatedScroll: boolean) => {
  if (!pagerSettledRef.current) return;
  const w = calendarWidthRef.current;
  if (w <= 0) return;
  const nextIndex = Math.round(contentOffsetX / w);
  const targetOffset = nextIndex * w;
  if (Math.abs(contentOffsetX - targetOffset) > 0.5) {
    pagerRef.current?.scrollToOffset({
      offset: targetOffset,
      animated: animatedScroll
    });
  }
  commitPagerIndex(nextIndex);
}, [commitPagerIndex]);
const scrollPagerToMonthOffset = React.useCallback((offset: number, animated: boolean) => {
  const w = calendarWidthRef.current;
  if (w <= 0) return;
  const nextIndex = offset + MONTH_PAGE_CENTER_INDEX;
  pagerCurrentIndexRef.current = nextIndex;
  pagerRef.current?.scrollToOffset({
    offset: nextIndex * w,
    animated
  });
}, []);
const visibleMonth = React.useMemo(() => addMonths(todayMonthStart, monthOffset), [todayMonthStart, monthOffset]);
const headerMonth = React.useMemo(() => addMonths(todayMonthStart, visibleMonthOffset), [todayMonthStart, visibleMonthOffset]);

/** 换月标题淡出 120ms */
/** 换月标题淡出 120ms */
const monthTitleOpacity = React.useRef(new Animated.Value(1)).current;
const lastHeaderKey = React.useRef(`${headerMonth.getFullYear()}-${headerMonth.getMonth()}`);
React.useEffect(() => {
  const key = `${headerMonth.getFullYear()}-${headerMonth.getMonth()}`;
  if (key === lastHeaderKey.current) return;
  lastHeaderKey.current = key;
  if (!animate) {
    monthTitleOpacity.setValue(1);
    return;
  }
  monthTitleOpacity.setValue(0);
  Animated.timing(monthTitleOpacity, {
    toValue: 1,
    duration: TaskFoldMotion.calMonthFade,
    useNativeDriver: true
  }).start();
}, [animate, headerMonth, monthTitleOpacity]);

/** 按钮换月：同步标题预览并滚到对应页（滑动回调已同步 index 时跳过，避免打架） */
/** 按钮换月：同步标题预览并滚到对应页（滑动回调已同步 index 时跳过，避免打架） */
React.useEffect(() => {
  setVisibleMonthOffset(monthOffset);
  if (!pagerSettledRef.current || calendarWidth <= 0) return;
  const expectedIndex = monthOffset + MONTH_PAGE_CENTER_INDEX;
  if (expectedIndex === pagerCurrentIndexRef.current) return;
  scrollPagerToMonthOffset(monthOffset, true);
}, [calendarWidth, monthOffset, scrollPagerToMonthOffset]);
const goPrevMonth = React.useCallback(() => setMonthOffset(p => p - 1), []);
const goNextMonth = React.useCallback(() => setMonthOffset(p => p + 1), []);
const goToday = React.useCallback(() => {
  setMonthOffset(0);
  setVisibleMonthOffset(0);
  setSelectedYmdOverride(logicalTodayYmd || formatYmd(today));
  if (pagerSettledRef.current) {
    scrollPagerToMonthOffset(0, true);
  }
}, [logicalTodayYmd, scrollPagerToMonthOffset, today]);
const onPagerContainerLayout = React.useCallback((e: {
  nativeEvent: {
    layout: {
      width: number;
    };
  };
}) => {
  const width = roundCalendarWidth(e.nativeEvent.layout.width);
  if (width <= 0) return;
  const prev = calendarWidthRef.current;
  if (Math.abs(prev - width) < 0.5) return;
  pagerSettledRef.current = false;
  calendarWidthRef.current = width;
  setCalendarWidth(width);
  setPagerMountKey(k => k + 1);
  setMonthOffset(0);
  setVisibleMonthOffset(0);
}, []);
const onPagerListLoad = React.useCallback(() => {
  if (pagerSettledRef.current) return;
  const w = calendarWidthRef.current;
  if (w <= 0) return;
  const targetIndex = MONTH_PAGE_CENTER_INDEX + monthOffset;
  pagerCurrentIndexRef.current = targetIndex;
  requestAnimationFrame(() => {
    pagerRef.current?.scrollToOffset({
      offset: targetIndex * w,
      animated: false
    });
    requestAnimationFrame(() => {
      pagerSettledRef.current = true;
      setVisibleMonthOffset(monthOffset);
    });
  });
}, [monthOffset]);
const monthStats = React.useMemo(() => {
  let frogDone = 0;
  let todoDays = 0;
  let habitDone = 0;
  let habitDue = 0;
  const y = visibleMonth.getFullYear();
  const m = visibleMonth.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const dayScores: number[] = [];
  let peakScore = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const ymd = formatYmd(new Date(y, m, day));
    const cell = monthGrid.get(ymd);
    const score = cell ? cell.frogs + cell.openTodos + cell.habits + cell.projectsDue + (cell.frogDone ? 1 : 0) : 0;
    dayScores.push(score);
    if (score > peakScore) peakScore = score;
    if (!cell) continue;
    if (cell.frogDone) frogDone += 1;
    if (cell.openTodos > 0 || cell.dueCount > 0) todoDays += 1;
    if (cell.habits > 0) {
      habitDue += 1;
      if (cell.habitChecked) habitDone += 1;
    }
  }
  const habitRate = habitDue > 0 ? Math.round(habitDone / habitDue * 100) : 0;
  const bars = dayScores.map(score => {
    if (score <= 0) return {
      heightPct: 12,
      kind: 'dim' as const
    };
    const pct = peakScore > 0 ? Math.max(18, Math.round(score / peakScore * 100)) : 18;
    return {
      heightPct: pct,
      kind: (score === peakScore && peakScore > 0 ? 'hot' : 'normal') as 'hot' | 'normal' | 'dim'
    };
  });
  return {
    frogDone,
    todoDays,
    habitRate,
    daysInMonth,
    bars
  };
}, [visibleMonth, monthGrid]);

/** 点日展开：明细高度 / 透明度 */
/** 点日展开：明细高度 / 透明度 */
const detailH = React.useRef(new Animated.Value(1)).current;
const [detailEntranceKey, setDetailEntranceKey] = React.useState(0);
const selectDate = React.useCallback((d: Date) => {
  const ymd = formatYmd(d);
  if (ymd === selectedYmd) return;
  setSelectedYmdOverride(ymd);
  setDetailEntranceKey(k => k + 1);
  if (!animate) {
    detailH.setValue(1);
    return;
  }
  detailH.setValue(0);
  Animated.timing(detailH, {
    toValue: 1,
    duration: TaskFoldMotion.calDetailExpand,
    useNativeDriver: true
  }).start();
}, [animate, detailH, selectedYmd]);
const enterReady = motionReady && !detailLoading;
const fullMotion = animate;
const riseDuration = fullMotion ? PAGE_RISE_MS : 120;
const riseFromY = fullMotion ? 10 : 0;
const riseStagger = fullMotion ? PAGE_STAGGER_MS : 0;
const pageEnterAnimate = enterReady;
const summary = selectedSummary ?? emptyCalendarDay(selectedYmd);
const headerSub = `按逻辑日归档 · ${today.getMonth() + 1}月${today.getDate()}日 ${formatWeekday(today)}`;

  return {
    animate,
    boundary,
    cacheVersion,
    calendarWidth,
    calendarWidthRef,
    colors,
    commitPagerIndex,
    detailEntranceKey,
    detailH,
    detailLoading,
    enterReady,
    fonts,
    fullMotion,
    getMonthPageData,
    goNextMonth,
    goPrevMonth,
    goToday,
    headerMonth,
    headerSub,
    isDark,
    lastHeaderKey,
    logicalTodayDate,
    logicalTodayYmd,
    monthGrid,
    monthOffset,
    monthStats,
    monthTitleOpacity,
    motionReady,
    onPagerContainerLayout,
    onPagerListLoad,
    pageEnterAnimate,
    pagerCurrentIndexRef,
    pagerData,
    pagerExtraData,
    pagerMountKey,
    pagerRef,
    pagerSettledRef,
    prevLogicalTodayYmdRef,
    refreshControl,
    riseDuration,
    riseFromY,
    riseStagger,
    router,
    scrollPagerToMonthOffset,
    selectDate,
    selectedDate,
    selectedSummary,
    selectedYmd,
    selectedYmdOverride,
    setCalendarWidth,
    setDetailEntranceKey,
    setMonthOffset,
    setPagerMountKey,
    setSelectedYmdOverride,
    setVisibleMonthOffset,
    snapPagerToOffset,
    summary,
    tf,
    today,
    todayMonthStart,
    visibleMonth,
    visibleMonthOffset,
    wrapLoad,
  };
}
