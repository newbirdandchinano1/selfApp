/**
 * finance-calendar 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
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
import { runPageApiLoad } from '@/lib/page-api-session';
import type { FinanceDailySummaryRow, FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import { refreshYmdFocusAfterLogicalDayChange } from '@/lib/tasks/tasks-logical-day';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Animated,
  Easing,
  FlatList,
  PanResponder,
  PixelRatio,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function roundCalendarWidth(width: number): number {
  return PixelRatio.roundToNearestPixel(width);
}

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

export type FinanceCalendarScreenModel = Record<string, any>;

export function useFinanceCalendarScreen(): FinanceCalendarScreenModel {

  const router = useRouter();
  const { ff, isDark, fonts: ffFonts } = useFinanceFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const bg = ff.paper;
  const card = isDark ? ff.paper2 : ff.card;
  const text = ff.ink;
  const subtle = ff.muted;
  const faint = ff.faint;
  const line = ff.line;
  const pine = ff.pine;
  const income = ff.income;
  const expense = ff.expense;
  const headerScrim = isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';
  const incomeDot = '#6AA083';
  const expenseDot = '#D17A5D';

  const { logicalTodayYmd, logicalTodayDate: today } = usePageDayBoundary('finance');
  const todayMonthStart = React.useMemo(() => monthStart(today), [today]);
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [visibleMonthOffset, setVisibleMonthOffset] = React.useState(0);
  const [selectedDate, setSelectedDate] = React.useState<Date | null>(null);
  const [sheetVisible, setSheetVisible] = React.useState(false);
  const [sheetSnap, setSheetSnap] = React.useState<'half' | 'full'>('half');

  const [pickerVisible, setPickerVisible] = React.useState(false);
  const [pickYear, setPickYear] = React.useState(() => today.getFullYear());
  const [pickMonth, setPickMonth] = React.useState(() => today.getMonth() + 1);
  const [pickDay, setPickDay] = React.useState(() => today.getDate());

  const prevLogicalTodayYmdRef = React.useRef(logicalTodayYmd);
  React.useEffect(() => {
    const prev = prevLogicalTodayYmdRef.current;
    if (prev === logicalTodayYmd) return;
    prevLogicalTodayYmdRef.current = logicalTodayYmd;
    setSelectedDate((sel) => {
      const selYmd = formatYmd(sel ?? today);
      const nextYmd = refreshYmdFocusAfterLogicalDayChange(selYmd, logicalTodayYmd, prev);
      if (nextYmd === selYmd && sel != null) return sel;
      return today;
    });
    setMonthOffset(0);
    setVisibleMonthOffset(0);
    setPickYear(today.getFullYear());
    setPickMonth(today.getMonth() + 1);
    setPickDay(today.getDate());
  }, [logicalTodayYmd, today]);

  /** 先测容器宽再挂 FlatList，避免 initialScrollIndex / getItemLayout 用错宽度导致两月叠显 */
  const [calendarWidth, setCalendarWidth] = React.useState(0);
  const [pagerMountKey, setPagerMountKey] = React.useState(0);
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
  const visibleMonth = React.useMemo(
    () => addMonths(todayMonthStart, visibleMonthOffset),
    [todayMonthStart, visibleMonthOffset],
  );

  const commitPagerIndex = React.useCallback((nextIndex: number) => {
    if (!pagerSettledRef.current) return;
    const clamped = Math.max(0, Math.min(MONTH_PAGE_SPAN - 1, nextIndex));
    pagerCurrentIndexRef.current = clamped;
    const nextOffset = clamped - MONTH_PAGE_CENTER_INDEX;
    setVisibleMonthOffset(nextOffset);
    setMonthOffset((prev) => (prev === nextOffset ? prev : nextOffset));
  }, []);

  const snapPagerToOffset = React.useCallback(
    (contentOffsetX: number, animatedScroll: boolean) => {
      if (!pagerSettledRef.current) return;
      const w = calendarWidthRef.current;
      if (w <= 0) return;
      const nextIndex = Math.round(contentOffsetX / w);
      const targetOffset = nextIndex * w;
      if (Math.abs(contentOffsetX - targetOffset) > 0.5) {
        pagerRef.current?.scrollToOffset({
          offset: targetOffset,
          animated: animatedScroll,
        });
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
    pagerRef.current?.scrollToOffset({
      offset: nextIndex * w,
      animated,
    });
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
      setMonthOffset(0);
      setVisibleMonthOffset(0);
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
      pagerRef.current?.scrollToOffset({
        offset: targetIndex * w,
        animated: false,
      });
      requestAnimationFrame(() => {
        pagerSettledRef.current = true;
        setVisibleMonthOffset(monthOffset);
      });
    });
  }, [monthOffset]);

  const onPagerScroll = React.useCallback((contentOffsetX: number) => {
    if (!pagerSettledRef.current) return;
    const w = calendarWidthRef.current;
    if (w <= 0) return;
    const previewOffset = Math.round(contentOffsetX / w) - MONTH_PAGE_CENTER_INDEX;
    setVisibleMonthOffset((prev) => (prev === previewOffset ? prev : previewOffset));
  }, []);

  const dayCellH = 44;
  const activeDate = selectedDate ?? today;
  const [activeTxns, setActiveTxns] = React.useState<Txn[]>([]);
  const [dayTotal, setDayTotal] = React.useState(0);
  const [calendarRefreshKey, setCalendarRefreshKey] = React.useState(0);
  const [monthStats, setMonthStats] = React.useState({
    income: 0,
    expense: 0,
    net: 0,
    daysWithTxn: 0,
    rhythm: [] as number[],
  });

  const onMonthStats = React.useCallback(
    (stats: { income: number; expense: number; net: number; daysWithTxn: number; rhythm: number[] }) => {
      setMonthStats(stats);
    },
    [],
  );

  const reloadDayTxns = React.useCallback(async (date: Date) => {
    try {
      const ymd = formatYmd(date);
      const { transactions: rows } = await loadFinanceTransactionsRange({
        start: ymd,
        end: ymd,
        serverFallback: true,
      });
      const ui = rows.map((row) => txnToUi(row));
      setActiveTxns(ui);
      setDayTotal(
        ui.reduce((sum, t) => (t.transactionType === 'transfer' ? sum : sum + t.displayAmount), 0),
      );
      if (ui.length > 0) {
        setSheetSnap('half');
        setSheetVisible(true);
      }
    } catch {
      setActiveTxns([]);
      setDayTotal(0);
    }
  }, []);

  const reload = React.useCallback(async () => {
    setCalendarRefreshKey((k) => k + 1);
    await reloadDayTxns(activeDate);
  }, [activeDate, reloadDayTxns]);

  const { refreshControl } = usePullToRefresh(reload);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (cancelled) return;
      await reloadDayTxns(activeDate);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeDate, reloadDayTxns]);

  const dayCounts = React.useMemo(() => {
    let expenseN = 0;
    let incomeN = 0;
    for (const t of activeTxns) {
      if (t.transactionType === 'expense') expenseN += 1;
      if (t.transactionType === 'income') incomeN += 1;
    }
    return { expenseN, incomeN };
  }, [activeTxns]);

  const dayAiText = React.useMemo(() => {
    const withInsight = activeTxns.filter((t) => t.insight);
    if (activeTxns.length === 0) {
      return '这一天还没有流水。记账后可在此回看合计与 AI 点评。';
    }
    if (withInsight.length === 0) {
      return `当日共 ${activeTxns.length} 笔流水，暂无 AI 点评。在首页智能记账后点评会同步到这里。`;
    }
    if (withInsight.length === 1) {
      return withInsight[0]!.insight!;
    }
    return `当日 ${withInsight.length}/${activeTxns.length} 笔含 AI 点评：${withInsight[0]!.insight}`;
  }, [activeTxns]);

  const coverageTag = React.useMemo(() => {
    const exp = activeTxns
      .filter((t) => t.transactionType === 'expense')
      .reduce((s, t) => s + Math.abs(t.displayAmount), 0);
    const inc = activeTxns
      .filter((t) => t.transactionType === 'income')
      .reduce((s, t) => s + Math.abs(t.displayAmount), 0);
    if (inc > 0 && exp > 0) {
      const ratio = Math.round(inc / Math.max(exp, 0.01));
      return `收入覆盖 ${ratio}×`;
    }
    if (inc > 0 && exp === 0) return '纯收入日';
    if (exp > 0 && inc === 0) return '纯支出日';
    return null;
  }, [activeTxns]);

  const openPicker = () => {
    const d = selectedDate ?? today;
    setPickYear(d.getFullYear());
    setPickMonth(d.getMonth() + 1);
    setPickDay(d.getDate());
    setPickerVisible(true);
  };

  const confirmPickDate = () => {
    const maxDay = new Date(pickYear, pickMonth, 0).getDate();
    const clampedDay = Math.min(pickDay, maxDay);
    const nextDate = new Date(pickYear, pickMonth - 1, clampedDay);
    setSelectedDate(nextDate);
    setMonthOffset(getMonthDiff(todayMonthStart, monthStart(nextDate)));
    setSheetVisible(true);
    setPickerVisible(false);
  };

  const changePick = (type: 'y' | 'm' | 'd', delta: number) => {
    if (type === 'y') setPickYear((v) => Math.max(1990, Math.min(2099, v + delta)));
    if (type === 'm') setPickMonth((v) => Math.max(1, Math.min(12, v + delta)));
    if (type === 'd') setPickDay((v) => Math.max(1, Math.min(31, v + delta)));
  };

  const sheetMaxHeight = Math.max(340, Math.floor(windowHeight * 0.58));
  const halfOpenOffset = Math.min(120, Math.max(48, Math.floor(windowHeight * 0.08)));
  const sheetTranslateY = React.useRef(new Animated.Value(sheetMaxHeight)).current;
  const scrimOpacity = React.useRef(new Animated.Value(0)).current;
  const [sheetMounted, setSheetMounted] = React.useState(false);

  const animateSheetClosed = React.useCallback(() => {
    Animated.parallel([
      Animated.timing(sheetTranslateY, {
        toValue: sheetMaxHeight + 40,
        duration: 280,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(scrimOpacity, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setSheetVisible(false);
        setSheetMounted(false);
        setSheetSnap('half');
      }
    });
  }, [scrimOpacity, sheetMaxHeight, sheetTranslateY]);

  const animateSheetTo = React.useCallback(
    (toValue: number) => {
      Animated.timing(sheetTranslateY, {
        toValue,
        duration: 380,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }).start();
    },
    [sheetTranslateY],
  );

  React.useEffect(() => {
    if (!sheetVisible) return;
    setSheetMounted(true);
    sheetTranslateY.stopAnimation();
    scrimOpacity.stopAnimation();
    if (!foldAnimate) {
      sheetTranslateY.setValue(sheetSnap === 'full' ? 0 : halfOpenOffset);
      scrimOpacity.setValue(1);
      return;
    }
    sheetTranslateY.setValue(sheetMaxHeight + 40);
    scrimOpacity.setValue(0);
    requestAnimationFrame(() => {
      Animated.parallel([
        Animated.timing(scrimOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(sheetTranslateY, {
          toValue: sheetSnap === 'full' ? 0 : halfOpenOffset,
          duration: 380,
          easing: FOLD_MOTION_SPRING,
          useNativeDriver: true,
        }),
      ]).start();
    });
  }, [
    foldAnimate,
    halfOpenOffset,
    scrimOpacity,
    sheetMaxHeight,
    sheetSnap,
    sheetTranslateY,
    sheetVisible,
  ]);

  const panResponder = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, gesture) => {
          const base = sheetSnap === 'full' ? 0 : halfOpenOffset;
          const next = base + gesture.dy;
          sheetTranslateY.setValue(Math.max(0, Math.min(sheetMaxHeight + 40, next)));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy < -50) {
            setSheetSnap('full');
            animateSheetTo(0);
            return;
          }
          const shouldDismiss =
            gesture.dy > 90 ||
            (sheetSnap === 'half' && gesture.dy > 48) ||
            (gesture.vy ?? 0) > 1.1;
          if (shouldDismiss) {
            animateSheetClosed();
            return;
          }
          if (gesture.dy > 50) {
            setSheetSnap('half');
            animateSheetTo(halfOpenOffset);
            return;
          }
          animateSheetTo(sheetSnap === 'full' ? 0 : halfOpenOffset);
        },
      }),
    [animateSheetClosed, animateSheetTo, halfOpenOffset, sheetMaxHeight, sheetSnap, sheetTranslateY],
  );

  React.useEffect(() => {
    setVisibleMonthOffset(monthOffset);
    if (!pagerSettledRef.current || calendarWidth <= 0) return;
    const expectedIndex = monthOffset + MONTH_PAGE_CENTER_INDEX;
    if (expectedIndex === pagerCurrentIndexRef.current) return;
    scrollPagerToMonthOffset(monthOffset, true);
  }, [calendarWidth, monthOffset, scrollPagerToMonthOffset]);

  useFocusEffect(
    React.useCallback(() => {
      setSelectedDate(today);
      setMonthOffset(0);
      setVisibleMonthOffset(0);
      setPickYear(today.getFullYear());
      setPickMonth(today.getMonth() + 1);
      setPickDay(today.getDate());
      if (pagerSettledRef.current) {
        scrollPagerToMonthOffset(0, false);
      }
    }, [scrollPagerToMonthOffset, today]),
  );

  const motionOn = foldAnimate;
  const sheetTitleDate = selectedDate ?? today;
  const isSelectedToday = isSameDay(sheetTitleDate, today);
  const sheetHeadTitle = `${sheetTitleDate.getMonth() + 1}月${sheetTitleDate.getDate()}日 · ${
    isSelectedToday ? '今日流水' : '当日流水'
  }`;
  const sheetHeadSub = `${weekdayCn[sheetTitleDate.getDay()]}${
    dayCounts.expenseN || dayCounts.incomeN
      ? ` · ${dayCounts.expenseN ? `${dayCounts.expenseN} 笔支出` : ''}${
          dayCounts.expenseN && dayCounts.incomeN ? '，' : ''
        }${dayCounts.incomeN ? `${dayCounts.incomeN} 笔收入` : ''}`
      : ' · 暂无流水'
  }`;

  const onOpenTxn = React.useCallback(
    (id: string) => {
      router.push({ pathname: '/edit-finance-transaction/[id]', params: { id } });
    },
    [router],
  );

  return {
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
  };
}
