/**
 * schedule-picker · 月历卡（1.G.3a）：月头 + 横滑分页 + 日格。纯展示（分页量宽/snap 内聚）。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  buildCalendarCells,
  getMonthInfo,
  isDateInLimit,
  MONTH_PAGE_CENTER_INDEX,
  MONTH_PAGE_SPAN,
  PICK_CAL_WEEK_STAGGER,
  PICK_RISE_MS,
  roundCalendarWidth,
  WEEK_LABELS,
  type CalendarCell,
  type DateLimit,
  type DateRange,
} from '@/hooks/tasks/schedule-picker-calendar-helpers';
import { schedulePickerCalendarStyles as styles } from '@/components/tasks/schedule-picker-calendar.styles';
import type { SchedulePickerTabMode } from '@/components/tasks/schedule-picker-date-chrome';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { getCalendarLunarLabel } from '@/lib/lunar-day-label';
import { MaterialIcons } from '@expo/vector-icons';
import * as React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

const PICK_CAL_WEEK_DURATION = TaskFoldMotion.habitCalFade;

export type SchedulePickerCalendarColors = {
  primary: string;
  onPrimary: string;
  text: string;
  textSecondary: string;
  primaryMuted: string;
  primaryRing: string;
};

export type SchedulePickerCalendarPaneProps = {
  foldCardBg: string;
  borderColor: string;
  pond: string;
  faint: string;
  serifFontFamily?: string;
  colors: SchedulePickerCalendarColors;
  today: Date;
  todayStart: Date;
  monthOffset: number;
  onMonthOffsetChange: (next: number | ((prev: number) => number)) => void;
  tab: SchedulePickerTabMode;
  selectedDate: Date | null;
  activeRange: DateRange | null;
  dateLimit: DateLimit | null;
  onDayPress: (year: number, month: number, day: number) => void;
  enterAnimate: boolean;
  holdEntrance: boolean;
  riseStaggerMs: number;
  bloomArmed: boolean;
  bloomMonthOffset: number | null;
};

export function SchedulePickerCalendarPane({
  foldCardBg,
  borderColor,
  pond,
  faint,
  serifFontFamily,
  colors,
  today,
  todayStart,
  monthOffset,
  onMonthOffsetChange,
  tab,
  selectedDate,
  activeRange,
  dateLimit,
  onDayPress,
  enterAnimate,
  holdEntrance,
  riseStaggerMs,
  bloomArmed,
  bloomMonthOffset,
}: SchedulePickerCalendarPaneProps) {
  const [calendarWidth, setCalendarWidth] = React.useState(0);
  const [pagerMountKey, setPagerMountKey] = React.useState(0);
  const [visibleMonthOffset, setVisibleMonthOffset] = React.useState(monthOffset);
  const pagerRef = React.useRef<FlatList<number>>(null);
  const pagerCurrentIndexRef = React.useRef(MONTH_PAGE_CENTER_INDEX);
  const pagerSettledRef = React.useRef(false);
  const calendarWidthRef = React.useRef(0);
  const pagerData = React.useMemo(
    () => Array.from({ length: MONTH_PAGE_SPAN }, (_, i) => i - MONTH_PAGE_CENTER_INDEX),
    [],
  );

  React.useEffect(() => {
    calendarWidthRef.current = calendarWidth;
  }, [calendarWidth]);

  const commitPagerIndex = React.useCallback(
    (nextIndex: number) => {
      if (!pagerSettledRef.current) return;
      const clamped = Math.max(0, Math.min(MONTH_PAGE_SPAN - 1, nextIndex));
      pagerCurrentIndexRef.current = clamped;
      const nextOffset = clamped - MONTH_PAGE_CENTER_INDEX;
      setVisibleMonthOffset(nextOffset);
      onMonthOffsetChange((prev) => (prev === nextOffset ? prev : nextOffset));
    },
    [onMonthOffsetChange],
  );

  const snapPagerToOffset = React.useCallback(
    (contentOffsetX: number, animatedScroll: boolean) => {
      if (!pagerSettledRef.current) return;
      const w = calendarWidthRef.current;
      if (w <= 0) return;
      const nextIndex = Math.round(contentOffsetX / w);
      const targetOffset = nextIndex * w;
      if (Math.abs(contentOffsetX - targetOffset) > 0.5) {
        pagerRef.current?.scrollToOffset({ offset: targetOffset, animated: animatedScroll });
      }
      commitPagerIndex(nextIndex);
    },
    [commitPagerIndex],
  );

  const scrollPagerToMonthOffset = React.useCallback((offset: number, animated: boolean) => {
    const w = calendarWidthRef.current;
    if (w <= 0) return;
    const nextIndex = offset + MONTH_PAGE_CENTER_INDEX;
    pagerCurrentIndexRef.current = nextIndex;
    pagerRef.current?.scrollToOffset({ offset: nextIndex * w, animated });
  }, []);

  const onPagerContainerLayout = React.useCallback(
    (e: { nativeEvent: { layout: { width: number } } }) => {
      const width = roundCalendarWidth(e.nativeEvent.layout.width);
      if (width <= 0) return;
      const prev = calendarWidthRef.current;
      if (Math.abs(prev - width) < 0.5) return;
      pagerSettledRef.current = false;
      calendarWidthRef.current = width;
      setCalendarWidth(width);
      setPagerMountKey((k) => k + 1);
    },
    [],
  );

  const onPagerListLoad = React.useCallback(() => {
    if (pagerSettledRef.current) return;
    const w = calendarWidthRef.current;
    if (w <= 0) return;
    const targetIndex = MONTH_PAGE_CENTER_INDEX + monthOffset;
    pagerCurrentIndexRef.current = targetIndex;
    requestAnimationFrame(() => {
      pagerRef.current?.scrollToOffset({ offset: targetIndex * w, animated: false });
      requestAnimationFrame(() => {
        pagerSettledRef.current = true;
        setVisibleMonthOffset(monthOffset);
      });
    });
  }, [monthOffset]);

  /** 外部换月（快捷芯片 / 选日）：同步标题并滚到对应页 */
  React.useEffect(() => {
    setVisibleMonthOffset(monthOffset);
    if (!pagerSettledRef.current || calendarWidth <= 0) return;
    const expectedIndex = monthOffset + MONTH_PAGE_CENTER_INDEX;
    if (expectedIndex === pagerCurrentIndexRef.current) return;
    scrollPagerToMonthOffset(monthOffset, true);
  }, [calendarWidth, monthOffset, scrollPagerToMonthOffset]);

  const visibleMonthDate = React.useMemo(
    () => new Date(today.getFullYear(), today.getMonth() + visibleMonthOffset, 1),
    [today, visibleMonthOffset],
  );
  const visibleMonthInfo = React.useMemo(
    () => getMonthInfo(visibleMonthDate.getFullYear(), visibleMonthDate.getMonth()),
    [visibleMonthDate],
  );
  const visibleMonthTitle = `${visibleMonthInfo.year}年${visibleMonthInfo.month + 1}月`;

  return (
    <View style={[styles.minical, { backgroundColor: foldCardBg, borderColor }]}>
      <FoldRiseIn
        animate={enterAnimate}
        index={2}
        duration={PICK_RISE_MS}
        staggerMs={riseStaggerMs}
        fromY={8}
        fromScale={0.98}
        holdHidden={holdEntrance}>
        <View style={styles.calendarHead}>
          <Text style={[styles.monthTitle, { color: pond, fontFamily: serifFontFamily }]}>
            {visibleMonthTitle}
          </Text>
          <View style={styles.monthActions}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => onMonthOffsetChange((prev) => prev - 1)}>
              <MaterialIcons name="chevron-left" size={20} color={faint} />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => onMonthOffsetChange((prev) => prev + 1)}>
              <MaterialIcons name="chevron-right" size={20} color={faint} />
            </Pressable>
          </View>
        </View>
      </FoldRiseIn>

      <View style={styles.pagerClip} onLayout={onPagerContainerLayout}>
        {calendarWidth > 0 ? (
          <FlatList
            key={`schedule-cal-pager-${pagerMountKey}-${calendarWidth}`}
            ref={pagerRef}
            data={pagerData}
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            decelerationRate="fast"
            bounces={false}
            overScrollMode="never"
            snapToInterval={calendarWidth}
            snapToAlignment="start"
            disableIntervalMomentum
            initialScrollIndex={MONTH_PAGE_CENTER_INDEX}
            contentOffset={{ x: MONTH_PAGE_CENTER_INDEX * calendarWidth, y: 0 }}
            getItemLayout={(_, index) => ({
              length: calendarWidth,
              offset: calendarWidth * index,
              index,
            })}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(offset) => `month-${offset}`}
            style={{ width: calendarWidth }}
            windowSize={5}
            maxToRenderPerBatch={3}
            initialNumToRender={3}
            updateCellsBatchingPeriod={16}
            removeClippedSubviews={false}
            onLayout={onPagerListLoad}
            onScroll={(e) => {
              if (!pagerSettledRef.current) return;
              const w = calendarWidthRef.current;
              if (w <= 0) return;
              const rawIndex = e.nativeEvent.contentOffset.x / w;
              const previewOffset = Math.round(rawIndex) - MONTH_PAGE_CENTER_INDEX;
              setVisibleMonthOffset((prev) => (prev === previewOffset ? prev : previewOffset));
            }}
            scrollEventThrottle={16}
            onScrollEndDrag={(e) => {
              if (!pagerSettledRef.current) return;
              const velocityX = e.nativeEvent.velocity?.x ?? 0;
              if (Math.abs(velocityX) > 0.2) return;
              snapPagerToOffset(e.nativeEvent.contentOffset.x, true);
            }}
            onMomentumScrollEnd={(e) => {
              if (!pagerSettledRef.current) return;
              snapPagerToOffset(e.nativeEvent.contentOffset.x, false);
            }}
            onScrollToIndexFailed={(info) => {
              const w = calendarWidthRef.current;
              if (w <= 0) return;
              requestAnimationFrame(() => {
                pagerRef.current?.scrollToOffset({ offset: info.index * w, animated: false });
                requestAnimationFrame(() => {
                  pagerSettledRef.current = true;
                });
              });
            }}
            contentContainerStyle={styles.calendarPager}
            renderItem={({ item: offset }) => {
              const monthDate = new Date(today.getFullYear(), today.getMonth() + offset, 1);
              const currentMonthInfo = getMonthInfo(monthDate.getFullYear(), monthDate.getMonth());
              const prevMonthInfo = getMonthInfo(monthDate.getFullYear(), monthDate.getMonth() - 1);
              const nextMonthInfo = getMonthInfo(monthDate.getFullYear(), monthDate.getMonth() + 1);
              const days = buildCalendarCells(currentMonthInfo, prevMonthInfo, nextMonthInfo);
              const weeks: CalendarCell[][] = [];
              for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
              const isEntranceMonth = bloomMonthOffset != null && offset === bloomMonthOffset;
              const calBloomHold = holdEntrance && enterAnimate && isEntranceMonth;
              const calBloomPlay = enterAnimate && isEntranceMonth && bloomArmed;

              return (
                <View style={[styles.calendarPage, { width: calendarWidth }]}>
                  <FoldRiseIn
                    animate={calBloomPlay}
                    index={0}
                    delayMs={0}
                    duration={PICK_CAL_WEEK_DURATION}
                    staggerMs={0}
                    fromY={4}
                    holdHidden={calBloomHold}>
                    <View style={styles.weekRow}>
                      {WEEK_LABELS.map((w) => (
                        <Text key={w} style={[styles.weekText, { color: colors.textSecondary }]}>
                          {w}
                        </Text>
                      ))}
                    </View>
                  </FoldRiseIn>

                  <View style={styles.grid}>
                    {weeks.map((week, weekIndex) => (
                      <FoldRiseIn
                        key={`week-${currentMonthInfo.year}-${currentMonthInfo.month}-${weekIndex}`}
                        animate={calBloomPlay}
                        index={weekIndex}
                        delayMs={28}
                        duration={PICK_CAL_WEEK_DURATION}
                        staggerMs={PICK_CAL_WEEK_STAGGER}
                        fromY={12}
                        fromScale={0.96}
                        holdHidden={calBloomHold}
                        style={styles.calWeekRise}>
                        <View style={styles.calWeekInner}>
                          {week.map((cell, dayIndex) => {
                            const index = weekIndex * 7 + dayIndex;
                            const day = cell.day;
                            const lunar = getCalendarLunarLabel(cell.year, cell.month + 1, day);
                            const cellDate = new Date(cell.year, cell.month, day);
                            const isPastDate =
                              cell.inCurrentMonth && cellDate.getTime() < todayStart.getTime();
                            const isOutOfLimit =
                              cell.inCurrentMonth && !isDateInLimit(cellDate, dateLimit);
                            const isSelected =
                              cell.inCurrentMonth &&
                              tab === 'date' &&
                              selectedDate !== null &&
                              selectedDate.getFullYear() === cellDate.getFullYear() &&
                              selectedDate.getMonth() === cellDate.getMonth() &&
                              selectedDate.getDate() === cellDate.getDate();
                            const isToday =
                              cell.inCurrentMonth &&
                              todayStart.getFullYear() === cellDate.getFullYear() &&
                              todayStart.getMonth() === cellDate.getMonth() &&
                              todayStart.getDate() === cellDate.getDate();
                            const inRange =
                              !!activeRange &&
                              cell.inCurrentMonth &&
                              cellDate >= activeRange.start &&
                              cellDate <= activeRange.end;
                            const start =
                              !!activeRange &&
                              cell.inCurrentMonth &&
                              cellDate.getFullYear() === activeRange.start.getFullYear() &&
                              cellDate.getMonth() === activeRange.start.getMonth() &&
                              cellDate.getDate() === activeRange.start.getDate();
                            const end =
                              !!activeRange &&
                              cell.inCurrentMonth &&
                              cellDate.getFullYear() === activeRange.end.getFullYear() &&
                              cellDate.getMonth() === activeRange.end.getMonth() &&
                              cellDate.getDate() === activeRange.end.getDate();
                            const weekDayIndex = index % 7;
                            const isRangeStartOrEnd = start || end;
                            const showRangeLine = inRange && !isRangeStartOrEnd;

                            return (
                              <Pressable
                                key={cell.key}
                                onPress={() =>
                                  cell.inCurrentMonth &&
                                  !isPastDate &&
                                  !isOutOfLimit &&
                                  onDayPress(
                                    currentMonthInfo.year,
                                    currentMonthInfo.month,
                                    day,
                                  )
                                }
                                style={styles.dayCell}>
                                {cell.inCurrentMonth ? (
                                  <View style={styles.rangeWrap}>
                                    {inRange && weekDayIndex !== 0 ? (
                                      <View
                                        style={[
                                          styles.rangeLeftFill,
                                          { backgroundColor: colors.primaryMuted },
                                        ]}
                                      />
                                    ) : null}
                                    {inRange && weekDayIndex !== 6 ? (
                                      <View
                                        style={[
                                          styles.rangeRightFill,
                                          { backgroundColor: colors.primaryMuted },
                                        ]}
                                      />
                                    ) : null}

                                    {showRangeLine ? (
                                      <View
                                        style={[
                                          styles.dayCircle,
                                          styles.rangeMiddleCircle,
                                          { backgroundColor: colors.primaryMuted },
                                        ]}>
                                        <Text style={[styles.dayNum, { color: colors.primary }]}>
                                          {day}
                                        </Text>
                                        <Text style={[styles.dayLunar, { color: colors.primary }]}>
                                          {lunar}
                                        </Text>
                                      </View>
                                    ) : (
                                      <View
                                        style={[
                                          styles.dayCircle,
                                          isSelected && { backgroundColor: colors.primary },
                                          isToday &&
                                            !isSelected && { backgroundColor: colors.primaryMuted },
                                          isRangeStartOrEnd && { backgroundColor: colors.primary },
                                          inRange &&
                                            !isRangeStartOrEnd && {
                                              backgroundColor: colors.primaryMuted,
                                            },
                                          isRangeStartOrEnd && styles.rangeEndpoint,
                                          isToday &&
                                            !isSelected &&
                                            !isRangeStartOrEnd && [
                                              styles.todayCircle,
                                              { borderColor: colors.primaryRing },
                                            ],
                                          isPastDate && styles.pastDayCircle,
                                          isOutOfLimit && styles.pastDayCircle,
                                        ]}>
                                        <Text
                                          style={[
                                            styles.dayNum,
                                            {
                                              color:
                                                isSelected || isRangeStartOrEnd
                                                  ? colors.onPrimary
                                                  : isToday
                                                    ? colors.primary
                                                    : colors.text,
                                            },
                                            isPastDate && styles.pastDayText,
                                            isOutOfLimit && styles.pastDayText,
                                          ]}>
                                          {day}
                                        </Text>
                                        <Text
                                          style={[
                                            styles.dayLunar,
                                            {
                                              color:
                                                isSelected || isRangeStartOrEnd
                                                  ? colors.onPrimary
                                                  : isToday
                                                    ? colors.primary
                                                    : colors.textSecondary,
                                            },
                                            isPastDate && styles.pastDayText,
                                            isOutOfLimit && styles.pastDayText,
                                          ]}>
                                          {lunar}
                                        </Text>
                                      </View>
                                    )}
                                  </View>
                                ) : (
                                  <View style={[styles.dayCircle, styles.outOfMonthCircle]}>
                                    <Text
                                      style={[
                                        styles.dayNum,
                                        { color: colors.textSecondary, opacity: 0.4 },
                                      ]}>
                                      {day}
                                    </Text>
                                    <Text
                                      style={[
                                        styles.dayLunar,
                                        { color: colors.textSecondary, opacity: 0.35 },
                                      ]}>
                                      {lunar}
                                    </Text>
                                  </View>
                                )}
                              </Pressable>
                            );
                          })}
                        </View>
                      </FoldRiseIn>
                    ))}
                  </View>
                </View>
              );
            }}
          />
        ) : (
          <View style={{ minHeight: 220 }} />
        )}
      </View>
    </View>
  );
}
