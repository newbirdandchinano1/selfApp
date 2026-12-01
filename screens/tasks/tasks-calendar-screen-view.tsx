/**
 * TasksCalendarScreenView 纯展示（2.G.8）。
 */
// @ts-nocheck
/**
 * 任务日历 — 对齐设计稿 shot 09 / motion 09
 * 换月横移 · 点日展开 · 圆点语义色（蛙/办/习/项）
 * 1.G.5：UI 下沉 components/tasks/tasks-calendar-*；isHabitDayGoalMet 经门面
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { TasksCalendarDayDetailBody } from '@/components/tasks/tasks-calendar-day-detail';
import { addMonths, formatWeekday, monthStart } from '@/hooks/tasks/tasks-calendar-helpers';
import { TasksCalendarMonthOverview } from '@/components/tasks/tasks-calendar-month-overview';
import { TasksCalendarMonthPage } from '@/components/tasks/tasks-calendar-month-page';
import { TASKS_CALENDAR_DOT, tasksCalendarStyles as calStyles } from '@/components/tasks/tasks-calendar.styles';
import { ScreenHeader, ScreenHeaderIconAction } from '@/components/ui';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync } from '@/hooks/use-page-api-sync';
import { useTasksCalendarSummaries } from '@/hooks/use-tasks-calendar-summaries';
import { formatYmd } from '@/lib/date';
import { emptyCalendarDay } from '@/hooks/bridges/tasks-calendar-data';
import { refreshYmdFocusAfterLogicalDayChange } from '@/hooks/bridges/tasks-logical-day';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Animated, FlatList, PixelRatio, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { TasksCalendarScreenModel } from '@/hooks/tasks/use-tasks-calendar-screen';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const MONTH_PAGE_SPAN = 121;
const MONTH_PAGE_CENTER_INDEX = Math.floor(MONTH_PAGE_SPAN / 2);
const PAGE_RISE_MS = 520;
const PAGE_STAGGER_MS = 42;
function roundCalendarWidth(width: number): number {
  return PixelRatio.roundToNearestPixel(width);
}
const PAGE_API_KEY = 'tasks-calendar';

export function TasksCalendarScreenView(model: TasksCalendarScreenModel) {
  const {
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
  } = model;

  return (
<SafeAreaView style={[calStyles.safe, {
  backgroundColor: tf.paper
}]} edges={['left', 'right']}>
      <ScreenHeader title="任务日历" subtitle={headerSub} onBack={() => router.back()} right={<ScreenHeaderIconAction icon="my-location" accessibilityLabel="回到今天" onPress={goToday} />} style={{
    backgroundColor: isDark ? colors.headerScrim : tf.paper,
    borderBottomColor: tf.line
  }} />

      <ScrollView refreshControl={refreshControl} contentContainerStyle={calStyles.scroll} showsVerticalScrollIndicator={false} nestedScrollEnabled>
        <FoldRiseIn animate={pageEnterAnimate} index={0} fromY={riseFromY} duration={riseDuration} staggerMs={riseStagger} holdHidden={pageEnterAnimate}>
          <View style={[calStyles.card, {
        backgroundColor: isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.92)',
        borderColor: tf.line2
      }]}>
            <View style={calStyles.calhead}>
              <Animated.View style={{
            opacity: monthTitleOpacity,
            flexDirection: 'row',
            alignItems: 'baseline',
            gap: 7
          }}>
                <Text style={[calStyles.calMonth, {
              color: tf.pond,
              fontFamily: fonts.serif
            }]}>
                  {headerMonth.getMonth() + 1}月
                </Text>
                <Text style={[calStyles.calYear, {
              color: tf.faint,
              fontFamily: fonts.mono
            }]}>
                  {headerMonth.getFullYear()}
                </Text>
              </Animated.View>
              <View style={calStyles.calNav}>
                <Pressable onPress={goPrevMonth} accessibilityLabel="上一月" style={({
              pressed
            }) => [calStyles.navBtn, {
              backgroundColor: '#F1EDE1',
              opacity: pressed ? 0.75 : 1
            }]}>
                  <MaterialIcons name="chevron-left" size={18} color="#77857A" />
                </Pressable>
                <Pressable onPress={goNextMonth} accessibilityLabel="下一月" style={({
              pressed
            }) => [calStyles.navBtn, {
              backgroundColor: '#F1EDE1',
              opacity: pressed ? 0.75 : 1
            }]}>
                  <MaterialIcons name="chevron-right" size={18} color="#77857A" />
                </Pressable>
              </View>
            </View>

            <View style={calStyles.pagerClip} onLayout={onPagerContainerLayout}>
              {calendarWidth > 0 ? <FlatList key={`tasks-cal-pager-${pagerMountKey}-${calendarWidth}`} ref={pagerRef} data={pagerData} horizontal nestedScrollEnabled directionalLockEnabled decelerationRate="fast" bounces={false} overScrollMode="never" snapToInterval={calendarWidth} snapToAlignment="start" disableIntervalMomentum showsHorizontalScrollIndicator={false} keyExtractor={offset => `tasks-cal-month-${offset}`} initialScrollIndex={MONTH_PAGE_CENTER_INDEX} contentOffset={{
            x: MONTH_PAGE_CENTER_INDEX * calendarWidth,
            y: 0
          }} extraData={pagerExtraData} style={{
            width: calendarWidth
          }} onLayout={onPagerListLoad} getItemLayout={(_, index) => ({
            length: calendarWidth,
            offset: calendarWidth * index,
            index
          })} windowSize={5} maxToRenderPerBatch={3} initialNumToRender={3} updateCellsBatchingPeriod={16} removeClippedSubviews={false} onScroll={e => {
            if (!pagerSettledRef.current) return;
            const w = calendarWidthRef.current;
            if (w <= 0) return;
            const rawIndex = e.nativeEvent.contentOffset.x / w;
            const previewOffset = Math.round(rawIndex) - MONTH_PAGE_CENTER_INDEX;
            setVisibleMonthOffset(prev => prev === previewOffset ? prev : previewOffset);
          }} scrollEventThrottle={16} onScrollEndDrag={e => {
            if (!pagerSettledRef.current) return;
            const velocityX = e.nativeEvent.velocity?.x ?? 0;
            if (Math.abs(velocityX) > 0.2) return;
            snapPagerToOffset(e.nativeEvent.contentOffset.x, true);
          }} onMomentumScrollEnd={e => {
            if (!pagerSettledRef.current) return;
            snapPagerToOffset(e.nativeEvent.contentOffset.x, false);
          }} onScrollToIndexFailed={info => {
            const w = calendarWidthRef.current;
            if (w <= 0) return;
            requestAnimationFrame(() => {
              pagerRef.current?.scrollToOffset({
                offset: info.index * w,
                animated: false
              });
              requestAnimationFrame(() => {
                pagerSettledRef.current = true;
              });
            });
          }} renderItem={({
            item: offset
          }) => {
            const {
              grid: monthGridPage,
              loading: monthLoading
            } = getMonthPageData(offset);
            return <TasksCalendarMonthPage key={`tasks-cal-page-${offset}`} offset={offset} todayMonthStart={todayMonthStart} logicalTodayYmd={logicalTodayYmd || formatYmd(today)} pageWidth={calendarWidth} selectedYmd={selectedYmd} onSelectDate={selectDate} grid={monthGridPage} loading={monthLoading} />;
          }} /> : <View style={{
            minHeight: 160,
            alignItems: 'center',
            justifyContent: 'center'
          }}>
                  <ActivityIndicator color={tf.frog} />
                </View>}
            </View>

            <View style={calStyles.callegend}>
              <View style={calStyles.legendItem}>
                <View style={[calStyles.legendDot, {
              backgroundColor: TASKS_CALENDAR_DOT.frog
            }]} />
                <Text style={calStyles.legendText}>青蛙</Text>
              </View>
              <View style={calStyles.legendItem}>
                <View style={[calStyles.legendDot, {
              backgroundColor: TASKS_CALENDAR_DOT.todo
            }]} />
                <Text style={calStyles.legendText}>待办</Text>
              </View>
              <View style={calStyles.legendItem}>
                <View style={[calStyles.legendDot, {
              backgroundColor: TASKS_CALENDAR_DOT.habit
            }]} />
                <Text style={calStyles.legendText}>习惯</Text>
              </View>
              <View style={calStyles.legendItem}>
                <View style={[calStyles.legendDot, {
              backgroundColor: TASKS_CALENDAR_DOT.project
            }]} />
                <Text style={calStyles.legendText}>项目</Text>
              </View>
              <Text style={[calStyles.legendHint, {
            marginLeft: 'auto'
          }]}>横滑换月 →</Text>
            </View>
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={pageEnterAnimate} index={1} fromY={riseFromY} duration={riseDuration} staggerMs={riseStagger} holdHidden={pageEnterAnimate}>
          <View style={[calStyles.daydetail, {
        borderTopColor: 'rgba(216,205,187,0.62)',
        backgroundColor: isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.72)',
        borderColor: tf.line2
      }]}>
            {detailLoading && !selectedSummary ? <ActivityIndicator color={tf.frog} style={{
          marginVertical: 24
        }} /> : <Animated.View style={{
          opacity: detailH
        }} key={`detail-${detailEntranceKey}`}>
                <TasksCalendarDayDetailBody summary={summary} selectedDate={selectedDate} logicalTodayYmd={logicalTodayYmd} riseAnimate={fullMotion && detailEntranceKey > 0} riseDuration={fullMotion ? 320 : 120} riseStagger={fullMotion ? 36 : 0} riseFromY={fullMotion ? 8 : 0} />
              </Animated.View>}
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={pageEnterAnimate} index={2} fromY={riseFromY} duration={riseDuration} staggerMs={riseStagger} holdHidden={pageEnterAnimate}>
          <TasksCalendarMonthOverview monthLabel={`${visibleMonth.getMonth() + 1}月`} daysInMonth={monthStats.daysInMonth} frogDone={monthStats.frogDone} todoDays={monthStats.todoDays} habitRate={monthStats.habitRate} bars={monthStats.bars} barKeyPrefix={`bar-${visibleMonth.getFullYear()}-${visibleMonth.getMonth()}`} pageEnterAnimate={pageEnterAnimate} fullMotion={fullMotion} pond={tf.pond} faint={tf.faint} ink2={tf.ink2} sun={tf.sun} lily={tf.lily} monoFont={fonts.mono} cardStyle={{
        backgroundColor: isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.92)',
        borderColor: tf.line2
      }} />
        </FoldRiseIn>
      </ScrollView>
    </SafeAreaView>
  );
}
