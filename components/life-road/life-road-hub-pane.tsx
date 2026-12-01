/**
 * 道路「当前月工作台」Hub：组合月目标 Hero、本周推进、本月项目（纯展示）。
 */
import { LifeRoadHubMonthHero } from '@/components/life-road/life-road-hub-month-hero';
import { LifeRoadHubProjectsPane } from '@/components/life-road/life-road-hub-projects-pane';
import { LifeRoadHubWeekPane } from '@/components/life-road/life-road-hub-week-pane';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import type { RoadProjectRef } from '@/lib/life-road/life-road-tree';
import type {
  RoadWeekTaskItem,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import React from 'react';

function isTaskDone(status: string): boolean {
  return status === 'done' || status === 'completed';
}

export type LifeRoadHubPaneProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  monthNow: number;
  yearNow: number;
  quarterNow: number;
  monthNode: LifeRoadNodeRow | null;
  monthTitle: string;
  monthNote: string;
  monthProjects: RoadProjectRef[];
  hubContextDrawerOpen: boolean;
  onToggleHubContextDrawer: () => void;
  qPreviewTitle: string;
  qPreviewShort: string;
  currentQuarterTitle: string;
  currentYearTitle: string;
  directionBody: string;
  onPressQuarter: () => void;
  onPressYear: () => void;
  onPressDirection: () => void;
  onEditMonth: () => void;
  onCreateMonth: () => void;
  weekRangeLabel: string;
  weekTasks: RoadWeekTaskItem[];
  weekEmptyReason: RoadWeekTasksEmptyReason;
  weekLoading: boolean;
  onPressWeekTask: (item: RoadWeekTaskItem) => void;
  onPressWeekViewAll: () => void;
  onCreateProject: () => void;
  onPressWeekSchedule: () => void;
  onPressProject: (projectId: string) => void;
  unplannedCount: number;
  onPressUnplanned: () => void;
};

export function LifeRoadHubPane({
  lr,
  motionOn,
  monthNow,
  yearNow,
  quarterNow,
  monthNode,
  monthTitle,
  monthNote,
  monthProjects,
  hubContextDrawerOpen,
  onToggleHubContextDrawer,
  qPreviewTitle,
  qPreviewShort,
  currentQuarterTitle,
  currentYearTitle,
  directionBody,
  onPressQuarter,
  onPressYear,
  onPressDirection,
  onEditMonth,
  onCreateMonth,
  weekRangeLabel,
  weekTasks,
  weekEmptyReason,
  weekLoading,
  onPressWeekTask,
  onPressWeekViewAll,
  onCreateProject,
  onPressWeekSchedule,
  onPressProject,
  unplannedCount,
  onPressUnplanned,
}: LifeRoadHubPaneProps) {
  const weekDoneCount = weekTasks.filter((t) => isTaskDone(t.status)).length;
  const weekTotal = weekTasks.length;
  const weekProgressPct = weekTotal ? Math.round((weekDoneCount / weekTotal) * 100) : 0;

  return (
    <>
      <LifeRoadHubMonthHero
        lr={lr}
        motionOn={motionOn}
        monthNow={monthNow}
        quarterNow={quarterNow}
        yearNow={yearNow}
        monthNode={monthNode}
        monthTitle={monthTitle}
        monthNote={monthNote}
        hubContextDrawerOpen={hubContextDrawerOpen}
        qPreviewTitle={qPreviewTitle}
        qPreviewShort={qPreviewShort}
        quarterTitle={currentQuarterTitle}
        yearTitle={currentYearTitle}
        directionBody={directionBody}
        onEditMonth={onEditMonth}
        onCreateMonth={onCreateMonth}
        onToggleContextDrawer={onToggleHubContextDrawer}
        onOpenDirection={onPressDirection}
        onPressQuarter={onPressQuarter}
        onPressYear={onPressYear}
      />
      <LifeRoadHubWeekPane
        lr={lr}
        motionOn={motionOn}
        weekRangeLabel={weekRangeLabel}
        weekDoneCount={weekDoneCount}
        weekTotal={weekTotal}
        weekProgressPct={weekProgressPct}
        weekLoading={weekLoading}
        weekTasks={weekTasks}
        weekEmptyReason={weekEmptyReason}
        onPressViewAll={onPressWeekViewAll}
        onPressTask={onPressWeekTask}
      />
      <LifeRoadHubProjectsPane
        lr={lr}
        motionOn={motionOn}
        hasMonthNode={!!monthNode}
        monthProjects={monthProjects}
        unplannedCount={unplannedCount}
        onCreateProject={onCreateProject}
        onOpenWeekSchedule={onPressWeekSchedule}
        onPressProject={onPressProject}
        onManageUnplanned={onPressUnplanned}
      />
    </>
  );
}
