/**
 * 道路「全景」：总方向 / 今年之上 / 年季月站 / 未规划（纯展示组合）。
 */
import { LifeRoadPanoramaAbove } from '@/components/life-road/life-road-panorama-above';
import { LifeRoadPanoramaNorth } from '@/components/life-road/life-road-panorama-north';
import { LifeRoadPanoramaUnplanned } from '@/components/life-road/life-road-panorama-unplanned';
import {
  LifeRoadPanoramaYearMetro,
  type MeasurableStationHost,
} from '@/components/life-road/life-road-panorama-year-metro';
import type { RoadProjectTreeItem } from '@/components/life-road/RoadProjectTaskTreeList';
import { FoldRiseIn } from '@/hooks/fold-motion';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import type { MonthProjectProgress } from '@/lib/life-road/month-project-progress';
import type { RoadMindMapModel, RoadYearBranch } from '@/lib/life-road/life-road-tree';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import React from 'react';
import { View } from 'react-native';

export type LifeRoadPanoramaPaneProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  model: RoadMindMapModel | null;
  directionBody: string;
  keywords: string[];
  selectedQuarterTab: number;
  quarterNow: number;
  monthNow: number;
  revealEmptySeason: boolean;
  focusPulseId: string | null;
  monthProjectProgressById: Record<string, MonthProjectProgress>;
  unplannedProjects: RoadProjectTreeItem[];
  unplannedCategories: ProjectCategoryRow[];
  unplannedTreeMap: Record<string, TaskTreeNode[]>;
  onPressDirection: () => void;
  onCreateFarther: () => void;
  onCreateMulti: () => void;
  onPressAboveNode: (node: LifeRoadNodeRow) => void;
  onSelectQuarterTab: (q: 1 | 2 | 3 | 4) => void;
  onToggleRevealEmptySeason: () => void;
  onPressYear: (yearBranch: RoadYearBranch) => void;
  onPressQuarter: (args: {
    year: number;
    quarter: number;
    yearNodeId: string | null;
    quarterNode: LifeRoadNodeRow | null;
  }) => void;
  onPressMonth: (args: {
    year: number;
    quarter: number;
    month: number;
    quarterNodeId: string | null;
    monthNode: LifeRoadNodeRow | null;
  }) => void;
  onPressProject: (projectId: string) => void;
  onStationRef: (stationId: string, host: MeasurableStationHost | null) => void;
};

export function LifeRoadPanoramaPane({
  lr,
  motionOn,
  model,
  directionBody,
  keywords,
  selectedQuarterTab,
  quarterNow,
  monthNow,
  revealEmptySeason,
  focusPulseId,
  monthProjectProgressById,
  unplannedProjects,
  unplannedCategories,
  unplannedTreeMap,
  onPressDirection,
  onCreateFarther,
  onCreateMulti,
  onPressAboveNode,
  onSelectQuarterTab,
  onToggleRevealEmptySeason,
  onPressYear,
  onPressQuarter,
  onPressMonth,
  onPressProject,
  onStationRef,
}: LifeRoadPanoramaPaneProps) {
  return (
    <>
      <LifeRoadPanoramaNorth
        lr={lr}
        motionOn={motionOn}
        directionBody={directionBody}
        keywords={keywords}
        onPressDirection={onPressDirection}
      />

      <LifeRoadPanoramaAbove
        lr={lr}
        motionOn={motionOn}
        nodes={model?.aboveYear ?? []}
        onCreateFarther={onCreateFarther}
        onCreateMulti={onCreateMulti}
        onPressNode={onPressAboveNode}
      />

      <FoldRiseIn animate={motionOn} index={4} fromY={10}>
        <View style={{ gap: 14, marginTop: 6 }}>
          {(model?.years ?? []).map((yb) => (
            <LifeRoadPanoramaYearMetro
              key={`metro:${yb.year}`}
              lr={lr}
              yearBranch={yb}
              selectedQuarterTab={selectedQuarterTab}
              quarterNow={quarterNow}
              monthNow={monthNow}
              revealEmptySeason={revealEmptySeason}
              focusPulseId={focusPulseId}
              monthProjectProgressById={monthProjectProgressById}
              onSelectQuarterTab={onSelectQuarterTab}
              onToggleRevealEmptySeason={onToggleRevealEmptySeason}
              onPressYear={onPressYear}
              onPressQuarter={onPressQuarter}
              onPressMonth={onPressMonth}
              onPressProject={onPressProject}
              onStationRef={onStationRef}
            />
          ))}
        </View>
      </FoldRiseIn>

      <LifeRoadPanoramaUnplanned
        lr={lr}
        projects={unplannedProjects}
        categories={unplannedCategories}
        treeMap={unplannedTreeMap}
        onPressProject={onPressProject}
      />
    </>
  );
}
