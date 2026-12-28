/**
 * 财务主屏周条 — 对齐任务周条交互（三页横滑翻周、点日聚焦），财务色板。
 * marks 由父级传入，组件内不打 page-api。
 */
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';
import {
  addWeeksToWeekStart,
  getWeekStartMondayYmd,
  WEEKDAY_SHORT_LABELS,
  weekdayFromYmd,
} from '@/hooks/bridges/schedule/week';
import {
  addDaysToLogicalYmd,
  logicalYmdToLocalDate,
} from '@/hooks/bridges/tasks-logical-day';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

export type FinanceWeekStripMarks = {
  income?: boolean;
  expense?: boolean;
};

type Props = {
  logicalTodayYmd: string;
  selectedYmd?: string | null;
  onSelectDay?: (ymd: string) => void;
  /** 有流水的日期 → 圆点 */
  marksByYmd?: ReadonlyMap<string, FinanceWeekStripMarks>;
};

function dayNumFromYmd(ymd: string): string {
  const d = logicalYmdToLocalDate(ymd);
  return String(d.getDate());
}

function daysForWeekStart(weekStartYmd: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysToLogicalYmd(weekStartYmd, i));
}

function focusYmd(selectedYmd: string | null | undefined, logicalTodayYmd: string): string {
  return selectedYmd && /^\d{4}-\d{2}-\d{2}$/.test(selectedYmd) ? selectedYmd : logicalTodayYmd;
}

