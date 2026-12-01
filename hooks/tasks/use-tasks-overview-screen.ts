/**
 * useTasksOverviewScreen（2.G.8）：无 JSX。
 */
import { STAT_CARDS } from '@/hooks/tasks/tasks-overview-stat-cards-def';
import type { TasksOverviewPalette } from '@/components/tasks/tasks-overview-styles';
import { Colors } from '@/constants/theme';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { loadOverviewTasksForInsights, loadTasksOverview, type FetchTasksOverviewOpts, type TasksOverviewInsightCounts, type TasksOverviewStatKey } from '@/hooks/tasks/tasks-overview-entity-writes';
import type { TaskAiTaskSummary } from '@/lib/ai-api-client';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { TaskExecutionEventWithTitle } from '@/lib/repositories/tasks/task-execution-events';
import { openTaskById } from '@/lib/tasks/open-task-by-id';
import { addDaysToYmd } from '@/lib/date';
import { buildTaskAiSummaries } from '@/lib/tasks/task-ai-context';
import { buildGlobalTaskHeatmapGrid, heatmapGridDayRange, type HeatmapCell } from '@/lib/tasks/tasks-global-heatmap';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { Dimensions, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const HISTORY_PAGE_SIZE = 25;
const PAGE_API_KEY = 'tasks-overview';
const tasksScreenStyles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 16,
    gap: 18
  },
  hint: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
    marginBottom: 2
  }
});

export type TasksOverviewScreenModel = Record<string, any>;

