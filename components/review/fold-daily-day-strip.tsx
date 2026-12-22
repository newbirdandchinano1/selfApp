/**
 * 复盘日条：7 日芯片 + 左右横滑翻周期（三页：上周期 / 本周期 / 下周期）。
 * 对齐任务顶周条 TasksWeekStrip 的 pager 交互。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  dayOffsetInCycle,
  daysInReviewCycle,
  resolveReviewCycleForYmd,
  shiftReviewCycleStartYmd,
  ymdInCycle,
} from '@/hooks/review/review-cycle';
import {
  dailyEntryHasContent,
  isDailyReviewSkippedForYmd,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import { foldFonts, useFoldTheme } from '@/components/review/fold-ui';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

const WEEKDAY_SHORT = ['日', '一', '二', '三', '四', '五', '六'] as const;

type DayChipState = 'filled' | 'missing' | 'week';

function focusYmd(selectedYmd: string, todayYmd: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(selectedYmd) ? selectedYmd : todayYmd;
}

export function FoldDailyDayStrip({
  entries,
  todayYmd,
  selectedYmd,
  reviewCycleEndYmd: _reviewCycleEndYmd,
  configuredDow,
  onSelectDay,
  animate,
}: {
  entries: DailyEntry[];
  todayYmd: string;
  selectedYmd: string;
  /** 兼容旧调用方；跳过日判定已改走 isDailyReviewSkippedForYmd */
  reviewCycleEndYmd: string;
  configuredDow: number | null;
  onSelectDay: (ymd: string) => void;
  animate: boolean;
}) {
  void _reviewCycleEndYmd;
  const { palette } = useFoldTheme();
  const entriesByYmd = useMemo(() => {
    const map = new Map<string, DailyEntry>();
    for (const e of entries) map.set(e.ymd, e);
    return map;
  }, [entries]);

  const [cycleStartYmd, setCycleStartYmd] = useState(
    () => resolveReviewCycleForYmd(focusYmd(selectedYmd, todayYmd), configuredDow).startYmd,
  );
  const [pagerWidth, setPagerWidth] = useState(0);
  const pagerRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const cycleStartRef = useRef(cycleStartYmd);
  cycleStartRef.current = cycleStartYmd;
  const selectedRef = useRef(selectedYmd);
  selectedRef.current = selectedYmd;
  const todayRef = useRef(todayYmd);
  todayRef.current = todayYmd;
  const onSelectDayRef = useRef(onSelectDay);
  onSelectDayRef.current = onSelectDay;
  const configuredDowRef = useRef(configuredDow);
  configuredDowRef.current = configuredDow;

  useEffect(() => {
    const next = resolveReviewCycleForYmd(focusYmd(selectedYmd, todayYmd), configuredDow).startYmd;
    setCycleStartYmd(prev => (prev === next ? prev : next));
  }, [selectedYmd, todayYmd, configuredDow]);

  const cycleStarts = useMemo(
    () =>
      [
        shiftReviewCycleStartYmd(cycleStartYmd, -1),
        cycleStartYmd,
        shiftReviewCycleStartYmd(cycleStartYmd, 1),
      ] as const,
    [cycleStartYmd],
  );

  const snapToMiddle = useCallback(
    (animated = false) => {
      if (pagerWidth <= 0) return;
      pagerRef.current?.scrollTo({ x: pagerWidth, animated });
    },
    [pagerWidth],
  );

  useEffect(() => {
    snapToMiddle(false);
  }, [cycleStartYmd, snapToMiddle]);

  const onPagerLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w <= 0) return;
    setPagerWidth(prev => (Math.abs(prev - w) < 0.5 ? prev : w));
  }, []);

  const commitCycle = useCallback(
    (nextStart: string) => {
      if (nextStart === cycleStartRef.current) {
        snapToMiddle(false);
        return;
      }
      const focus = focusYmd(selectedRef.current, todayRef.current);
      const offset = dayOffsetInCycle(
        focus,
        resolveReviewCycleForYmd(focus, configuredDowRef.current).startYmd,
      );
      const nextYmd = ymdInCycle(nextStart, offset);
      setCycleStartYmd(nextStart);
      onSelectDayRef.current?.(nextYmd);
      requestAnimationFrame(() => {
        pagerRef.current?.scrollTo({ x: pagerWidth, animated: false });
      });
    },
    [pagerWidth, snapToMiddle],
  );

  const onPagerEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pagerWidth <= 0) return;
      const x = e.nativeEvent.contentOffset.x;
      if (x < pagerWidth * 0.5) {
        commitCycle(shiftReviewCycleStartYmd(cycleStartRef.current, -1));
        return;
      }
      if (x > pagerWidth * 1.5) {
        commitCycle(shiftReviewCycleStartYmd(cycleStartRef.current, 1));
        return;
      }
      snapToMiddle(true);
    },
    [commitCycle, pagerWidth, snapToMiddle],
  );

  const renderCycleRow = (startYmd: string, pageIndex: number, enableEnterAnim: boolean) => {
    const days = daysInReviewCycle(startYmd);
    return (
      <View key={startYmd} style={[styles.weekPage, pagerWidth > 0 ? { width: pagerWidth } : null]}>
        <View style={styles.strip}>
          {days.map((ymd, index) => {
            const entry = entriesByYmd.get(ymd);
            const isToday = ymd === todayYmd;
            const isSelected = ymd === selectedYmd;
            const skipped = isDailyReviewSkippedForYmd(ymd, configuredDow);
            const filled = !skipped && !!entry && dailyEntryHasContent(entry.fields);
            const state: DayChipState = skipped ? 'week' : filled ? 'filled' : 'missing';
            const date = Number(ymd.slice(8, 10));
            const dow = new Date(
              Number(ymd.slice(0, 4)),
              Number(ymd.slice(5, 7)) - 1,
              date,
            ).getDay();
            const weekend = dow === 0 || dow === 6;
            const dotColor =
              state === 'week' ? palette.amber : state === 'filled' ? palette.sage : palette.lineStrong;
            const statusLabel = state === 'week' ? '周复盘日' : filled ? '已填' : '待填';

            return (
              <FoldRiseIn
                key={ymd}
                animate={enableEnterAnim && animate}
                index={index}
                staggerMs={55}
                duration={420}
                style={styles.dayCapWrap}>
                <Pressable
                  onPress={() => {
                    if (pageIndex === 0) {
                      setCycleStartYmd(cycleStarts[0]);
                      onSelectDay(ymd);
                      requestAnimationFrame(() => {
                        pagerRef.current?.scrollTo({ x: pagerWidth, animated: false });
                      });
                      return;
                    }
                    if (pageIndex === 2) {
                      setCycleStartYmd(cycleStarts[2]);
                      onSelectDay(ymd);
                      requestAnimationFrame(() => {
                        pagerRef.current?.scrollTo({ x: pagerWidth, animated: false });
                      });
                      return;
                    }
                    onSelectDay(ymd);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${ymd}${isToday ? '，今天' : ''}，${statusLabel}${
                    isSelected ? '，当前查看' : ''
                  }`}
                  style={({ pressed }) => [
                    styles.dayCap,
                    isSelected && { backgroundColor: palette.pineSolid, borderColor: palette.pineSolid },
                    !isSelected && isToday && { borderColor: palette.pine + '66' },
                    pressed && { opacity: 0.85 },
                  ]}>
                  <Text
                    style={[
                      styles.dayCapDow,
                      { color: isSelected ? palette.onPine : weekend ? palette.clay : palette.muted },
                    ]}
                    maxFontSizeMultiplier={1.35}>
                    {WEEKDAY_SHORT[dow]}
                  </Text>
                  <Text
                    style={[styles.dayCapNum, { color: isSelected ? palette.onPine : palette.inkSoft }]}
                    maxFontSizeMultiplier={1.35}>
                    {String(date).padStart(2, '0')}
                  </Text>
                  <View
                    style={[styles.dayCapDot, { backgroundColor: isSelected ? palette.onPine : dotColor }]}
                  />
                </Pressable>
              </FoldRiseIn>
            );
          })}
        </View>
      </View>
    );
  };

  return (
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
          {cycleStarts.map((ws, pageIndex) => renderCycleRow(ws, pageIndex, pageIndex === 1))}
        </ScrollView>
      ) : (
        renderCycleRow(cycleStartYmd, 1, true)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pagerHost: {
    width: '100%',
  },
  pager: {
    width: '100%',
  },
  weekPage: {
    // width 运行时写入
  },
  strip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayCapWrap: {
    flex: 1,
  },
  dayCap: {
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    gap: 3,
  },
  dayCapDow: {
    fontSize: 11,
    fontWeight: '600',
  },
  dayCapNum: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: foldFonts.mono,
    letterSpacing: -0.3,
  },
  dayCapDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
