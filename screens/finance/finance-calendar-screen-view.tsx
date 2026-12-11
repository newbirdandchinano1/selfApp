/**
 * finance-calendar 纯展示（2.G.4）。数据与回调来自 useFinanceCalendarScreen。
 */
// @ts-nocheck
import {
  FoldRiseIn,
  FOLD_MOTION_EASE,
  FOLD_MOTION_SPRING,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { Layout, Spacing } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { formatYmd } from '@/lib/date';
import {
  loadFinanceDailySummaries,
  loadFinanceTransactionsRange,
} from '@/hooks/finance/finance-calendar-entity-writes';
import { runPageApiLoad } from '@/hooks/bridges/page-api-session';
import type { FinanceDailySummaryRow, FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import { refreshYmdFocusAfterLogicalDayChange } from '@/hooks/bridges/tasks-logical-day';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type DayCell = {
  key: string;
  date: Date;
  inCurrentMonth: boolean;
  income: number;
  expense: number;
  net: number;
};

type Txn = {
  id: string;
  title: string;
  meta: string;
  displayAmount: number;
  transactionType: FinanceTransactionRow['transaction_type'];
  insight?: string;
};

const weekTitles = ['一', '二', '三', '四', '五', '六', '日'];
const weekdayCn = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const MONTH_PAGE_SPAN = 481;
const MONTH_PAGE_CENTER_INDEX = Math.floor(MONTH_PAGE_SPAN / 2);

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, delta: number) {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

function getMonthDiff(from: Date, to: Date) {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function buildCalendarCells(targetMonth: Date, dailyMap: Map<string, FinanceDailySummaryRow>): DayCell[] {
  const firstDay = monthStart(targetMonth);
  const mondayStartOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - mondayStartOffset);

  return Array.from({ length: 42 }).map((_, idx) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + idx);
    const ymd = formatYmd(d);
    const row = dailyMap.get(ymd);
    return {
      key: ymd,
      date: d,
      inCurrentMonth: d.getMonth() === targetMonth.getMonth(),
      income: row?.income ?? 0,
      expense: row?.expense ?? 0,
      net: row?.net ?? 0,
    };
  });
}

function formatTimeHHmm(happenedAt: string) {
  const t = happenedAt.slice(11, 16);
  return /\d{2}:\d{2}/.test(t) ? t : '--:--';
}

function getTxnDisplayAmount(row: FinanceTransactionRow): number {
  const absAmount = Math.abs(row.amount);
  if (row.transaction_type === 'income') return absAmount;
  if (row.transaction_type === 'expense') return -absAmount;
  if (row.transaction_type === 'transfer') {
    try {
      if (row.extra_data) {
        const raw = JSON.parse(row.extra_data) as unknown;
        if (raw && typeof raw === 'object') {
          const leg = (raw as Record<string, unknown>).transfer_leg;
          if (leg === 'out') return -absAmount;
          if (leg === 'in') return absAmount;
        }
      }
    } catch {
      // ignore
    }
    return 0;
  }
  return row.amount;
}

function txnFlowLabel(type: FinanceTransactionRow['transaction_type']) {
  if (type === 'income') return '收入';
  if (type === 'expense') return '支出';
  if (type === 'transfer') return '转账';
  return '流水';
}

function txnToUi(row: FinanceTransactionRow): Txn {
  const trimmed = row.ai_comment?.trim();
  return {
    id: row.id,
    title: row.name,
    meta: `${txnFlowLabel(row.transaction_type)} · ${formatTimeHHmm(row.happened_at)}`,
    displayAmount: getTxnDisplayAmount(row),
    transactionType: row.transaction_type,
    insight: trimmed ? trimmed : undefined,
  };
}

function formatMoney(amount: number) {
  return `¥${Math.abs(amount).toLocaleString('zh-CN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

function formatSignedMoney(amount: number) {
  if (!Number.isFinite(amount) || Math.abs(amount) < 0.005) return '¥0.00';
  const sign = amount > 0 ? '+' : '−';
  return `${sign}¥${Math.abs(amount).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function ledgerInitial(name: string) {
  const t = name.trim();
  if (!t) return '记';
  return t.slice(0, 1);
}

/** 选中日格涟漪环：1.8s scale .92→1.12 + 透明度衰减，对齐设计稿 calRipple */
function CalDayRipple({ active, color }: { active: boolean; color: string }) {
  const { animate } = useFoldMotionGate();
  const progress = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (!active || !animate) {
      progress.stopAnimation();
      progress.setValue(0);
      return;
    }
    progress.setValue(0);
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [active, animate, progress]);

  if (!active || !animate) return null;

  const scale = progress.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.92, 1.08, 1.12],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.8, 0.25, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.calRipple,
        {
          borderColor: color,
          opacity,
          transform: [{ scale }],
        },
      ]}
    />
  );
}

