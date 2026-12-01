/**
 * 任务日历 · 单月分页网格
 */
import { TasksCalendarMonthDayCell } from '@/components/tasks/tasks-calendar-month-day-cell';
import {
  WEEK_TITLES,
  addMonths,
  buildGridCellsForMonth,
  chunkWeeks,
} from '@/hooks/tasks/tasks-calendar-helpers';
import { tasksCalendarStyles as styles } from '@/components/tasks/tasks-calendar.styles';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import type { TasksCalendarGridDay } from '@/lib/tasks/tasks-calendar-data';
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

export type TasksCalendarMonthPageProps = {
  offset: number;
  todayMonthStart: Date;
  logicalTodayYmd: string;
  pageWidth: number;
  selectedYmd: string;
  onSelectDate: (d: Date) => void;
  grid: Map<string, TasksCalendarGridDay> | undefined;
  loading: boolean;
  /** ymd → 0–4 完成热力色阶 */
  heatLevelByYmd?: Map<string, number>;
};

export const TasksCalendarMonthPage = React.memo(function TasksCalendarMonthPage({
  offset,
  todayMonthStart,
  logicalTodayYmd,
  pageWidth,
  selectedYmd,
  onSelectDate,
  grid,
  loading,
  heatLevelByYmd,
}: TasksCalendarMonthPageProps) {
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const monthDate = React.useMemo(() => addMonths(todayMonthStart, offset), [offset, todayMonthStart]);
  const gridCells = React.useMemo(() => buildGridCellsForMonth(monthDate), [monthDate]);
  const gridWeeks = React.useMemo(() => chunkWeeks(gridCells), [gridCells]);

  if ((loading && !grid) || pageWidth <= 0) {
    return (
      <View style={{ width: pageWidth, minHeight: 220, justifyContent: 'center' }}>
        <ActivityIndicator color={tf.frog} />
      </View>
    );
  }

  return (
    <View style={{ width: pageWidth, paddingHorizontal: 2 }}>
      <View style={styles.weeklabel}>
        {WEEK_TITLES.map((w, i) => (
          <Text
            key={w}
            style={[
              styles.weeklabelText,
              {
                color:
                  i === 5 || i === 6
                    ? isDark
                      ? '#C4A088'
                      : '#BD8F78'
                    : isDark
                      ? tf.faint
                      : '#9CA69D',
              },
            ]}>
            {w}
          </Text>
        ))}
      </View>
      <View
        style={[
          styles.monthgrid,
          {
            borderColor: isDark ? tf.line2 : 'rgba(216,205,187,0.72)',
            backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.55)',
          },
        ]}>
        {gridWeeks.map((week, wi) => (
          <View key={`week-${offset}-${wi}`} style={styles.weekRow}>
            {week.map((cell) => (
              <View key={cell.key} style={styles.mcellSlot}>
                <TasksCalendarMonthDayCell
                  cell={cell}
                  cellGrid={grid?.get(cell.ymd)}
                  selected={cell.ymd === selectedYmd}
                  isToday={cell.ymd === logicalTodayYmd}
                  heatLevel={heatLevelByYmd?.get(cell.ymd) ?? 0}
                  onSelect={onSelectDate}
                  fonts={fonts}
                  tf={tf}
                  isDark={isDark}
                />
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
});
