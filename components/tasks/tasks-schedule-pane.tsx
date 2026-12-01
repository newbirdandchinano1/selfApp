import { TasksWeekStrip } from '@/components/tasks/TasksWeekStrip';
import {
  WeeklyFrogSchedule,
  type ScheduleChangedDetail,
  type SchedulePendingPlace,
} from '@/components/tasks/WeeklyFrogSchedule';
import { isFrogAssignedOn } from '@/lib/tasks/frog-assignment';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import React from 'react';
import { View } from 'react-native';

type ScheduleSubjects = {
  tasks: TaskRow[];
  projects: ProjectRow[];
  projectFrogIds?: Set<string>;
};

export type TasksSchedulePaneProps = {
  logicalTodayYmd: string;
  dayBoundary: TasksDayBoundary;
  selectedYmd: string | null;
  onSelectDay: (ymd: string) => void;
  reloadToken: number;
  standaloneTodoOpenCount: number;
  habitItemCount: number;
  sectionCardStyle: object | object[];
  lockedProjectIds: Set<string>;
  subjects: ScheduleSubjects;
  habitDoneTodayById: ReadonlyMap<string, boolean>;
  pendingPlace: SchedulePendingPlace | null;
  onClearPendingPlace: () => void;
  onChanged: (detail?: ScheduleChangedDetail | ScheduleChangedDetail[]) => void;
  jumpToYmd: string | null;
  onJumpToYmdConsumed: () => void;
  onViewYmdChange: (ymd: string) => void;
  onOpenSubject: (kind: 'task' | 'project', id: string) => void;
  onOpenHabit: (habitId: string) => void;
  onToggleDone: (info: { kind: 'task' | 'project'; id: string; assignYmd: string }) => void;
  onAbandonToday: (info: { kind: 'task' | 'project'; id: string; assignYmd: string }) => void;
  onUnabandonToday: (info: { kind: 'task' | 'project'; id: string; assignYmd: string }) => void;
  onHabitAbandonToday: (habitId: string, assignYmd: string) => void;
  onHabitUnabandonToday: (habitId: string, assignYmd: string) => void;
  onHabitCheckIn: (habitId: string) => void;
  onHabitUndo: (habitId: string) => void;
};

function countTodayFrogs(subjects: ScheduleSubjects, logicalTodayYmd: string): number {
  let n = 0;
  subjects.tasks.forEach((t) => {
    if (isFrogAssignedOn(t.extra_data, logicalTodayYmd)) n += 1;
  });
  subjects.projects.forEach((p) => {
    if (isFrogAssignedOn(p.extra_data, logicalTodayYmd)) n += 1;
  });
  return n;
}

/** 任务页周条 + 青蛙日程（完成热力已迁至任务日历页）。 */
export function TasksSchedulePane({
  logicalTodayYmd,
  dayBoundary,
  selectedYmd,
  onSelectDay,
  reloadToken,
  standaloneTodoOpenCount,
  habitItemCount,
  sectionCardStyle,
  lockedProjectIds,
  subjects,
  habitDoneTodayById,
  pendingPlace,
  onClearPendingPlace,
  onChanged,
  jumpToYmd,
  onJumpToYmdConsumed,
  onViewYmdChange,
  onOpenSubject,
  onOpenHabit,
  onToggleDone,
  onAbandonToday,
  onUnabandonToday,
  onHabitAbandonToday,
  onHabitUnabandonToday,
  onHabitCheckIn,
  onHabitUndo,
}: TasksSchedulePaneProps) {
  const todayFrogCount = countTodayFrogs(subjects, logicalTodayYmd);

  return (
    <>
      <View>
        <TasksWeekStrip
          logicalTodayYmd={logicalTodayYmd}
          dayBoundary={dayBoundary}
          selectedYmd={selectedYmd}
          onSelectDay={onSelectDay}
          reloadToken={reloadToken}
          todayFrogLabel={todayFrogCount > 0 ? `今日 ${todayFrogCount} 只青蛙` : '今日暂无青蛙'}
          todayMeta={`待办 ${standaloneTodoOpenCount} · 习惯 ${habitItemCount}`}
          syncLabel={null}
        />
      </View>

      <WeeklyFrogSchedule
        logicalTodayYmd={logicalTodayYmd}
        sectionCardStyle={sectionCardStyle}
        lockedProjectIds={lockedProjectIds}
        subjects={subjects}
        habitDoneTodayById={habitDoneTodayById}
        pendingPlace={pendingPlace}
        onClearPendingPlace={onClearPendingPlace}
        onChanged={onChanged}
        jumpToYmd={jumpToYmd}
        onJumpToYmdConsumed={onJumpToYmdConsumed}
        onViewYmdChange={onViewYmdChange}
        onOpenSubject={onOpenSubject}
        onOpenHabit={onOpenHabit}
        onToggleDone={onToggleDone}
        onAbandonToday={onAbandonToday}
        onUnabandonToday={onUnabandonToday}
        onHabitAbandonToday={onHabitAbandonToday}
        onHabitUnabandonToday={onHabitUnabandonToday}
        onHabitCheckIn={onHabitCheckIn}
        onHabitUndo={onHabitUndo}
      />
    </>
  );
}