export function useTasksOverviewScreen(): TasksOverviewScreenModel {
const {
  wrapLoad
} = usePageApiSync(PAGE_API_KEY);
const router = useRouter();
const colorScheme = useColorScheme();
const theme = Colors[colorScheme === 'dark' ? 'dark' : 'light'];
const isDark = colorScheme === 'dark';
const {
  logicalTodayYmd,
  boundary
} = usePageDayBoundary('tasks');
const [counts, setCounts] = React.useState<TasksOverviewInsightCounts | null>(null);
const [events, setEvents] = React.useState<TaskExecutionEventWithTitle[]>([]);
const [eventsTotal, setEventsTotal] = React.useState(0);
const [eventsPage, setEventsPage] = React.useState(1);
const [eventsHasMore, setEventsHasMore] = React.useState(false);
const [eventsLoading, setEventsLoading] = React.useState(true);
const [eventsLoadingMore, setEventsLoadingMore] = React.useState(false);
const [heatmapGrid, setHeatmapGrid] = React.useState<HeatmapCell[][]>([]);
const [heatMax, setHeatMax] = React.useState(0);
const [heatWeeks, setHeatWeeks] = React.useState(14);
const [minDataYmd, setMinDataYmd] = React.useState<string | null>(null);
const [heatmapLayoutW, setHeatmapLayoutW] = React.useState(0);
const [cellSize, setCellSize] = React.useState(17);
const [cellGap, setCellGap] = React.useState(6);
const [rowLabelW, setRowLabelW] = React.useState(26);
const [selectedHeatYmd, setSelectedHeatYmd] = React.useState<string | null>(null);
const [selectedHeatCount, setSelectedHeatCount] = React.useState(0);
const [selectedHeatInRange, setSelectedHeatInRange] = React.useState(true);
const [dayEvents, setDayEvents] = React.useState<TaskExecutionEventWithTitle[]>([]);
const [dayEventsLoading, setDayEventsLoading] = React.useState(false);
const [aiInsightsOpen, setAiInsightsOpen] = React.useState(false);
const [aiOpenTasks, setAiOpenTasks] = React.useState<TaskAiTaskSummary[]>([]);
const [selectedStatKey, setSelectedStatKey] = React.useState<TasksOverviewStatKey | null>(null);
const [statTasks, setStatTasks] = React.useState<TaskRow[]>([]);
const [statTasksTotal, setStatTasksTotal] = React.useState(0);
const [statTasksHasMore, setStatTasksHasMore] = React.useState(false);
const [statEvents, setStatEvents] = React.useState<TaskExecutionEventWithTitle[]>([]);
const [statEventsTotal, setStatEventsTotal] = React.useState(0);
const [statPage, setStatPage] = React.useState(1);
const [statEventsHasMore, setStatEventsHasMore] = React.useState(false);
const [statLoadingMore, setStatLoadingMore] = React.useState(false);
const [statLoading, setStatLoading] = React.useState(false);
const [openingTaskId, setOpeningTaskId] = React.useState<string | null>(null);
const screenW = Dimensions.get('window').width;
const approxCardInner = Math.max(200, screenW - 18 * 2 - 16 * 2);
const heatLayout = React.useMemo(() => {
  const w = heatmapLayoutW > 40 ? heatmapLayoutW : approxCardInner;
  return computeHeatLayout(w);
}, [heatmapLayoutW, approxCardInner]);
const buildFetchParams = React.useCallback((weeks: number, overrides?: Partial<FetchTasksOverviewOpts>) => {
  const {
    startYmd,
    endYmd
  } = heatmapGridDayRange(weeks, logicalTodayYmd);
  return {
    boundary,
    logicalToday: logicalTodayYmd,
    heatmapStart: startYmd,
    heatmapEnd: endYmd,
    serverFallback: true as const,
    ...overrides
  };
}, [boundary, logicalTodayYmd]);
const applyHeatmapFromData = React.useCallback((weeks: number, dayMap: Map<string, number>, firstDay: string | null) => {
  let maxC = 0;
  for (const v of dayMap.values()) {
    if (v > maxC) maxC = v;
  }
  setHeatWeeks(weeks);
  setHeatmapGrid(buildGlobalTaskHeatmapGrid(weeks, dayMap, firstDay, logicalTodayYmd));
  setHeatMax(maxC);
  setMinDataYmd(firstDay);
}, [logicalTodayYmd]);
const loadHomeScreen = React.useCallback(async (weeks: number) => {
  const data = await loadTasksOverview(buildFetchParams(weeks, {
    eventsPage: 1,
    eventsLimit: HISTORY_PAGE_SIZE
  }));
  setCounts(data.insightCounts);
  applyHeatmapFromData(weeks, data.countsByDay, data.meta.firstCompletedDay);
  setEvents(data.recentEvents.list);
  setEventsTotal(data.recentEvents.total);
  setEventsPage(data.recentEvents.page);
  setEventsHasMore(data.recentEvents.page < data.recentEvents.totalPages);
}, [applyHeatmapFromData, buildFetchParams]);
const loadMoreEvents = React.useCallback(async () => {
  if (eventsLoading || eventsLoadingMore || !eventsHasMore || selectedHeatYmd || selectedStatKey) return;
  setEventsLoadingMore(true);
  try {
    const nextPage = eventsPage + 1;
    const data = await loadTasksOverview(buildFetchParams(heatLayout.weeks, {
      eventsPage: nextPage,
      eventsLimit: HISTORY_PAGE_SIZE
    }));
    setEvents(prev => [...prev, ...data.recentEvents.list]);
    setEventsPage(data.recentEvents.page);
    setEventsHasMore(data.recentEvents.page < data.recentEvents.totalPages);
  } catch (e) {
    console.warn('加载更多执行历史失败', e);
  } finally {
    setEventsLoadingMore(false);
  }
}, [buildFetchParams, eventsHasMore, eventsLoading, eventsLoadingMore, eventsPage, heatLayout.weeks, selectedHeatYmd, selectedStatKey]);
const loadMoreStatDetail = React.useCallback(async () => {
  const card = selectedStatKey ? STAT_CARDS.find(c => c.key === selectedStatKey) : null;
  if (!card || statLoading || statLoadingMore || selectedHeatYmd) return;
  if (card.listMode === 'tasks' && !statTasksHasMore) return;
  if (card.listMode === 'events' && !statEventsHasMore) return;
  setStatLoadingMore(true);
  try {
    const nextPage = statPage + 1;
    const data = await loadTasksOverview(buildFetchParams(heatLayout.weeks, {
      statKey: selectedStatKey!,
      statPage: nextPage,
      statLimit: HISTORY_PAGE_SIZE
    }));
    const detail = data.statDetail;
    if (detail?.mode === 'tasks' && detail.tasks) {
      setStatTasks(prev => [...prev, ...detail.tasks!.list]);
      setStatPage(detail.tasks.page);
      setStatTasksHasMore(detail.tasks.page < detail.tasks.totalPages);
    } else if (detail?.mode === 'events' && detail.events) {
      setStatEvents(prev => [...prev, ...detail.events!.list]);
      setStatPage(detail.events.page);
      setStatEventsHasMore(detail.events.page < detail.events.totalPages);
    }
  } catch (e) {
    console.warn('加载更多概况明细失败', e);
  } finally {
    setStatLoadingMore(false);
  }
}, [buildFetchParams, heatLayout.weeks, selectedHeatYmd, selectedStatKey, statEventsHasMore, statLoading, statLoadingMore, statPage, statTasksHasMore]);
const reload = React.useCallback(async (forceRefresh = false) => {
  await wrapLoad(async () => {
    setEventsLoading(true);
    try {
      await loadHomeScreen(heatLayout.weeks);
    } catch (e) {
      console.warn('加载待办总览失败', e);
      setCounts(null);
      setHeatmapGrid([]);
      setEvents([]);
      setEventsTotal(0);
      setEventsHasMore(false);
    } finally {
      setEventsLoading(false);
    }
  }, forceRefresh);
}, [heatLayout.weeks, loadHomeScreen, wrapLoad]);
const {
  refreshControl
} = usePagePullRefresh(PAGE_API_KEY, reload);
useFocusEffect(React.useCallback(() => {
  void reload().catch(e => console.warn('加载待办总览失败', e));
}, [reload]));
const handleMainScroll = React.useCallback((event: {
  nativeEvent: {
    contentOffset: {
      y: number;
    };
    layoutMeasurement: {
      height: number;
    };
    contentSize: {
      height: number;
    };
  };
}) => {
  if (selectedHeatYmd) return;
  const {
    contentOffset,
    contentSize,
    layoutMeasurement
  } = event.nativeEvent;
  const distanceToBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
  if (distanceToBottom >= 80) return;
  if (selectedStatKey) {
    void loadMoreStatDetail();
  } else {
    void loadMoreEvents();
  }
}, [loadMoreEvents, loadMoreStatDetail, selectedHeatYmd, selectedStatKey]);
React.useEffect(() => {
  setCellSize(heatLayout.cell);
  setCellGap(heatLayout.gap);
  setRowLabelW(heatLayout.rowLabel);
}, [heatLayout.cell, heatLayout.gap, heatLayout.rowLabel]);
React.useEffect(() => {
  if (!selectedHeatYmd) {
    setDayEvents([]);
    setDayEventsLoading(false);
    return;
  }
  let cancelled = false;
  setDayEventsLoading(true);
  void loadTasksOverview(buildFetchParams(heatLayout.weeks, {
    day: selectedHeatYmd,
    includeDayDetail: true
  })).then(data => {
    if (!cancelled) setDayEvents(data.dayDetail?.events ?? []);
  }).catch(e => {
    console.warn('加载某日执行记录失败', e);
    if (!cancelled) setDayEvents([]);
  }).finally(() => {
    if (!cancelled) setDayEventsLoading(false);
  });
  return () => {
    cancelled = true;
  };
}, [buildFetchParams, heatLayout.weeks, selectedHeatYmd]);
const clearStatSelection = React.useCallback(() => {
  setSelectedStatKey(null);
  setStatTasks([]);
  setStatTasksTotal(0);
  setStatTasksHasMore(false);
  setStatEvents([]);
  setStatEventsTotal(0);
  setStatPage(1);
  setStatEventsHasMore(false);
  setStatLoadingMore(false);
  setStatLoading(false);
}, []);
const onHeatCellPress = React.useCallback((cellData: HeatmapCell) => {
  if (selectedHeatYmd === cellData.ymd) {
    setSelectedHeatYmd(null);
    setSelectedHeatCount(0);
    setSelectedHeatInRange(true);
    return;
  }
  clearStatSelection();
  setSelectedHeatYmd(cellData.ymd);
  setSelectedHeatCount(cellData.count);
  setSelectedHeatInRange(cellData.inRange);
}, [clearStatSelection, selectedHeatYmd]);
const clearHeatSelection = React.useCallback(() => {
  setSelectedHeatYmd(null);
  setSelectedHeatCount(0);
  setSelectedHeatInRange(true);
}, []);
const onStatCardPress = React.useCallback((key: TasksOverviewStatKey) => {
  if (selectedStatKey === key) {
    clearStatSelection();
    return;
  }
  clearHeatSelection();
  setSelectedStatKey(key);
}, [clearHeatSelection, clearStatSelection, selectedStatKey]);
React.useEffect(() => {
  if (!selectedStatKey) return;
  const card = STAT_CARDS.find(c => c.key === selectedStatKey);
  if (!card) return;
  let cancelled = false;
  setStatLoading(true);
  setStatTasks([]);
  setStatTasksTotal(0);
  setStatTasksHasMore(false);
  setStatEvents([]);
  setStatEventsTotal(0);
  setStatPage(1);
  setStatEventsHasMore(false);
  setStatLoadingMore(false);
  const run = async () => {
    try {
      const data = await loadTasksOverview(buildFetchParams(heatLayout.weeks, {
        statKey: selectedStatKey,
        statPage: 1,
        statLimit: HISTORY_PAGE_SIZE
      }));
      const detail = data.statDetail;
      if (!cancelled && detail?.mode === 'tasks' && detail.tasks) {
        setStatTasks(detail.tasks.list);
        setStatTasksTotal(detail.tasks.total);
        setStatPage(detail.tasks.page);
        setStatTasksHasMore(detail.tasks.page < detail.tasks.totalPages);
        setStatEvents([]);
      } else if (!cancelled && detail?.mode === 'events' && detail.events) {
        setStatEvents(detail.events.list);
        setStatEventsTotal(detail.events.total);
        setStatPage(detail.events.page);
        setStatEventsHasMore(detail.events.page < detail.events.totalPages);
        setStatTasks([]);
      }
    } catch (e) {
      console.warn('加载概况明细失败', e);
      if (!cancelled) {
        setStatTasks([]);
        setStatEvents([]);
      }
    } finally {
      if (!cancelled) setStatLoading(false);
    }
  };
  void run();
  return () => {
    cancelled = true;
  };
}, [buildFetchParams, heatLayout.weeks, selectedStatKey]);
const selectedStatCard = React.useMemo(() => selectedStatKey ? STAT_CARDS.find(c => c.key === selectedStatKey) ?? null : null, [selectedStatKey]);
const clearListSelection = React.useCallback(() => {
  clearHeatSelection();
  clearStatSelection();
}, [clearHeatSelection, clearStatSelection]);
const handleOpenTask = React.useCallback(async (taskId: string) => {
  const id = taskId.trim();
  if (!id) return;
  setOpeningTaskId(id);
  try {
    await openTaskById(router, id);
  } finally {
    setOpeningTaskId(current => current === id ? null : current);
  }
}, [router]);
const showClearSelection = !!selectedHeatYmd || !!selectedStatKey;
const completionCounts7d = React.useMemo(() => {
  if (!heatmapGrid.length || !logicalTodayYmd) return undefined;
  let sum = 0;
  const start = addDaysToYmd(logicalTodayYmd, -6);
  for (const col of heatmapGrid) {
    for (const cell of col) {
      if (cell.ymd >= start && cell.ymd <= logicalTodayYmd) sum += cell.count;
    }
  }
  return sum;
}, [heatmapGrid, logicalTodayYmd]);
const completionCounts14d = React.useMemo(() => {
  if (!heatmapGrid.length || !logicalTodayYmd) return undefined;
  let sum = 0;
  const start = addDaysToYmd(logicalTodayYmd, -13);
  for (const col of heatmapGrid) {
    for (const cell of col) {
      if (cell.ymd >= start && cell.ymd <= logicalTodayYmd) sum += cell.count;
    }
  }
  return sum;
}, [heatmapGrid, logicalTodayYmd]);
const openAiInsights = React.useCallback(async () => {
  try {
    const rows = await loadOverviewTasksForInsights('open');
    setAiOpenTasks(buildTaskAiSummaries(rows.slice(0, 40), {
      logicalTodayYmd
    }));
  } catch {
    setAiOpenTasks([]);
  }
  setAiInsightsOpen(true);
}, [logicalTodayYmd]);
const bg = isDark ? theme.background : '#F5F3E8';
const palette: TasksOverviewPalette = {
  isDark,
  bg,
  surface: isDark ? 'rgba(30, 41, 59, 0.70)' : '#ffffff',
  surfaceLow: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f2f3ff',
  border: isDark ? 'rgba(148,163,184,0.18)' : 'rgba(194,198,214,0.55)',
  outline: isDark ? 'rgba(148,163,184,0.7)' : '#727785',
  primary: isDark ? '#A9C7B9' : '#1E3932',
  secondary: isDark ? '#34d399' : '#006c49',
  text: theme.text,
  textSecondary: theme.textSecondary
};

  return {
    aiInsightsOpen,
    aiOpenTasks,
    applyHeatmapFromData,
    approxCardInner,
    bg,
    boundary,
    buildFetchParams,
    cellGap,
    cellSize,
    clearHeatSelection,
    clearListSelection,
    clearStatSelection,
    colorScheme,
    completionCounts14d,
    completionCounts7d,
    counts,
    dayEvents,
    dayEventsLoading,
    events,
    eventsHasMore,
    eventsLoading,
    eventsLoadingMore,
    eventsPage,
    eventsTotal,
    handleMainScroll,
    handleOpenTask,
    heatLayout,
    heatMax,
    heatWeeks,
    heatmapGrid,
    heatmapLayoutW,
    isDark,
    loadHomeScreen,
    loadMoreEvents,
    loadMoreStatDetail,
    logicalTodayYmd,
    minDataYmd,
    onHeatCellPress,
    onStatCardPress,
    openAiInsights,
    openingTaskId,
    palette,
    refreshControl,
    reload,
    router,
    rowLabelW,
    screenW,
    selectedHeatCount,
    selectedHeatInRange,
    selectedHeatYmd,
    selectedStatCard,
    selectedStatKey,
    setAiInsightsOpen,
    setAiOpenTasks,
    setCellGap,
    setCellSize,
    setCounts,
    setDayEvents,
    setDayEventsLoading,
    setEvents,
    setEventsHasMore,
    setEventsLoading,
    setEventsLoadingMore,
    setEventsPage,
    setEventsTotal,
    setHeatMax,
    setHeatWeeks,
    setHeatmapGrid,
    setHeatmapLayoutW,
    setMinDataYmd,
    setOpeningTaskId,
    setRowLabelW,
    setSelectedHeatCount,
    setSelectedHeatInRange,
    setSelectedHeatYmd,
    setSelectedStatKey,
    setStatEvents,
    setStatEventsHasMore,
    setStatEventsTotal,
    setStatLoading,
    setStatLoadingMore,
    setStatPage,
    setStatTasks,
    setStatTasksHasMore,
    setStatTasksTotal,
    showClearSelection,
    statEvents,
    statEventsHasMore,
    statEventsTotal,
    statLoading,
    statLoadingMore,
    statPage,
    statTasks,
    statTasksHasMore,
    statTasksTotal,
    theme,
    wrapLoad,
  };
}
