/**
 * 任务日历 · 选中日明细体（类型色条 / 优先级 / 完成与习惯打卡标记）
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  TasksCalendarDdRow,
  type TasksCalendarDdMark,
  type TasksCalendarDdStatusTone,
} from '@/components/tasks/tasks-calendar-dd-row';
import {
  calendarPriorityColor,
  daySummaryCounts,
  formatFrogDayStatus,
  formatPriorityShort,
  formatTaskStatus,
  formatTopDate,
  formatWeekday,
} from '@/hooks/tasks/tasks-calendar-helpers';
import {
  TASKS_CALENDAR_DOT,
  tasksCalendarStyles as styles,
} from '@/components/tasks/tasks-calendar.styles';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { isHabitDayGoalMet } from '@/hooks/tasks/tasks-calendar-entity-writes';
import { formatYmd } from '@/lib/date';
import { openTaskById } from '@/hooks/bridges/open-task-by-id';
import type {
  TasksCalendarDaySummary,
  TasksCalendarHabitItem,
  TasksCalendarProjectItem,
  TasksCalendarTaskItem,
} from '@/lib/tasks/tasks-calendar-data';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';

export type TasksCalendarDayDetailBodyProps = {
  summary: TasksCalendarDaySummary;
  selectedDate: Date;
  logicalTodayYmd: string;
  riseAnimate: boolean;
  riseDuration: number;
  riseStagger: number;
  riseFromY: number;
};

function mark(key: string, label: string, color: string, bg: string): TasksCalendarDdMark {
  return { key, label, color, bg };
}

export function TasksCalendarDayDetailBody({
  summary,
  selectedDate,
  logicalTodayYmd,
  riseAnimate,
  riseDuration,
  riseStagger,
  riseFromY,
}: TasksCalendarDayDetailBodyProps) {
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const router = useRouter();
  const counts = daySummaryCounts(summary);
  const hasAny = counts.total > 0;
  const selectedYmd = formatYmd(selectedDate);
  const isToday = selectedYmd === logicalTodayYmd;
  const chipBg = isDark ? tf.lily2 : '#EDF1E5';
  const frogIconBg = isDark ? tf.sage2 : '#E7EEE0';
  const todoIconBg = isDark ? tf.sun2 : '#F7E9D5';
  const habitIconBg = isDark ? tf.lily2 : '#E8EFD9';
  const projectIconBg = isDark ? tf.rose2 : '#F4E7EA';
  let riseIndex = 0;

  const softInk = isDark ? tf.faint : '#7C8C7E';

  const typeChip = (label: string, color: string) =>
    mark(`type-${label}`, label, color, isDark ? `${color}33` : `${color}22`);

  const priorityMark = (priority: number): TasksCalendarDdMark | null => {
    const label = formatPriorityShort(priority);
    if (!label) return null;
    const color = calendarPriorityColor(priority, isDark);
    return mark(`pri-${priority}`, label, color, isDark ? `${color}33` : `${color}18`);
  };

  const openTask = (id: string) => {
    void openTaskById(router, id);
  };
  const openHabit = (id: string) =>
    router.push({ pathname: '/habit-detail', params: { habitId: id } });
  const openProject = (id: string) =>
    router.push({ pathname: '/edit-project', params: { id } });

  const resolveHabit = (h: TasksCalendarHabitItem) => {
    const goal = h.dailyGoal;
    const isTask = h.kind === 'task';
    const met = isTask
      ? !!h.taskShowPeriodCheck
      : isHabitDayGoalMet({
          kind: h.kind,
          todayCount: h.todayCount,
          dailyGoal: goal,
          hasDayRecord: h.kind === 'break' ? h.hasDayRecord : undefined,
          ymd: summary.ymd,
          logicalTodayYmd,
        });

    const kindLabel =
      h.kind === 'break' ? '戒除' : h.kind === 'task' ? '周期配额' : '养成';
    const marks: TasksCalendarDdMark[] = [
      typeChip('习惯', TASKS_CALENDAR_DOT.habit),
      mark(
        'kind',
        kindLabel,
        isDark ? tf.frog : '#5F765B',
        isDark ? tf.lily2 : '#E8EFD9',
      ),
    ];

    let statusLabel: string;
    let statusTone: TasksCalendarDdStatusTone;
    if (isTask && h.periodGoal != null) {
      const progress = h.periodProgress ?? 0;
      statusLabel = `${progress}/${h.periodGoal}`;
      statusTone = met ? 'done' : progress > 0 ? 'progress' : 'pending';
      marks.push(
        mark(
          'period',
          met ? '周期达标' : '周期进行中',
          met ? TASKS_CALENDAR_DOT.frog : '#D6974B',
          met ? (isDark ? tf.sage2 : '#E7EEE0') : isDark ? tf.sun2 : '#F7E9D5',
        ),
      );
    } else if (h.kind === 'break') {
      statusLabel = met ? '达标' : h.hasDayRecord ? '已破戒' : '未确认';
      statusTone = met ? 'done' : h.hasDayRecord ? 'warn' : 'pending';
      marks.push(
        mark(
          'break',
          `记录 ${h.todayCount}`,
          isDark ? tf.faint : '#7C8C7E',
          chipBg,
        ),
      );
    } else {
      const goalText = goal != null ? `${h.todayCount}/${goal}` : `${h.todayCount}`;
      statusLabel = met ? '已完成' : goalText;
      statusTone = met ? 'done' : h.todayCount > 0 ? 'progress' : 'pending';
      if (goal != null) {
        marks.push(
          mark(
            'count',
            `打卡 ${h.todayCount}/${goal}`,
            met ? TASKS_CALENDAR_DOT.frog : '#D6974B',
            met ? (isDark ? tf.sage2 : '#E7EEE0') : isDark ? tf.sun2 : '#F7E9D5',
          ),
        );
      } else if (h.todayCount > 0) {
        marks.push(
          mark(
            'count',
            `打卡 ${h.todayCount}`,
            TASKS_CALENDAR_DOT.habit,
            isDark ? tf.lily2 : '#E8EFD9',
          ),
        );
      } else {
        marks.push(mark('count', '未打卡', softInk, chipBg));
      }
    }

    return { marks, statusLabel, statusTone, done: met };
  };

  const frogDone = (t: TasksCalendarTaskItem) =>
    t.frogDayStatus === 'completed' ||
    t.frogDayStatus === 'partial' ||
    t.status === 'done';

  const frogStatus = (
    t: TasksCalendarTaskItem,
  ): { label: string; tone: TasksCalendarDdStatusTone } => {
    const named = formatFrogDayStatus(t.frogDayStatus);
    if (named === '已完成') return { label: '已完成', tone: 'done' };
    if (named === '未完成') return { label: '未完成', tone: 'warn' };
    if (t.status === 'done') return { label: '已完成', tone: 'done' };
    if (t.status === 'blocked') return { label: '受阻', tone: 'warn' };
    if (t.status === 'doing') return { label: '进行中', tone: 'progress' };
    return { label: formatTaskStatus(t.status), tone: 'pending' };
  };

  const headerChip = (label: string, color: string, count: number) => (
    <Text
      key={label}
      style={[
        styles.chip,
        {
          backgroundColor: isDark ? `${color}33` : `${color}22`,
          color,
        },
      ]}>
      {label} {count}
    </Text>
  );

  return (
    <View>
      <View style={styles.ddhead}>
        <Text style={[styles.ddheadTitle, { color: tf.pond, fontFamily: fonts.serif }]}>
          {formatTopDate(selectedDate)}
        </Text>
        <Text style={[styles.ddheadSub, { color: tf.faint }]}>
          {formatWeekday(selectedDate)} ·{' '}
          {isToday ? '今日' : selectedYmd < logicalTodayYmd ? '已过' : '未来'}
        </Text>
        {hasAny ? (
          <View style={styles.chips}>
            {counts.frogs > 0 ? headerChip('青蛙', TASKS_CALENDAR_DOT.frog, counts.frogs) : null}
            {counts.todos > 0 ? headerChip('待办', TASKS_CALENDAR_DOT.todo, counts.todos) : null}
            {counts.habits > 0
              ? headerChip('习惯', TASKS_CALENDAR_DOT.habit, counts.habits)
              : null}
            {counts.projects > 0
              ? headerChip('项目', TASKS_CALENDAR_DOT.project, counts.projects)
              : null}
          </View>
        ) : null}
      </View>

      {!hasAny ? (
        <FoldRiseIn
          animate={riseAnimate}
          index={riseIndex++}
          duration={riseDuration}
          staggerMs={riseStagger}
          fromY={riseFromY}
          holdHidden={riseAnimate}>
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: chipBg }]}>
              <MaterialIcons
                name="event-available"
                size={20}
                color={isDark ? tf.frog : '#8FA487'}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: isDark ? tf.ink2 : '#7C8C7E' }]}>
              这一天很清静
            </Text>
            <Text style={[styles.emptySub, { color: tf.faint }]}>
              没有青蛙、待办、习惯或项目截止
            </Text>
          </View>
        </FoldRiseIn>
      ) : (
        <>
          {summary.frogs.map((t) => {
            const done = frogDone(t);
            const st = frogStatus(t);
            const marks: TasksCalendarDdMark[] = [typeChip('青蛙', TASKS_CALENDAR_DOT.frog)];
            const pri = priorityMark(t.priority);
            if (pri) marks.push(pri);
            if (t.status === 'blocked') {
              marks.push(
                mark('blocked', '受阻', TASKS_CALENDAR_DOT.project, isDark ? tf.rose2 : '#F4E7EA'),
              );
            }
            return (
              <FoldRiseIn
                key={`f-${t.id}`}
                animate={riseAnimate}
                index={riseIndex++}
                duration={riseDuration}
                staggerMs={riseStagger}
                fromY={riseFromY}
                holdHidden={riseAnimate}>
                <TasksCalendarDdRow
                  accentColor={TASKS_CALENDAR_DOT.frog}
                  icon={
                    <MaterialIcons
                      name="spa"
                      size={14}
                      color={isDark ? tf.frog : '#4F7450'}
                    />
                  }
                  iconBg={frogIconBg}
                  title={t.title}
                  marks={marks}
                  statusLabel={st.label}
                  statusTone={st.tone}
                  done={done}
                  onPress={() => openTask(t.id)}
                  ink2={tf.ink2}
                  faint={tf.faint}
                  rowBorderColor={tf.line}
                />
              </FoldRiseIn>
            );
          })}

          {summary.standaloneTodos.map((t) => {
            const done =
              t.todoDayReason === 'completed' ||
              t.todoDayReason === 'completed-and-due' ||
              t.status === 'done';
            const marks: TasksCalendarDdMark[] = [typeChip('待办', TASKS_CALENDAR_DOT.todo)];
            const pri = priorityMark(t.priority);
            if (pri) marks.push(pri);
            if (t.todoDayReason === 'due' || t.todoDayReason === 'completed-and-due') {
              marks.push(
                mark('due', '截止', '#D6974B', isDark ? tf.sun2 : '#F7E9D5'),
              );
            }
            const statusTone: TasksCalendarDdStatusTone = done
              ? 'done'
              : t.status === 'blocked'
                ? 'warn'
                : t.status === 'doing'
                  ? 'progress'
                  : 'pending';
            return (
              <FoldRiseIn
                key={`t-${t.id}`}
                animate={riseAnimate}
                index={riseIndex++}
                duration={riseDuration}
                staggerMs={riseStagger}
                fromY={riseFromY}
                holdHidden={riseAnimate}>
                <TasksCalendarDdRow
                  accentColor={TASKS_CALENDAR_DOT.todo}
                  icon={
                    <MaterialIcons
                      name={done ? 'check' : 'radio-button-unchecked'}
                      size={14}
                      color={isDark ? tf.amberInk : '#9B6B2C'}
                    />
                  }
                  iconBg={todoIconBg}
                  title={t.title}
                  marks={marks}
                  statusLabel={done ? '已完成' : formatTaskStatus(t.status)}
                  statusTone={statusTone}
                  done={done}
                  onPress={() => openTask(t.id)}
                  ink2={tf.ink2}
                  faint={tf.faint}
                  rowBorderColor={tf.line}
                />
              </FoldRiseIn>
            );
          })}

          {summary.habits.map((h) => {
            const resolved = resolveHabit(h);
            return (
              <FoldRiseIn
                key={`h-${h.id}`}
                animate={riseAnimate}
                index={riseIndex++}
                duration={riseDuration}
                staggerMs={riseStagger}
                fromY={riseFromY}
                holdHidden={riseAnimate}>
                <TasksCalendarDdRow
                  accentColor={TASKS_CALENDAR_DOT.habit}
                  icon={<Text style={{ fontSize: 12 }}>{h.icon || '✓'}</Text>}
                  iconBg={habitIconBg}
                  title={h.name}
                  marks={resolved.marks}
                  statusLabel={resolved.statusLabel}
                  statusTone={resolved.statusTone}
                  done={resolved.done}
                  onPress={() => openHabit(h.id)}
                  ink2={tf.ink2}
                  faint={tf.faint}
                  rowBorderColor={tf.line}
                />
              </FoldRiseIn>
            );
          })}

          {summary.projectsDue.map((p: TasksCalendarProjectItem) => {
            const done = p.status === 'done';
            const marks: TasksCalendarDdMark[] = [
              typeChip('项目', TASKS_CALENDAR_DOT.project),
              mark(
                'st',
                formatTaskStatus(p.status),
                done ? TASKS_CALENDAR_DOT.frog : TASKS_CALENDAR_DOT.project,
                done ? (isDark ? tf.sage2 : '#E7EEE0') : isDark ? tf.rose2 : '#F4E7EA',
              ),
            ];
            return (
              <FoldRiseIn
                key={`p-${p.id}`}
                animate={riseAnimate}
                index={riseIndex++}
                duration={riseDuration}
                staggerMs={riseStagger}
                fromY={riseFromY}
                holdHidden={riseAnimate}>
                <TasksCalendarDdRow
                  accentColor={TASKS_CALENDAR_DOT.project}
                  icon={
                    <MaterialIcons
                      name="folder"
                      size={14}
                      color={isDark ? tf.rose : '#A25A62'}
                    />
                  }
                  iconBg={projectIconBg}
                  title={p.name}
                  marks={marks}
                  statusLabel={done ? '已完成' : formatTaskStatus(p.status)}
                  statusTone={
                    done ? 'done' : p.status === 'blocked' ? 'warn' : 'progress'
                  }
                  done={done}
                  onPress={() => openProject(p.id)}
                  ink2={tf.ink2}
                  faint={tf.faint}
                  rowBorderColor={tf.line}
                />
              </FoldRiseIn>
            );
          })}
        </>
      )}
    </View>
  );
}