export function FinanceWeekStrip({
  logicalTodayYmd,
  selectedYmd,
  onSelectDay,
  marksByYmd,
}: Props) {
  const { ff, fonts } = useFinanceFoldTheme();

  const [weekAnchorYmd, setWeekAnchorYmd] = React.useState(() =>
    getWeekStartMondayYmd(focusYmd(selectedYmd, logicalTodayYmd)),
  );
  const [pagerWidth, setPagerWidth] = React.useState(0);
  const pagerRef = React.useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const weekAnchorRef = React.useRef(weekAnchorYmd);
  weekAnchorRef.current = weekAnchorYmd;
  const selectedYmdRef = React.useRef(selectedYmd);
  selectedYmdRef.current = selectedYmd;
  const onSelectDayRef = React.useRef(onSelectDay);
  onSelectDayRef.current = onSelectDay;
  const logicalTodayRef = React.useRef(logicalTodayYmd);
  logicalTodayRef.current = logicalTodayYmd;

  React.useEffect(() => {
    const next = getWeekStartMondayYmd(focusYmd(selectedYmd, logicalTodayYmd));
    setWeekAnchorYmd((prev) => (prev === next ? prev : next));
  }, [selectedYmd, logicalTodayYmd]);

  const weekStarts = React.useMemo(
    () =>
      [
        addWeeksToWeekStart(weekAnchorYmd, -1),
        weekAnchorYmd,
        addWeeksToWeekStart(weekAnchorYmd, 1),
      ] as const,
    [weekAnchorYmd],
  );

  const snapToMiddle = React.useCallback(
    (animated = false) => {
      if (pagerWidth <= 0) return;
      pagerRef.current?.scrollTo({ x: pagerWidth, animated });
    },
    [pagerWidth],
  );

  React.useEffect(() => {
    snapToMiddle(false);
  }, [weekAnchorYmd, snapToMiddle]);

  const onPagerLayout = React.useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w <= 0) return;
    setPagerWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
  }, []);

  const commitWeek = React.useCallback(
    (nextWeekStart: string) => {
      if (nextWeekStart === weekAnchorRef.current) {
        snapToMiddle(false);
        return;
      }
      const focus = focusYmd(selectedYmdRef.current, logicalTodayRef.current);
      const weekdayIdx = weekdayFromYmd(focus) - 1;
      const nextYmd = addDaysToLogicalYmd(nextWeekStart, weekdayIdx);
      setWeekAnchorYmd(nextWeekStart);
      onSelectDayRef.current?.(nextYmd);
      requestAnimationFrame(() => {
        pagerRef.current?.scrollTo({ x: pagerWidth, animated: false });
      });
    },
    [pagerWidth, snapToMiddle],
  );

  const onPagerEnd = React.useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pagerWidth <= 0) return;
      const x = e.nativeEvent.contentOffset.x;
      if (x < pagerWidth * 0.5) {
        commitWeek(addWeeksToWeekStart(weekAnchorRef.current, -1));
        return;
      }
      if (x > pagerWidth * 1.5) {
        commitWeek(addWeeksToWeekStart(weekAnchorRef.current, 1));
        return;
      }
      snapToMiddle(true);
    },
    [commitWeek, pagerWidth, snapToMiddle],
  );

  const renderWeekRow = (weekStartYmd: string, pageIndex: number) => {
    const days = daysForWeekStart(weekStartYmd);
    return (
      <View key={weekStartYmd} style={[styles.weekPage, pagerWidth > 0 ? { width: pagerWidth } : null]}>
        <View style={styles.row}>
          {days.map((ymd, i) => {
            const isToday = ymd === logicalTodayYmd;
            const isSel = !isToday && selectedYmd === ymd;
            const marks = marksByYmd?.get(ymd) ?? {};
            const dots: { key: string; color: string }[] = [];
            if (marks.expense) dots.push({ key: 'e', color: isToday ? ff.onPine : ff.clay });
            if (marks.income) dots.push({ key: 'i', color: isToday ? ff.onPine : ff.income });
            const label = isToday ? '今天' : WEEKDAY_SHORT_LABELS[i];

            return (
              <Pressable
                key={ymd}
                onPress={() => {
                  if (pageIndex === 0) {
                    setWeekAnchorYmd(weekStarts[0]);
                    onSelectDay?.(ymd);
                    requestAnimationFrame(() => {
                      pagerRef.current?.scrollTo({ x: pagerWidth, animated: false });
                    });
                    return;
                  }
                  if (pageIndex === 2) {
                    setWeekAnchorYmd(weekStarts[2]);
                    onSelectDay?.(ymd);
                    requestAnimationFrame(() => {
                      pagerRef.current?.scrollTo({ x: pagerWidth, animated: false });
                    });
                    return;
                  }
                  onSelectDay?.(ymd);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isToday || isSel }}
                accessibilityLabel={`${label} ${dayNumFromYmd(ymd)}`}
                style={({ pressed }) => [
                  styles.day,
                  isToday && {
                    backgroundColor: ff.pine,
                    shadowColor: ff.shadow,
                    shadowOpacity: 0.18,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 6 },
                    elevation: 4,
                  },
                  isSel && { backgroundColor: ff.sage2 },
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}>
                <Text style={[styles.wd, { color: isToday ? 'rgba(248,243,233,0.78)' : ff.muted }]}>
                  {label}
                </Text>
                <Text
                  style={[
                    styles.dd,
                    {
                      color: isToday ? ff.onPine : ff.ink2,
                      fontFamily: fonts.mono,
                      fontWeight: '700',
                    },
                  ]}>
                  {dayNumFromYmd(ymd)}
                </Text>
                <View style={styles.dots}>
                  {dots.slice(0, 2).map((d) => (
                    <View key={d.key} style={[styles.dot, { backgroundColor: d.color }]} />
                  ))}
                </View>
                {isToday ? (
                  <View style={[styles.todayBar, { backgroundColor: 'rgba(232,188,123,0.55)' }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.wrap}>
      <View onLayout={onPagerLayout} style={styles.pagerHost}>
        {pagerWidth > 0 ? (
          <ScrollView
            ref={pagerRef}
            horizontal
            pagingEnabled
            nestedScrollEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            onMomentumScrollEnd={onPagerEnd}
            contentOffset={{ x: pagerWidth, y: 0 }}
            style={styles.pager}>
            {weekStarts.map((ws, pageIndex) => renderWeekRow(ws, pageIndex))}
          </ScrollView>
        ) : (
          renderWeekRow(weekAnchorYmd, 1)
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 12,
    paddingTop: 2,
    paddingBottom: 8,
  },
  pagerHost: {
    width: '100%',
  },
  pager: {
    width: '100%',
  },
  weekPage: {},
  row: {
    flexDirection: 'row',
    gap: 3,
  },
  day: {
    flex: 1,
    minWidth: 0,
    height: 46,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    position: 'relative',
  },
  wd: {
    fontSize: 10,
    letterSpacing: 0.4,
    fontWeight: '600',
  },
  dd: {
    fontSize: 13,
    lineHeight: 16,
  },
  dots: {
    flexDirection: 'row',
    gap: 1.5,
    height: 3,
    marginTop: 2,
    alignItems: 'center',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  todayBar: {
    position: 'absolute',
    bottom: 4,
    width: 12,
    height: 2,
    borderRadius: 2,
  },
});
