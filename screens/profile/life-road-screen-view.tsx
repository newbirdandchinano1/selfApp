/**
 * 道路主页纯展示（1.D.4）：工作台 / 全景两态，数据与回调来自 useLifeRoadScreen。
 */
import { AcceptanceAssignFromParentSheet } from '@/components/life-road/AcceptanceAssignFromParentSheet';
import { LifeRoadHubPane } from '@/components/life-road/life-road-hub-pane';
import { LifeRoadPanoramaPane } from '@/components/life-road/life-road-panorama-pane';
import { WeekGoalImportSheet } from '@/components/life-road/WeekGoalImportSheet';
import { AppIcon } from '@/components/ui/app-icon';
import { Spacing } from '@/constants/design-tokens';
import { lifeRoadType } from '@/constants/life-road-theme';
import type { LifeRoadScreenModel } from '@/hooks/life-road/use-life-road-screen';
import { LIFE_ROAD_WEEK_GOAL_TEXT_MAX } from '@/lib/life-road/life-road-weeks';
import { lifeRoadScreenStyles as styles } from '@/screens/profile/life-road-screen.styles';
import { Stack } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type LifeRoadScreenViewProps = LifeRoadScreenModel;

export function LifeRoadScreenView({
  lr,
  motionOn,
  insetsTop,
  insetsBottom,
  viewMode,
  loading,
  syncing,
  syncStamp,
  model,
  yearNow,
  monthNow,
  quarterNow,
  refreshControl,
  scrollRef,
  scrollOffsetYRef,
  monthNode,
  monthTitle,
  monthNote,
  monthProjects,
  monthProjectProgress,
  monthProjectProgressById,
  hubContextDrawerOpen,
  qPreviewTitle,
  qPreviewShort,
  currentQuarterTitle,
  currentYearTitle,
  directionBody,
  weekPagerPages,
  weekCenterKey,
  weekLoading,
  unplannedCount,
  keywords,
  selectedQuarterTab,
  revealEmptySeason,
  focusPulseId,
  unplannedProjects,
  unplannedCategories,
  unplannedTreeMap,
  reload,
  setManualMode,
  setHubContextDrawerOpen,
  setSelectedQuarterTab,
  setRevealEmptySeason,
  openDirection,
  openNode,
  openCreateCurrentMonth,
  openCreateProject,
  openAssignWeekFromMonth,
  openEditWeekGoal,
  closeAssignWeekFromMonth,
  confirmAssignWeekFromMonth,
  openCreateProjectForWeekGoal,
  openImportProjectForWeekGoal,
  weekGoalImport,
  assignWeekTarget,
  assignReGoal,
  monthAcceptance,
  monthAssignLineageLayers,
  assignTakenParentIds,
  assignBusy,
  openTaskOrProject,
  openProject,
  commitWeekCenter,
  onBack,
  onStationRef,
  currentQuarterSlot,
  currentYearBranch,
}: LifeRoadScreenViewProps) {
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: lr.paper }]} edges={['left', 'right']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View
        style={[
          styles.appBar,
          {
            paddingTop: insetsTop + 6,
            borderBottomColor: viewMode === 'panorama' ? lr.line : 'transparent',
            backgroundColor: lr.paper,
          },
        ]}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={viewMode === 'panorama' ? '返回工作台' : '返回我的'}
          hitSlop={10}
          style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, minWidth: 56 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <AppIcon name="chevron-left" size={16} color={lr.sage} />
            <Text style={{ fontSize: 12, fontWeight: '500', color: lr.sage }}>
              {viewMode === 'panorama' ? '工作台' : '我的'}
            </Text>
          </View>
        </Pressable>

        <View style={styles.appBarTitleWrap}>
          <Text style={[lifeRoadType.appTitle, { color: lr.ink, fontSize: 14 }]}>
            {viewMode === 'panorama' ? '道路全景' : '我的道路'}
          </Text>
          {viewMode === 'hub' ? (
            <Pressable
              onPress={() => void reload(true)}
              hitSlop={6}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
              {syncing ? (
                <>
                  <View style={[styles.sdot, { backgroundColor: lr.amber }]} />
                  <Text style={{ fontSize: 10, color: lr.sage }}>正在同步…</Text>
                </>
              ) : (
                <>
                  <View style={[styles.sdot, { backgroundColor: '#5F8A6E' }]} />
                  <Text style={{ fontSize: 10, color: lr.muted }}>
                    工作台 · {monthNow}月 · {syncStamp}
                  </Text>
                </>
              )}
            </Pressable>
          ) : null}
        </View>

        {viewMode === 'hub' ? (
          <Pressable
            onPress={() => setManualMode('panorama')}
            accessibilityLabel="全景"
            style={({ pressed }) => [
              styles.pillBtn,
              { backgroundColor: lr.ink, opacity: pressed ? 0.9 : 1 },
            ]}>
            <Text style={{ color: lr.onRoad, fontSize: 11, fontWeight: '600' }}>全景</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => openNode({ mode: 'create', kind: 'year', calendar_year: yearNow + 1 })}
            accessibilityLabel={`新建 ${yearNow + 1} 年`}
            hitSlop={8}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
            <Text style={{ fontSize: 11, fontWeight: '600', color: lr.amber }}>
              + {yearNow + 1}年
            </Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        ref={(node) => {
          scrollRef.current = node as unknown as typeof scrollRef.current;
        }}
        refreshControl={refreshControl}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          scrollOffsetYRef.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: insetsBottom + Spacing['6xl'],
        }}
        showsVerticalScrollIndicator={false}>
        {loading && !model ? (
          <ActivityIndicator style={{ marginTop: 40 }} color={lr.pine} />
        ) : viewMode === 'hub' ? (
          <LifeRoadHubPane
            lr={lr}
            motionOn={motionOn}
            monthNow={monthNow}
            yearNow={yearNow}
            quarterNow={quarterNow}
            monthNode={monthNode}
            monthTitle={monthTitle}
            monthNote={monthNote}
            monthProjects={monthProjects}
            monthProjectProgress={monthProjectProgress}
            hubContextDrawerOpen={hubContextDrawerOpen}
            onToggleHubContextDrawer={() => setHubContextDrawerOpen((v) => !v)}
            qPreviewTitle={qPreviewTitle}
            qPreviewShort={qPreviewShort}
            currentQuarterTitle={currentQuarterTitle}
            currentYearTitle={currentYearTitle}
            directionBody={directionBody}
            onPressQuarter={() => {
              if (currentQuarterSlot?.node) {
                openNode({ mode: 'edit', node: currentQuarterSlot.node });
              } else {
                openNode({
                  mode: 'create',
                  kind: 'quarter',
                  calendar_year: yearNow,
                  quarter: quarterNow,
                  parent_id: currentYearBranch?.node?.id ?? null,
                });
              }
            }}
            onPressYear={() => {
              if (currentYearBranch?.node) {
                openNode({ mode: 'edit', node: currentYearBranch.node });
              } else {
                openNode({ mode: 'create', kind: 'year', calendar_year: yearNow });
              }
            }}
            onPressDirection={openDirection}
            onEditMonth={() => {
              if (monthNode) openNode({ mode: 'edit', node: monthNode });
            }}
            onCreateMonth={openCreateCurrentMonth}
            weekLoading={weekLoading}
            weekPagerPages={weekPagerPages}
            weekCenterKey={weekCenterKey}
            onCommitWeekCenter={(weekKey) => {
              void commitWeekCenter(weekKey);
            }}
            onPressWeekTask={openTaskOrProject}
            onPressMountedProject={openProject}
            onPressWeekViewAll={(card) => {
              const pid =
                card.weekTasks[0]?.projectId ?? card.mountedProjects[0]?.projectId;
              if (pid) openProject(pid);
            }}
            onAssignWeekFromMonth={openAssignWeekFromMonth}
            onEditWeekGoal={openEditWeekGoal}
            onCreateProjectForWeekGoal={openCreateProjectForWeekGoal}
            onImportProjectForWeekGoal={openImportProjectForWeekGoal}
            onCreateProject={openCreateProject}
            onPressWeekSchedule={() => {
              if (monthNode) openNode({ mode: 'edit', node: monthNode });
            }}
            onPressProject={openProject}
            unplannedCount={unplannedCount}
            onPressUnplanned={() => setManualMode('panorama')}
          />
        ) : (
          <LifeRoadPanoramaPane
            lr={lr}
            motionOn={motionOn}
            model={model}
            directionBody={directionBody}
            keywords={keywords}
            selectedQuarterTab={selectedQuarterTab}
            quarterNow={quarterNow}
            monthNow={monthNow}
            revealEmptySeason={revealEmptySeason}
            focusPulseId={focusPulseId}
            monthProjectProgressById={monthProjectProgressById}
            unplannedProjects={unplannedProjects}
            unplannedCategories={unplannedCategories}
            unplannedTreeMap={unplannedTreeMap}
            onPressDirection={openDirection}
            onCreateFarther={() => openNode({ mode: 'create', kind: 'farther' })}
            onCreateMulti={() => openNode({ mode: 'create', kind: 'multi' })}
            onPressAboveNode={(node) => openNode({ mode: 'edit', node })}
            onSelectQuarterTab={setSelectedQuarterTab}
            onToggleRevealEmptySeason={() => setRevealEmptySeason((v) => !v)}
            onPressYear={(yearBranch) => {
              if (yearBranch.node) openNode({ mode: 'edit', node: yearBranch.node });
              else openNode({ mode: 'create', kind: 'year', calendar_year: yearBranch.year });
            }}
            onPressQuarter={({ year, quarter, yearNodeId, quarterNode }) => {
              if (quarterNode) openNode({ mode: 'edit', node: quarterNode });
              else
                openNode({
                  mode: 'create',
                  kind: 'quarter',
                  calendar_year: year,
                  quarter,
                  parent_id: yearNodeId,
                });
            }}
            onPressMonth={({ year, quarter, month, quarterNodeId, monthNode: node }) => {
              if (node) openNode({ mode: 'edit', node });
              else
                openNode({
                  mode: 'create',
                  kind: 'month',
                  calendar_year: year,
                  quarter,
                  month,
                  parent_id: quarterNodeId,
                });
            }}
            onPressProject={openProject}
            onStationRef={onStationRef}
          />
        )}
      </ScrollView>

      <AcceptanceAssignFromParentSheet
        visible={assignWeekTarget != null}
        onClose={closeAssignWeekFromMonth}
        onConfirm={confirmAssignWeekFromMonth}
        parentLinkMode="month"
        parentItems={monthAcceptance}
        itemNoun="任务"
        resultLabel="周目标"
        textMax={LIFE_ROAD_WEEK_GOAL_TEXT_MAX}
        namePlaceholder="本周目标名称"
        confirmLabel={
          assignBusy
            ? '写入中…'
            : assignWeekTarget?.goalId
              ? '更新本周目标'
              : '写入本周目标'
        }
        takenParentIds={assignTakenParentIds}
        initialParentId={assignReGoal?.link_item_id ?? null}
        initialName={assignReGoal?.text ?? null}
        lineageLayers={monthAssignLineageLayers}
        ink={lr.ink}
        ink3={lr.ink3}
        muted={lr.muted}
        muted2={lr.muted2}
        faint={lr.muted2}
        line={lr.line}
        pine={lr.pine}
        onRoad={lr.onRoad}
        card={lr.card}
        chipIdle={lr.chipSoft}
        chipOn={lr.sage2}
        inputBg={lr.softPanel}
      />

      <WeekGoalImportSheet
        lr={lr}
        importTarget={weekGoalImport.importTarget}
        importCategories={weekGoalImport.importCategories}
        importTreeMap={weekGoalImport.importTreeMap}
        importTreeItems={weekGoalImport.importTreeItems}
        importLoading={weekGoalImport.importLoading}
        importBusyId={weekGoalImport.importBusyId}
        onClose={weekGoalImport.closeImport}
        onImportAction={weekGoalImport.onImportAction}
        onImportTaskAction={weekGoalImport.onImportTaskAction}
        isProjectImportDisabled={weekGoalImport.isProjectImportDisabled}
        isProjectImportSelected={weekGoalImport.isProjectImportSelected}
        resolveProjectImportLabel={weekGoalImport.resolveProjectImportLabel}
        isTaskImportDisabled={weekGoalImport.isTaskImportDisabled}
        isTaskImportSelected={weekGoalImport.isTaskImportSelected}
        resolveTaskImportLabel={weekGoalImport.resolveTaskImportLabel}
        onPressProject={weekGoalImport.openProject}
        onPressTask={weekGoalImport.openTask}
      />
    </SafeAreaView>
  );
}