const FinanceMonthPage = React.memo(function FinanceMonthPage(props: {
  offset: number;
  todayMonthStart: Date;
  today: Date;
  calendarWidth: number;
  dayCellH: number;
  selectedDate: Date | null;
  setSelectedDate: (d: Date) => void;
  setSheetSnap: (v: 'half' | 'full') => void;
  setSheetVisible: (v: boolean) => void;
  calendarRefreshKey: number;
  reportStats: boolean;
  onMonthStats: (stats: { income: number; expense: number; net: number; daysWithTxn: number; rhythm: number[] }) => void;
  pine: string;
  ink: string;
  muted: string;
  faint: string;
  line: string;
  card: string;
  incomeDot: string;
  expenseDot: string;
  isDark: boolean;
  monoFont?: string;
}) {
  const {
    offset,
    todayMonthStart,
    today,
    calendarWidth,
    dayCellH,
    selectedDate,
    setSelectedDate,
    setSheetSnap,
    setSheetVisible,
    calendarRefreshKey,
    reportStats,
    onMonthStats,
    pine,
    ink,
    muted,
    faint,
    line,
    card,
    incomeDot,
    expenseDot,
    isDark,
    monoFont,
  } = props;

  const monthDate = React.useMemo(() => addMonths(todayMonthStart, offset), [offset, todayMonthStart]);
  const firstDay = React.useMemo(() => monthStart(monthDate), [monthDate]);
  const gridStart = React.useMemo(() => {
    const mondayStartOffset = (firstDay.getDay() + 6) % 7;
    const d = new Date(firstDay);
    d.setDate(firstDay.getDate() - mondayStartOffset);
    return startOfDay(d);
  }, [firstDay]);
  const gridEnd = React.useMemo(() => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + 41);
    return startOfDay(d);
  }, [gridStart]);

  const [dailyMap, setDailyMap] = React.useState<Map<string, FinanceDailySummaryRow>>(() => new Map());

  React.useEffect(() => {
    let cancelled = false;
    void runPageApiLoad('finance-calendar', async () => {
      try {
        const { days: rows } = await loadFinanceDailySummaries({
          start: formatYmd(gridStart),
          end: formatYmd(gridEnd),
          serverFallback: true,
        });
        if (cancelled) return;
        const map = new Map<string, FinanceDailySummaryRow>();
        for (const r of rows) {
          const day = typeof r.day === 'string' ? r.day.slice(0, 10) : '';
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
          map.set(day, r);
        }
        setDailyMap(map);
      } catch {
        if (cancelled) return;
        setDailyMap(new Map());
      }
    });
    return () => {
      cancelled = true;
    };
  }, [gridEnd, gridStart, calendarRefreshKey]);

  const cells = React.useMemo(() => buildCalendarCells(monthDate, dailyMap), [dailyMap, monthDate]);

  React.useEffect(() => {
    if (!reportStats) return;
    let income = 0;
    let expense = 0;
    let daysWithTxn = 0;
    const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
    const rhythm: number[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const ymd = formatYmd(new Date(monthDate.getFullYear(), monthDate.getMonth(), day));
      const row = dailyMap.get(ymd);
      const inc = row?.income ?? 0;
      const exp = row?.expense ?? 0;
      income += inc;
      expense += exp;
      const flow = inc + exp;
      if (flow > 0) daysWithTxn += 1;
      rhythm.push(flow);
    }
    onMonthStats({ income, expense, net: income - expense, daysWithTxn, rhythm });
  }, [dailyMap, monthDate, onMonthStats, reportStats]);

  const cellW = Math.floor(calendarWidth / 7);

  return (
    <View style={[styles.calendarPage, { width: calendarWidth }]}>
      <View style={styles.calGrid}>
        {cells.map((item) => {
          const isToday = isSameDay(item.date, today);
          const isSel = selectedDate ? isSameDay(item.date, selectedDate) : false;
          const hasIncome = item.income > 0;
          const hasExpense = item.expense > 0;
          const hasData = hasIncome || hasExpense;
          const mutedDay = !item.inCurrentMonth;

          return (
            <Pressable
              key={item.key}
              onPress={() => {
                setSelectedDate(item.date);
                if (hasData || item.inCurrentMonth) {
                  setSheetSnap('half');
                  setSheetVisible(true);
                }
              }}
              style={[
                styles.calDay,
                {
                  width: cellW,
                  height: dayCellH,
                  backgroundColor: isSel
                    ? pine
                    : isToday
                      ? isDark
                        ? 'rgba(134,167,149,0.14)'
                        : '#F4F8F5'
                      : 'transparent',
                  borderColor: isSel ? pine : isToday ? (isDark ? line : '#C9D9CF') : 'transparent',
                  borderWidth: isToday || isSel ? 1 : 0,
                },
                isSel && styles.calDaySelShadow,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSel }}
              accessibilityLabel={`${item.date.getMonth() + 1}月${item.date.getDate()}日`}>
              {isSel ? <CalDayRipple active color="rgba(134,167,149,0.55)" /> : null}
              <Text
                style={[
                  styles.calDayNum,
                  {
                    color: isSel ? '#F7F0E0' : mutedDay ? faint : ink,
                    fontFamily: monoFont,
                    opacity: mutedDay && !isSel ? 0.55 : 1,
                  },
                ]}>
                {item.date.getDate()}
              </Text>
              <View style={styles.calDots}>
                {hasExpense ? (
                  <View
                    style={[
                      styles.calDot,
                      { backgroundColor: isSel ? '#F0B69F' : expenseDot },
                    ]}
                  />
                ) : null}
                {hasIncome ? (
                  <View
                    style={[
                      styles.calDot,
                      { backgroundColor: isSel ? '#A9D1B7' : incomeDot },
                    ]}
                  />
                ) : null}
                {!hasData ? <View style={styles.calDotSpacer} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

function RhythmBars({
  values,
  animate,
  barColor,
  trackColor,
}: {
  values: number[];
  animate: boolean;
  barColor: string;
  trackColor: string;
}) {
  const max = Math.max(1, ...values);
  const display = values.length > 0 ? values : Array.from({ length: 16 }, () => 0);

  return (
    <View style={styles.rhythmRow}>
      {display.map((v, i) => {
        const h = Math.max(8, Math.round((v / max) * 42));
        return (
          <RhythmBar
            key={`r-${i}`}
            height={h}
            index={i}
            animate={animate && v > 0}
            color={v > 0 ? barColor : trackColor}
          />
        );
      })}
    </View>
  );
}

function RhythmBar({
  height,
  index,
  animate,
  color,
}: {
  height: number;
  index: number;
  animate: boolean;
  color: string;
}) {
  const progress = React.useRef(new Animated.Value(animate ? 0 : 1)).current;

  React.useEffect(() => {
    if (!animate) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 580,
      delay: 70 + index * 35,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, index, progress]);

  const scaleY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.05, 1],
  });

  return (
    <View style={[styles.rhythmBarTrack, { height: 48 }]}>
      <Animated.View
        style={[
          styles.rhythmBar,
          {
            height,
            backgroundColor: color,
            opacity: progress,
            transform: [{ scaleY }],
          },
        ]}
      />
    </View>
  );
}
import { financeCalendarScreenStyles as styles } from '@/screens/finance/finance-calendar-screen.styles';

import type { FinanceCalendarScreenModel } from '@/hooks/finance/use-finance-calendar-screen';

export type FinanceCalendarScreenViewProps = FinanceCalendarScreenModel;

export function FinanceCalendarScreenView(m: FinanceCalendarScreenViewProps) {
  const {
    activeDate,
    activeTxns,
    animateSheetClosed,
    animateSheetTo,
    bg,
    calendarRefreshKey,
    calendarWidth,
    card,
    changePick,
    confirmPickDate,
    coverageTag,
    dayAiText,
    dayCellH,
    dayCounts,
    dayTotal,
    expense,
    expenseDot,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    halfOpenOffset,
    headerScrim,
    income,
    incomeDot,
    insets,
    isDark,
    isSelectedToday,
    line,
    logicalTodayYmd,
    monthOffset,
    monthStats,
    motionOn,
    onMonthStats,
    onOpenTxn,
    onPagerContainerLayout,
    onPagerListLoad,
    onPagerScroll,
    openPicker,
    pagerCurrentIndexRef,
    pagerData,
    pagerMountKey,
    pagerRef,
    panResponder,
    pickDay,
    pickMonth,
    pickYear,
    pickerVisible,
    pine,
    prevLogicalTodayYmdRef,
    refreshControl,
    reload,
    reloadDayTxns,
    router,
    scrimOpacity,
    selectedDate,
    setActiveTxns,
    setCalendarRefreshKey,
    setDayTotal,
    setMonthOffset,
    setMonthStats,
    setPickDay,
    setPickMonth,
    setPickYear,
    setPickerVisible,
    setSelectedDate,
    setSheetMounted,
    setSheetSnap,
    setSheetVisible,
    setVisibleMonthOffset,
    snapPagerToOffset,
    sheetHeadSub,
    sheetHeadTitle,
    sheetMaxHeight,
    sheetMounted,
    sheetSnap,
    sheetTitleDate,
    sheetTranslateY,
    sheetVisible,
    subtle,
    text,
    today,
    todayMonthStart,
    visibleMonth,
    visibleMonthOffset,
    windowHeight,
    windowWidth,
  } = m;

return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: bg }]} edges={['left', 'right']}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top, backgroundColor: headerScrim, borderBottomColor: line },
        ]}>
        <View style={styles.headerInner}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.foldIconBtn,
              { borderColor: line, backgroundColor: card },
              pressed && { opacity: 0.85, transform: [{ scale: 0.94 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="返回">
            <MaterialIcons name="arrow-back" size={16} color={ff.ink2} />
          </Pressable>
          <Pressable
            onPress={openPicker}
            style={styles.headerCenter}
            accessibilityRole="button"
            accessibilityLabel="选择日期">
            <Text style={[styles.headerTitle, { color: text, fontFamily: ffFonts.serif }]}>财务日历</Text>
            <Text style={[styles.headerSub, { color: subtle }]}>回看，不打扰</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/finance-stats')}
            style={({ pressed }) => [
              styles.pillBtn,
              {
                borderColor: ff.line2,
                backgroundColor: isDark ? ff.cardSoft : 'rgba(255,252,245,0.66)',
              },
              pressed && { opacity: 0.85 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="统计">
            <Text style={[styles.pillBtnText, { color: ff.ink2 }]}>统计</Text>
            <MaterialIcons name="chevron-right" size={14} color={ff.ink2} />
          </Pressable>
        </View>
      </View>

      <View style={styles.mainArea}>
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: sheetMounted ? sheetMaxHeight * 0.45 : 40 + insets.bottom,
              maxWidth: Layout.contentMaxWidth,
              alignSelf: 'center',
              width: '100%',
            },
          ]}
          showsVerticalScrollIndicator={false}>
          <FoldRiseIn animate={motionOn} index={0} fromY={11}>
            <View style={[styles.calWrap, { backgroundColor: card, borderColor: line }]}>
              <View style={styles.calTop}>
                <Pressable onPress={openPicker} hitSlop={8}>
                  <Text style={[styles.calTitle, { color: '#34463C', fontFamily: ffFonts.mono }]}>
                    {visibleMonth.getFullYear()} 年 {visibleMonth.getMonth() + 1} 月
                  </Text>
                </Pressable>
                <View style={styles.calNav}>
                  <Pressable
                    onPress={() => setMonthOffset((p) => p - 1)}
                    style={({ pressed }) => [
                      styles.calNavBtn,
                      {
                        backgroundColor: isDark ? ff.paper2 : '#F5F0E5',
                        borderColor: isDark ? line : '#E5DBC9',
                      },
                      pressed && { opacity: 0.75 },
                    ]}
                    accessibilityLabel="上个月">
                    <MaterialIcons name="chevron-left" size={18} color="#6B776F" />
                  </Pressable>
                  <Pressable
                    onPress={() => setMonthOffset((p) => p + 1)}
                    style={({ pressed }) => [
                      styles.calNavBtn,
                      {
                        backgroundColor: isDark ? ff.paper2 : '#F5F0E5',
                        borderColor: isDark ? line : '#E5DBC9',
                      },
                      pressed && { opacity: 0.75 },
                    ]}
                    accessibilityLabel="下个月">
                    <MaterialIcons name="chevron-right" size={18} color="#6B776F" />
                  </Pressable>
                </View>
              </View>

              <View style={styles.calWeek}>
                {weekTitles.map((w) => (
                  <Text
                    key={w}
                    style={[
                      styles.calWeekText,
                      {
                        color: faint,
                        width: calendarWidth > 0 ? Math.floor(calendarWidth / 7) : undefined,
                        flex: calendarWidth > 0 ? undefined : 1,
                      },
                    ]}>
                    {w}
                  </Text>
                ))}
              </View>

              <View style={styles.pagerClip} onLayout={onPagerContainerLayout}>
                {calendarWidth > 0 ? (
                  <FlatList
                    key={`finance-cal-pager-${pagerMountKey}-${calendarWidth}`}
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
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(offset) => `finance-month-${offset}`}
                    initialScrollIndex={MONTH_PAGE_CENTER_INDEX}
                    contentOffset={{
                      x: MONTH_PAGE_CENTER_INDEX * calendarWidth,
                      y: 0,
                    }}
                    style={{ width: calendarWidth }}
                    onLayout={onPagerListLoad}
                    getItemLayout={(_, index) => ({
                      length: calendarWidth,
                      offset: calendarWidth * index,
                      index,
                    })}
                    windowSize={5}
                    maxToRenderPerBatch={3}
                    initialNumToRender={3}
                    updateCellsBatchingPeriod={16}
                    removeClippedSubviews={false}
                    onScroll={(e) => {
                      onPagerScroll(e.nativeEvent.contentOffset.x);
                    }}
                    scrollEventThrottle={16}
                    onScrollEndDrag={(e) => {
                      const velocityX = e.nativeEvent.velocity?.x ?? 0;
                      if (Math.abs(velocityX) > 0.2) return;
                      snapPagerToOffset(e.nativeEvent.contentOffset.x, true);
                    }}
                    onMomentumScrollEnd={(e) => {
                      snapPagerToOffset(e.nativeEvent.contentOffset.x, false);
                    }}
                    onScrollToIndexFailed={(info) => {
                      requestAnimationFrame(() => {
                        pagerRef.current?.scrollToOffset({
                          offset: info.index * calendarWidth,
                          animated: false,
                        });
                      });
                    }}
                    renderItem={({ item: offset }) => (
                      <FinanceMonthPage
                        offset={offset}
                        todayMonthStart={todayMonthStart}
                        today={today}
                        calendarWidth={calendarWidth}
                        dayCellH={dayCellH}
                        selectedDate={selectedDate}
                        setSelectedDate={setSelectedDate}
                        setSheetSnap={setSheetSnap}
                        setSheetVisible={setSheetVisible}
                        calendarRefreshKey={calendarRefreshKey}
                        reportStats={offset === visibleMonthOffset}
                        onMonthStats={onMonthStats}
                        pine={pine}
                        ink={text}
                        muted={subtle}
                        faint={faint}
                        line={line}
                        card={card}
                        incomeDot={incomeDot}
                        expenseDot={expenseDot}
                        isDark={isDark}
                        monoFont={ffFonts.mono}
                      />
                    )}
                  />
                ) : (
                  <View style={{ height: dayCellH * 6 }} />
                )}
              </View>

              <View style={[styles.monthSummary, { borderTopColor: isDark ? line : '#ECE4D6' }]}>
                <View style={styles.ms}>
                  <Text style={[styles.msLabel, { color: faint }]}>本月收入</Text>
                  <Text style={[styles.msVal, { color: income, fontFamily: ffFonts.mono }]}>
                    {formatMoney(monthStats.income)}
                  </Text>
                </View>
                <View style={styles.ms}>
                  <Text style={[styles.msLabel, { color: faint }]}>本月支出</Text>
                  <Text style={[styles.msVal, { color: expense, fontFamily: ffFonts.mono }]}>
                    {formatMoney(monthStats.expense)}
                  </Text>
                </View>
                <View style={styles.ms}>
                  <Text style={[styles.msLabel, { color: faint }]}>结余</Text>
                  <Text style={[styles.msVal, { color: pine, fontFamily: ffFonts.mono }]}>
                    {formatMoney(monthStats.net)}
                  </Text>
                </View>
              </View>
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={1} fromY={11}>
            <View style={styles.sectionH}>
              <Text style={[styles.sectionHT, { color: subtle }]}>Month rhythm / 记账节奏</Text>
              <Text style={[styles.sectionHA, { color: faint }]}>已记 {monthStats.daysWithTxn} 天</Text>
            </View>
            <View style={[styles.rhythmCard, { backgroundColor: card, borderColor: line }]}>
              <RhythmBars
                values={monthStats.rhythm}
                animate={motionOn}
                barColor={isDark ? ff.sage : '#C9DDCF'}
                trackColor={isDark ? 'rgba(255,255,255,0.06)' : '#E9EFE8'}
              />
            </View>
          </FoldRiseIn>
        </ScrollView>
      </View>

      {sheetMounted ? (
        <>
          <Animated.View
            pointerEvents={sheetVisible ? 'auto' : 'none'}
            style={[styles.scrim, { opacity: scrimOpacity, backgroundColor: 'rgba(23,34,28,0.38)' }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={animateSheetClosed} accessibilityLabel="关闭" />
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetWrap,
              {
                transform: [{ translateY: sheetTranslateY }],
                paddingBottom: Math.max(16, insets.bottom),
              },
            ]}
            pointerEvents="box-none">
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: card,
                  borderColor: line,
                  height: sheetMaxHeight,
                },
              ]}>
              <View {...panResponder.panHandlers} style={styles.sheetDragZone}>
                <Pressable
                  onPress={() => {
                    const next = sheetSnap === 'half' ? 'full' : 'half';
                    setSheetSnap(next);
                    animateSheetTo(next === 'full' ? 0 : halfOpenOffset);
                  }}
                  style={styles.sheetHandleTap}>
                  <View style={[styles.sheetHandle, { backgroundColor: faint }]} />
                </Pressable>
              </View>

              <View style={styles.sheetHead}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.sheetTitle, { color: text, fontFamily: ffFonts.serif }]} numberOfLines={1}>
                    {sheetHeadTitle}
                  </Text>
                  <Text style={[styles.sheetSub, { color: subtle }]} numberOfLines={1}>
                    {sheetHeadSub}
                  </Text>
                </View>
                <Pressable
                  onPress={animateSheetClosed}
                  style={({ pressed }) => [
                    styles.sheetClose,
                    { borderColor: line, backgroundColor: isDark ? ff.paper2 : '#F7F2E7' },
                    pressed && { opacity: 0.8 },
                  ]}
                  accessibilityLabel="关闭弹层">
                  <MaterialIcons name="close" size={16} color={ff.ink2} />
                </Pressable>
              </View>

              <View style={[styles.dayTotal, { borderBottomColor: isDark ? line : '#ECE4D6' }]}>
                <View style={styles.dayTotalLeft}>
                  <Text style={[styles.dayTotalLab, { color: faint }]}>当日净额</Text>
                  <Text
                    style={[
                      styles.dayTotalVal,
                      {
                        color: dayTotal >= 0 ? pine : expense,
                        fontFamily: ffFonts.mono,
                      },
                    ]}>
                    {formatSignedMoney(dayTotal)}
                  </Text>
                </View>
                {coverageTag ? (
                  <View style={[styles.tagGreen, { backgroundColor: isDark ? ff.sage2 : '#E7EFE9' }]}>
                    <Text style={{ color: income, fontSize: 11, fontWeight: '700' }}>{coverageTag}</Text>
                  </View>
                ) : null}
              </View>

              <View
                style={[
                  styles.aiInsight,
                  {
                    backgroundColor: isDark ? ff.amber2 : '#F3EDE0',
                    borderColor: isDark ? line : '#E8D9BF',
                  },
                ]}>
                <MaterialIcons name="auto-awesome" size={14} color={ff.amberInk} style={{ marginTop: 1 }} />
                <Text style={[styles.aiInsightText, { color: isDark ? ff.ink2 : '#6D6658' }]}>
                  <Text style={{ fontWeight: '700', color: isDark ? text : '#514B40' }}>AI 洞察：</Text>
                  {dayAiText}
                </Text>
              </View>

              <ScrollView
                style={styles.sheetTxnScroll}
                contentContainerStyle={styles.sheetTxnScrollContent}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled>
                {activeTxns.length === 0 ? (
                  <Text style={[styles.emptyNote, { color: faint }]}>当日暂无流水</Text>
                ) : (
                  activeTxns.map((txn, i) => {
                    const amtColor =
                      txn.transactionType === 'income'
                        ? income
                        : txn.transactionType === 'expense'
                          ? expense
                          : subtle;
                    const icBg =
                      txn.transactionType === 'income'
                        ? isDark
                          ? 'rgba(106,160,131,0.22)'
                          : '#E7EFE9'
                        : txn.transactionType === 'expense'
                          ? isDark
                            ? 'rgba(198,106,76,0.2)'
                            : '#F4E4DC'
                          : isDark
                            ? 'rgba(255,255,255,0.08)'
                            : '#F0EBE0';
                    return (
                      <FoldRiseIn key={txn.id} animate={motionOn && sheetVisible} index={i} staggerMs={45} delayMs={60} fromY={8}>
                        <Pressable
                          onPress={() => onOpenTxn(txn.id)}
                          style={({ pressed }) => [
                            styles.ledgerRow,
                            i < activeTxns.length - 1
                              ? {
                                  borderBottomWidth: StyleSheet.hairlineWidth,
                                  borderBottomColor: isDark ? line : '#ECE4D6',
                                }
                              : null,
                            pressed && { opacity: 0.82 },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`编辑 ${txn.title}`}>
                          <View style={[styles.ledgerIc, { backgroundColor: icBg }]}>
                            <Text style={[styles.ledgerIcText, { color: amtColor }]}>
                              {ledgerInitial(txn.title)}
                            </Text>
                          </View>
                          <View style={styles.ledgerMain}>
                            <Text style={[styles.ledgerTitle, { color: text }]} numberOfLines={1}>
                              {txn.title}
                            </Text>
                            <Text style={[styles.ledgerMeta, { color: faint }]} numberOfLines={1}>
                              {txn.meta}
                            </Text>
                          </View>
                          <Text style={[styles.ledgerAmt, { color: amtColor, fontFamily: ffFonts.mono }]}>
                            {formatSignedMoney(txn.displayAmount)}
                          </Text>
                        </Pressable>
                      </FoldRiseIn>
                    );
                  })
                )}
                <Text style={[styles.readOnlyNote, { color: faint }]}>
                  本页只回看 · 点击流水可去编辑
                </Text>
              </ScrollView>
            </View>
          </Animated.View>
        </>
      ) : null}

      <Modal transparent visible={pickerVisible} animationType="fade" onRequestClose={() => setPickerVisible(false)}>
        <Pressable
          style={[styles.modalMask, { backgroundColor: 'rgba(29,41,35,0.42)' }]}
          onPress={() => setPickerVisible(false)}>
          <Pressable
            style={[styles.pickerCard, { backgroundColor: card, borderColor: line }]}
            onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.pickerTitle, { color: text, fontFamily: ffFonts.serif }]}>选择日期</Text>
            {(
              [
                { key: 'y' as const, label: '年', value: pickYear },
                { key: 'm' as const, label: '月', value: pickMonth },
                { key: 'd' as const, label: '日', value: pickDay },
              ] as const
            ).map((row) => (
              <View key={row.key} style={styles.pickRow}>
                <Text style={[styles.pickLabel, { color: subtle }]}>{row.label}</Text>
                <Pressable
                  style={[styles.pickBtn, { backgroundColor: isDark ? ff.paper2 : '#F5F0E5' }]}
                  onPress={() => changePick(row.key, -1)}>
                  <MaterialIcons name="remove" size={18} color={text} />
                </Pressable>
                <Text style={[styles.pickValue, { color: text, fontFamily: ffFonts.mono }]}>{row.value}</Text>
                <Pressable
                  style={[styles.pickBtn, { backgroundColor: isDark ? ff.paper2 : '#F5F0E5' }]}
                  onPress={() => changePick(row.key, 1)}>
                  <MaterialIcons name="add" size={18} color={text} />
                </Pressable>
              </View>
            ))}
            <View style={styles.pickFooter}>
              <Pressable
                onPress={() => setPickerVisible(false)}
                style={({ pressed }) => [
                  styles.pickActionGhost,
                  { borderColor: ff.line2, backgroundColor: isDark ? ff.paper2 : '#F7F2E7' },
                  pressed && { opacity: 0.85 },
                ]}>
                <Text style={{ color: '#56645B', fontWeight: '700' }}>取消</Text>
              </Pressable>
              <Pressable
                onPress={confirmPickDate}
                style={({ pressed }) => [
                  styles.pickActionPrimary,
                  { backgroundColor: pine },
                  pressed && { opacity: 0.9 },
                ]}>
                <Text style={{ color: ff.onPine, fontWeight: '700' }}>确定</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
