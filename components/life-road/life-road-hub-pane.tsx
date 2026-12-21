/**
 * 道路「当前月工作台」Hub：组合月目标 Hero、本周推进、本月项目（纯展示）。
 */
import { LifeRoadHubMonthHero } from '@/components/life-road/life-road-hub-month-hero';
import { LifeRoadHubProjectsPane } from '@/components/life-road/life-road-hub-projects-pane';
import { LifeRoadHubWeekPane } from '@/components/life-road/life-road-hub-week-pane';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import type { LifeRoadHubWeekCard } from '@/hooks/life-road/life-road-road-aggregation';
import type { MonthProjectProgress } from '@/lib/life-road/month-project-progress';
import type { RoadProjectRef } from '@/lib/life-road/life-road-tree';
import type { RoadWeekTaskItem } from '@/lib/life-road/road-week-tasks';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import React from 'react';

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
  monthProjectProgress: MonthProjectProgress;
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
  weekLoading: boolean;
  weekPagerPages: LifeRoadHubWeekCard[];
  weekCenterKey: string;
  onCommitWeekCenter: (weekKey: string) => void;
  onPressWeekTask: (item: RoadWeekTaskItem) => void;
  onPressMountedProject: (projectId: string) => void;
  onPressWeekViewAll: (card: LifeRoadHubWeekCard) => void;
  onAssignWeekFromMonth: (card: LifeRoadHubWeekCard) => void;
  onEditWeekGoal: (input: { weekKey: string; weekGoalId: string }) => void;
  onCreateProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
  }) => void;
  onImportProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
    weekLabel: string;
  }) => void;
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
  monthProjectProgress,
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
  weekLoading,
  weekPagerPages,
  weekCenterKey,
  onCommitWeekCenter,
  onPressWeekTask,
  onPressMountedProject,
  onPressWeekViewAll,
  onAssignWeekFromMonth,
  onEditWeekGoal,
  onCreateProjectForWeekGoal,
  onImportProjectForWeekGoal,
  onCreateProject,
  onPressWeekSchedule,
  onPressProject,
  unplannedCount,
  onPressUnplanned,
}: LifeRoadHubPaneProps) {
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
        monthProjectProgress={monthProjectProgress}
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
        weekLoading={weekLoading}
        weekPagerPages={weekPagerPages}
        weekCenterKey={weekCenterKey}
        onCommitWeekCenter={onCommitWeekCenter}
        onPressViewAll={onPressWeekViewAll}
        onPressTask={onPressWeekTask}
        onPressMountedProject={onPressMountedProject}
        onAssignFromMonth={onAssignWeekFromMonth}
        onEditWeekGoal={onEditWeekGoal}
        onCreateProjectForWeekGoal={onCreateProjectForWeekGoal}
        onImportProjectForWeekGoal={onImportProjectForWeekGoal}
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
