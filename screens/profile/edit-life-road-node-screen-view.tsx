/**
 * 道路节点编辑纯展示（1.D.4）：顶栏/表单 + AI 弹层。
 * 默认自动保存（防抖 + 离开前落库）；无底栏保存按钮。数据与回调来自 useEditLifeRoadNodeScreen。
 */
import { LifeRoadEditNodeAppBar } from '@/components/life-road/life-road-edit-node-chrome';
import { LifeRoadEditNodePane } from '@/components/life-road/life-road-edit-node-pane';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { AiLifeRoadAcceptanceSheet } from '@/components/profile/ai-life-road-acceptance-sheet';
import { AiLifeRoadNodeUpdateSheet } from '@/components/profile/ai-life-road-node-update-sheet';
import type { EditLifeRoadNodeScreenModel } from '@/hooks/life-road/use-edit-life-road-node-screen';
import { Stack } from 'expo-router';
import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type EditLifeRoadNodeScreenViewProps = EditLifeRoadNodeScreenModel;

export function EditLifeRoadNodeScreenView({
  lr,
  motionOn,
  insetsTop,
  insetsBottom,
  isNew,
  loading,
  title,
  note,
  status,
  rewardPointsText,
  titleLen,
  noteLen,
  kind,
  slotLabel,
  showQuarterNav,
  showMonthSection,
  calendarYear,
  month,
  nodeId,
  weekGoals,
  monthProjects,
  acceptance,
  monthAssignLineageLayers,
  itemNoun,
  directionBody,
  acceptAiOpen,
  updateAiOpen,
  acceptanceTexts,
  acceptanceCount,
  onBack,
  onDelete,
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
  setAcceptAiOpen,
  setUpdateAiOpen,
  onApplyAccept,
  onApplyNodeUpdate,
}: EditLifeRoadNodeScreenViewProps) {
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: lr.paper }]} edges={['left', 'right']}>
      <Stack.Screen
        options={{ headerShown: false, contentStyle: { backgroundColor: lr.paper } }}
      />

      <LifeRoadEditNodeAppBar
        lr={lr}
        paddingTop={insetsTop + 6}
        isNew={isNew}
        slotLabel={slotLabel}
        onBack={onBack}
        onDelete={onDelete}
      />

      {loading ? (
        <View style={[styles.loadingWrap, { backgroundColor: lr.paper }]}>
          <ActivityIndicator color={lr.pine} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: lr.paper }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <LifeRoadEditNodePane
            lr={lr}
            motionOn={motionOn}
            paddingBottom={Math.max(insetsBottom, 16) + 24}
            title={title}
            note={note}
            status={status}
            rewardPointsText={rewardPointsText}
            titleLen={titleLen}
            noteLen={noteLen}
            showQuarterNav={showQuarterNav}
            showMonthSection={showMonthSection}
            calendarYear={calendarYear}
            month={month}
            monthNodeId={nodeId}
            weekGoals={weekGoals}
            monthProjects={monthProjects}
            kind={kind}
            acceptance={acceptance}
            monthAcceptanceLineageLayers={monthAssignLineageLayers}
            itemNoun={itemNoun as '目标' | '任务'}
            onChangeTitle={onChangeTitle}
            onChangeNote={onChangeNote}
            onChangeStatus={onChangeStatus}
            onChangeRewardPointsText={onChangeRewardPointsText}
            onPressAiUpdate={onPressAiUpdate}
            onPressQuarterNav={onPressQuarterNav}
            onChangeWeekGoals={onChangeWeekGoals}
            onProjectsChanged={onProjectsChanged}
            onPressAcceptAi={onPressAcceptAi}
            onPressEditAcceptance={onPressEditAcceptance}
          />
        </KeyboardAvoidingView>
      )}

      <AiLifeRoadAcceptanceSheet
        visible={acceptAiOpen}
        onClose={() => setAcceptAiOpen(false)}
        title={title}
        note={note}
        kind={kind}
        existingAcceptance={acceptanceTexts}
        directionBody={directionBody || undefined}
        currentCount={acceptanceCount}
        onApply={onApplyAccept}
      />

      <AiLifeRoadNodeUpdateSheet
        visible={updateAiOpen}
        onClose={() => setUpdateAiOpen(false)}
        nodeSummary={{
          title,
          note,
          kind,
          status,
          acceptance: acceptanceTexts,
        }}
        onApply={onApplyNodeUpdate}
      />
    </SafeAreaView>
  );
}
