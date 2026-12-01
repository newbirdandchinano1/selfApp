/**
 * 任务日历 · 选中日明细体（青蛙/待办/习惯/项目）
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { TasksCalendarDdRow } from '@/components/tasks/tasks-calendar-dd-row';
import {
  daySummaryCounts,
  formatFrogDayStatus,
  formatPriority,
  formatTaskStatus,
  formatTopDate,
  formatWeekday,
} from '@/hooks/tasks/tasks-calendar-helpers';
import { tasksCalendarStyles as styles } from '@/components/tasks/tasks-calendar.styles';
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

export function TasksCalendarDayDetailBody({
  summary,
  selectedDate,
  logicalTodayYmd,
  riseAnimate,
  riseDuration,
  riseStagger,
  riseFromY,
}: TasksCalendarDayDetailBodyProps) {
  const { tf, fonts } = useTaskFoldTheme();
  const router = useRouter();
  const counts = daySummaryCounts(summary);
  const hasAny = counts.total > 0;
  const selectedYmd = formatYmd(selectedDate);
  const isToday = selectedYmd === logicalTodayYmd;
  let riseIndex = 0;

  const openTask = (id: string) => {
    void openTaskById(router, id);
  };
  const openHabit = (id: string) =>
    router.push({ pathname: '/habit-detail', params: { habitId: id } });
  const openProject = (id: string) =>
    router.push({ pathname: '/edit-project', params: { id } });

  const habitMeta = (h: TasksCalendarHabitItem) => {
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
    if (isTask && h.periodGoal != null) return `习惯 · 本周期 ${h.periodProgress ?? 0} / ${h.periodGoal}`;
    if (h.kind === 'break') return `习惯 · ${met ? '达标' : '未达标'} · 记录 ${h.todayCount}`;
    return `习惯 · 打卡 ${h.todayCount}${goal != null ? ` / ${goal}` : ''}${met ? ' · 已完成' : ''}`;
  };

  const frogWhen = (t: TasksCalendarTaskItem) => {
    const s = formatFrogDayStatus(t.frogDayStatus);
    if (s) return s;
    if (t.status === 'doing') return '进行中';
    return formatTaskStatus(t.status);
  };

  const frogMeta = (t: TasksCalendarTaskItem) => {
    const bits = ['青蛙'];
    const st = formatFrogDayStatus(t.frogDayStatus) ?? formatTaskStatus(t.status);
    bits.push(st);
    const pri = formatPriority(t.priority);
    if (pri) bits.push(pri);
    return bits.join(' · ');
  };

  const todoMeta = (t: TasksCalendarTaskItem) => {
    const bits = ['独立待办'];
    const reason = t.todoDayReason;
    if (reason === 'completed' || reason === 'completed-and-due') bits.push('已完成');
    else bits.push(formatTaskStatus(t.status));
    const pri = formatPriority(t.priority);
    if (pri) bits.push(pri);
    return bits.join(' · ');
  };

  return (
    <View>
      <View style={styles.ddhead}>
        <Text style={[styles.ddheadTitle, { color: tf.pond, fontFamily: fonts.serif }]}>
          {formatTopDate(selectedDate)}
        </Text>
        <Text style={[styles.ddheadSub, { color: tf.faint }]}>
          {formatWeekday(selectedDate)} · {isToday ? '今日' : selectedYmd < logicalTodayYmd ? '已过' : '未来'}
        </Text>
        {hasAny ? (
          <View style={styles.chips}>
            {counts.frogs > 0 ? (
              <Text style={[styles.chip, { backgroundColor: '#EDF1E5', color: '#5F765B' }]}>
                青蛙 {counts.frogs}
              </Text>
            ) : null}
            {counts.todos > 0 ? (
              <Text style={[styles.chip, { backgroundColor: '#EDF1E5', color: '#5F765B' }]}>
                待办 {counts.todos}
              </Text>
            ) : null}
            {counts.habits > 0 ? (
              <Text style={[styles.chip, { backgroundColor: '#EDF1E5', color: '#5F765B' }]}>
                习惯 {counts.habits}
              </Text>
            ) : null}
            {counts.projects > 0 ? (
              <Text style={[styles.chip, { backgroundColor: '#EDF1E5', color: '#5F765B' }]}>
                项目 {counts.projects}
              </Text>
            ) : null}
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
            <View style={[styles.emptyIcon, { backgroundColor: '#EDF1E5' }]}>
              <MaterialIcons name="event-available" size={20} color="#8FA487" />
            </View>
            <Text style={[styles.emptyTitle, { color: '#7C8C7E' }]}>这一天很清静</Text>
            <Text style={[styles.emptySub, { color: tf.faint }]}>没有青蛙、待办、习惯或项目截止</Text>
          </View>
        </FoldRiseIn>
      ) : (
        <>
          {summary.frogs.map((t) => (
            <FoldRiseIn
              key={`f-${t.id}`}
              animate={riseAnimate}
              index={riseIndex++}
              duration={riseDuration}
              staggerMs={riseStagger}
              fromY={riseFromY}
              holdHidden={riseAnimate}>
              <TasksCalendarDdRow
                icon={<MaterialIcons name="spa" size={14} color="#4F7450" />}
                iconBg="#E7EEE0"
                title={t.title}
                meta={frogMeta(t)}
                when={frogWhen(t)}
                onPress={() => openTask(t.id)}
                ink2={tf.ink2}
                faint={tf.faint}
              />
            </FoldRiseIn>
          ))}
          {summary.standaloneTodos.map((t) => {
            const done =
              t.todoDayReason === 'completed' || t.todoDayReason === 'completed-and-due';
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
                  icon={<MaterialIcons name="check" size={14} color="#9B6B2C" />}
                  iconBg="#F7E9D5"
                  title={t.title}
                  meta={todoMeta(t)}
                  when={done ? '完成' : '待办'}
                  onPress={() => openTask(t.id)}
                  ink2={tf.ink2}
                  faint={tf.faint}
                />
              </FoldRiseIn>
            );
          })}
          {summary.habits.map((h) => (
            <FoldRiseIn
              key={`h-${h.id}`}
              animate={riseAnimate}
              index={riseIndex++}
              duration={riseDuration}
              staggerMs={riseStagger}
              fromY={riseFromY}
              holdHidden={riseAnimate}>
              <TasksCalendarDdRow
                icon={<Text style={{ fontSize: 12 }}>{h.icon || '✓'}</Text>}
                iconBg="#E8EFD9"
                title={h.name}
                meta={habitMeta(h)}
                when={h.kind === 'break' ? '戒除' : h.kind === 'task' ? '任务' : '习惯'}
                onPress={() => openHabit(h.id)}
                ink2={tf.ink2}
                faint={tf.faint}
              />
            </FoldRiseIn>
          ))}
          {summary.projectsDue.map((p: TasksCalendarProjectItem) => (
            <FoldRiseIn
              key={`p-${p.id}`}
              animate={riseAnimate}
              index={riseIndex++}
              duration={riseDuration}
              staggerMs={riseStagger}
              fromY={riseFromY}
              holdHidden={riseAnimate}>
              <TasksCalendarDdRow
                icon={<MaterialIcons name="folder" size={14} color="#A25A62" />}
                iconBg="#F4E7EA"
                title={p.name}
                meta={`项目 · ${p.status === 'done' ? '已完成' : '进行中'}`}
                when="项目"
                onPress={() => openProject(p.id)}
                ink2={tf.ink2}
                faint={tf.faint}
              />
            </FoldRiseIn>
          ))}
        </>
      )}
    </View>
  );
}
