/**
 * TasksOverviewScreenView 纯展示（2.G.8）。
 */
// @ts-nocheck
import { AiTasksOverviewInsightsSheet } from '@/components/tasks/ai-tasks-overview-insights-sheet';
import { TasksOverviewHeader } from '@/components/tasks/tasks-overview-header';
import { STAT_CARDS, TasksOverviewStatCards } from '@/components/tasks/tasks-overview-stat-cards';
import { computeHeatLayout, TasksOverviewHeatmap } from '@/components/tasks/tasks-overview-heatmap';
import { TasksOverviewHistoryPane } from '@/components/tasks/tasks-overview-history';
import type { TasksOverviewPalette } from '@/components/tasks/tasks-overview-styles';
import { Colors } from '@/constants/theme';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { loadOverviewTasksForInsights, loadTasksOverview, type FetchTasksOverviewOpts, type TasksOverviewInsightCounts, type TasksOverviewStatKey } from '@/hooks/tasks/tasks-overview-entity-writes';
import type { TaskAiTaskSummary } from '@/lib/ai-api-client';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { TaskExecutionEventWithTitle } from '@/lib/repositories/tasks/task-execution-events';
import { openTaskById } from '@/hooks/bridges/open-task-by-id';
import { addDaysToYmd } from '@/lib/date';
import { buildTaskAiSummaries } from '@/hooks/bridges/task-ai-context';
import { buildGlobalTaskHeatmapGrid, heatmapGridDayRange, type HeatmapCell } from '@/lib/tasks/tasks-global-heatmap';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { Dimensions, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { TasksOverviewScreenModel } from '@/hooks/tasks/use-tasks-overview-screen';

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

export function TasksOverviewScreenView(model: TasksOverviewScreenModel) {
  const {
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
  } = model;



  return (
<SafeAreaView style={[tasksScreenStyles.container, {
  backgroundColor: bg
}]} edges={['top']}>
      <TasksOverviewHeader palette={palette} onBack={() => router.back()} onOpenInsights={() => void openAiInsights()} />

      <ScrollView refreshControl={refreshControl} contentContainerStyle={[tasksScreenStyles.content, {
    paddingBottom: 32
  }]} showsVerticalScrollIndicator={false} onScroll={handleMainScroll} scrollEventThrottle={16}>
        <Text style={[tasksScreenStyles.hint, {
      color: palette.outline
    }]}>
          仅统计任务页顶部「待办」中的独立项，不含「任务列表」四象限内的项目/子任务。点击「重复待办」可查看所有设置了重复规则的项（如每周日）。数据优先从服务端加载，离线时回退本地库。点击概况卡片或热力图格子，在下方「执行历史」查看明细；再次点击可取消选中。
        </Text>

        <TasksOverviewStatCards palette={palette} counts={counts} selectedStatKey={selectedStatKey} onCardPress={onStatCardPress} />

        <TasksOverviewHeatmap palette={palette} heatmapGrid={heatmapGrid} heatMax={heatMax} cell={cellSize} gap={cellGap} rowLabelWidth={rowLabelW} selectedHeatYmd={selectedHeatYmd} onCellPress={onHeatCellPress} heatWeeks={heatWeeks} minDataYmd={minDataYmd} onLayoutWidth={w => {
      if (Math.abs(w - heatmapLayoutW) > 1) setHeatmapLayoutW(w);
    }} />

        <TasksOverviewHistoryPane palette={palette} counts={counts} selectedStatKey={selectedStatKey} selectedStatCard={selectedStatCard} statLoading={statLoading} statTasks={statTasks} statTasksTotal={statTasksTotal} statTasksHasMore={statTasksHasMore} statLoadingMore={statLoadingMore} statEvents={statEvents} statEventsTotal={statEventsTotal} statEventsHasMore={statEventsHasMore} selectedHeatYmd={selectedHeatYmd} selectedHeatCount={selectedHeatCount} selectedHeatInRange={selectedHeatInRange} dayEvents={dayEvents} dayEventsLoading={dayEventsLoading} events={events} eventsTotal={eventsTotal} eventsHasMore={eventsHasMore} eventsLoading={eventsLoading} eventsLoadingMore={eventsLoadingMore} openingTaskId={openingTaskId} onOpenTask={handleOpenTask} showClearSelection={showClearSelection} onClearSelection={clearListSelection} />
      </ScrollView>

      <AiTasksOverviewInsightsSheet visible={aiInsightsOpen} onClose={() => setAiInsightsOpen(false)} todayYmd={logicalTodayYmd} insightCounts={counts ? {
    open: counts.open,
    doneOrCancelled: counts.doneOrCancelled,
    totalActive: counts.totalActive,
    recurring: counts.recurring,
    completedEvents: counts.completedEvents,
    reopenedEvents: counts.reopenedEvents
  } : undefined} completionCounts7d={completionCounts7d} completionCounts14d={completionCounts14d} reopenCount={counts?.reopenedEvents} openTasks={aiOpenTasks} onOpenTask={taskId => {
    setAiInsightsOpen(false);
    void handleOpenTask(taskId);
  }} />
    </SafeAreaView>
  );
}
