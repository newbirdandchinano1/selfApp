/**
 * 任务日历 · 月格日单元格（完成热力底色 + 圆点语义色）
 */
import {
  TASKS_CALENDAR_DOT as DOT,
  tasksCalendarStyles as styles,
} from '@/components/tasks/tasks-calendar.styles';
import type { TasksCalendarGridCell } from '@/hooks/tasks/tasks-calendar-helpers';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import type { TasksCalendarGridDay } from '@/lib/tasks/tasks-calendar-data';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type TasksCalendarMonthDayCellProps = {
  cell: TasksCalendarGridCell;
  cellGrid: TasksCalendarGridDay | undefined;
  selected: boolean;
  isToday: boolean;
  /** 0–4，与完成热力同口径；缺省按无完成 */
  heatLevel?: number;
  onSelect: (d: Date) => void;
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  tf: ReturnType<typeof useTaskFoldTheme>['tf'];
  isDark?: boolean;
};

export function TasksCalendarMonthDayCell({
  cell,
  cellGrid,
  selected,
  isToday,
  heatLevel = 0,
  onSelect,
  fonts,
  tf,
  isDark = false,
}: TasksCalendarMonthDayCellProps) {
  const frogN = cellGrid?.frogs ?? 0;
  const habitN = cellGrid?.habits ?? 0;
  const openN = cellGrid?.openTodos ?? 0;
  const projN = cellGrid?.projectsDue ?? 0;
  const inMonth = cell.inCurrentMonth;
  const level = Math.min(4, Math.max(0, Math.floor(heatLevel)));

  const heatColors = [tf.heat0, tf.heat1, tf.heat2, tf.heat3, tf.heat4] as const;

  let bg = 'transparent';
  let color = inMonth
    ? isDark
      ? tf.ink2
      : '#5C6A5F'
    : isDark
      ? 'rgba(230,221,206,0.28)'
      : '#D2D6CC';

  if (selected && inMonth) {
    bg = tf.pond;
    color = tf.onPond;
  } else if (inMonth && level > 0) {
    bg = heatColors[level];
    // 日间高阶偏深 → 浅字；夜间高阶偏亮 → 深字
    color =
      level >= 3
        ? isDark
          ? tf.paper
          : tf.onPond
        : isDark
          ? tf.ink2
          : '#36563C';
  } else if (isToday && inMonth) {
    bg = isDark ? tf.lily2 : 'rgba(201,217,163,0.32)';
    color = isDark ? tf.pond : '#36563C';
  }

  const showDots = inMonth && (frogN > 0 || openN > 0 || habitN > 0 || projN > 0);
  const dotColor = selected || (inMonth && level >= 3) ? '#C9D9A3' : undefined;

  return (
    <Pressable
      onPress={() => onSelect(cell.date)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${cell.ymd}，完成热力 ${level}，青蛙 ${frogN}，待办 ${openN}，习惯 ${habitN}，项目 ${projN}`}
      style={({ pressed }) => [
        styles.mcell,
        {
          backgroundColor: bg,
          opacity: pressed ? 0.88 : 1,
          shadowColor: selected ? tf.shadow : 'transparent',
          shadowOpacity: selected ? 0.18 : 0,
          shadowRadius: selected ? 6 : 0,
          shadowOffset: { width: 0, height: 3 },
          elevation: selected ? 3 : 0,
        },
      ]}>
      <Text
        style={[
          styles.mcellNum,
          {
            color,
            fontFamily: fonts.mono,
            fontWeight: selected || isToday ? '800' : '600',
          },
        ]}>
        {cell.date.getDate()}
      </Text>
      {showDots ? (
        <View style={styles.dots}>
          {frogN > 0 ? <View style={[styles.dot, { backgroundColor: dotColor ?? DOT.frog }]} /> : null}
          {openN > 0 ? <View style={[styles.dot, { backgroundColor: dotColor ?? DOT.todo }]} /> : null}
          {habitN > 0 ? <View style={[styles.dot, { backgroundColor: dotColor ?? DOT.habit }]} /> : null}
          {projN > 0 ? <View style={[styles.dot, { backgroundColor: dotColor ?? DOT.project }]} /> : null}
        </View>
      ) : (
        <View style={styles.dotsPlaceholder} />
      )}
      {isToday && !selected ? <Text style={[styles.fire, { color: tf.sun }]}>●</Text> : null}
    </Pressable>
  );
}
