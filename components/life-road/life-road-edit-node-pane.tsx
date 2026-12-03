/**
 * 道路节点编辑：表单主体分区组合（纯展示）。
 */
import { LifeRoadEditNodeAiHero } from '@/components/life-road/life-road-edit-node-ai-hero';
import { LifeRoadEditNodeFormBasics } from '@/components/life-road/life-road-edit-node-form-basics';
import {
  LifeRoadEditNodeLegacyAcceptance,
  LifeRoadEditNodeMonthSection,
  LifeRoadEditNodeQuarterNav,
} from '@/components/life-road/life-road-edit-node-sections';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import type { MonthWeekProjectRef } from '@/components/life-road/MonthWeekProjectsEditor';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import type {
  LifeRoadAcceptanceItem,
  LifeRoadAcceptancePriority,
} from '@/lib/life-road/life-road-acceptance';
import type {
  LifeRoadNodeKind,
  LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import type { LifeRoadWeekGoalsMap } from '@/lib/life-road/life-road-weeks';
import React from 'react';
import { ScrollView } from 'react-native';

export type LifeRoadEditNodePaneProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  paddingBottom: number;
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  rewardPointsText: string;
  titleLen: number;
  noteLen: number;
  showQuarterNav: boolean;
  showMonthSection: boolean;
  calendarYear: number | null;
  month: number | null | undefined;
  monthNodeId: string | null;
  weekGoals: LifeRoadWeekGoalsMap;
  monthProjects: MonthWeekProjectRef[];
  kind: LifeRoadNodeKind;
  acceptance: LifeRoadAcceptanceItem[];
  monthAcceptanceLineageLayers?: LifeRoadAcceptanceItem[][];
  itemNoun: '目标' | '任务';
  onChangeTitle: (text: string) => void;
  onChangeNote: (text: string) => void;
  onChangeStatus: (status: LifeRoadNodeStatus) => void;
  onChangeRewardPointsText: (text: string) => void;
  onPressAiUpdate: () => void;
  onPressQuarterNav: () => void;
  onChangeWeekGoals: (next: LifeRoadWeekGoalsMap) => void;
  onProjectsChanged: () => void;
  onPressAcceptAi: () => void;
  onPressEditAcceptance: (priority: LifeRoadAcceptancePriority) => void;
};

export function LifeRoadEditNodePane({
  lr,
  motionOn,
  paddingBottom,
  title,
  note,
  status,
  rewardPointsText,
  titleLen,
  noteLen,
  showQuarterNav,
  showMonthSection,
  calendarYear,
  month,
  monthNodeId,
  weekGoals,
  monthProjects,
  kind,
  acceptance,
  monthAcceptanceLineageLayers = [],
  itemNoun,
  onChangeTitle,
  onChangeNote,
  onChangeStatus,
  onChangeRewardPointsText,
  onPressAiUpdate,
  onPressQuarterNav,
  onChangeWeekGoals,
  onProjectsChanged,
  onPressAcceptAi,
  onPressEditAcceptance,
}: LifeRoadEditNodePaneProps) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: lr.paper }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.scroll, { paddingBottom }]}
      showsVerticalScrollIndicator={false}>
      <LifeRoadEditNodeFormBasics
        lr={lr}
        motionOn={motionOn}
        title={title}
        note={note}
        status={status}
        rewardPointsText={rewardPointsText}
        titleLen={titleLen}
        noteLen={noteLen}
        onChangeTitle={onChangeTitle}
        onChangeNote={onChangeNote}
        onChangeStatus={onChangeStatus}
        onChangeRewardPointsText={onChangeRewardPointsText}
      />

      <LifeRoadEditNodeLegacyAcceptance
        lr={lr}
        motionOn={motionOn}
        kind={kind}
        acceptance={acceptance}
        itemNoun={itemNoun}
        titleReady={Boolean(title.trim())}
        onPressAi={onPressAcceptAi}
        onPressPriority={onPressEditAcceptance}
      />

      <LifeRoadEditNodeAiHero
        lr={lr}
        motionOn={motionOn}
        enabled={Boolean(title.trim())}
        onPress={onPressAiUpdate}
      />

      <LifeRoadEditNodeQuarterNav
        lr={lr}
        motionOn={motionOn}
        visible={showQuarterNav}
        onPress={onPressQuarterNav}
      />

      {showMonthSection && calendarYear != null && month != null ? (
        <LifeRoadEditNodeMonthSection
          lr={lr}
          motionOn={motionOn}
          visible
          calendarYear={calendarYear}
          month={month}
          monthNodeId={monthNodeId}
          weekGoals={weekGoals}
          onChangeWeekGoals={onChangeWeekGoals}
          monthAcceptance={acceptance}
          monthAcceptanceLineageLayers={monthAcceptanceLineageLayers}
          projects={monthProjects}
          onProjectsChanged={onProjectsChanged}
        />
      ) : null}
    </ScrollView>
  );
}
