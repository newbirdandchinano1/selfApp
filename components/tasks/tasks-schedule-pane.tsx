import { TasksHeatmapSkeleton } from '@/components/skeletons/tasks';
import { TaskCompletionHeatmap } from '@/components/tasks/TaskCompletionHeatmap';
import { TasksWeekStrip } from '@/components/tasks/TasksWeekStrip';
import {
  WeeklyFrogSchedule,
  type ScheduleChangedDetail,
  type SchedulePendingPlace,
} from '@/components/tasks/WeeklyFrogSchedule';
import type { AppPalette } from '@/constants/design-tokens';
import { isFrogAssignedOn } from '@/lib/tasks/frog-assignment';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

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
  sectionCardStyle: StyleProp<ViewStyle>;
  stackedSectionStyle: StyleProp<ViewStyle>;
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
  showHeatmapSectionSkeleton: boolean;
  colors: AppPalette;
  cardBg: string;
  outline: string;
  primary: string;
  secondary: string;
  isDark: boolean;
  heatmapProjects: Array<{ id: string; name: string }>;
  onOpenHeatmapDetail: () => void;
  onHeatmapLoadState: (state: 'loading' | 'ready' | 'error') => void;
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

/** 任务页周条 + 青蛙日程 + 完成热力（纯展示组装；业务回调由页接线）。 */
export function TasksSchedulePane({
  logicalTodayYmd,
  dayBoundary,
  selectedYmd,
  onSelectDay,
  reloadToken,
  standaloneTodoOpenCount,
  habitItemCount,
  sectionCardStyle,
  stackedSectionStyle,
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
  showHeatmapSectionSkeleton,
  colors,
  cardBg,
  outline,
  primary,
  secondary,
  isDark,
  heatmapProjects,
  onOpenHeatmapDetail,
  onHeatmapLoadState,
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

      <View style={stackedSectionStyle}>
        {showHeatmapSectionSkeleton ? (
          <TasksHeatmapSkeleton colors={colors} cardBg={cardBg} />
        ) : null}
        <View
          style={
            showHeatmapSectionSkeleton
              ? styles.heatmapHiddenWhileSkeleton
              : undefined
          }>
          <TaskCompletionHeatmap
            logicalTodayYmd={logicalTodayYmd}
            dayBoundary={dayBoundary}
            textMain={colors.text}
            textMuted={outline}
            accentColor={primary}
            todoAccentColor={secondary}
            innerCardBg={isDark ? colors.surfaceMuted : colors.surface}
            innerBorderColor={colors.outlineStrong}
            isDark={isDark}
            reloadToken={reloadToken}
            projects={heatmapProjects}
            onOpenDetail={onOpenHeatmapDetail}
            onLoadState={onHeatmapLoadState}
          />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  heatmapHiddenWhileSkeleton: {
    opacity: 0,
    height: 0,
    overflow: 'hidden',
  },
});
