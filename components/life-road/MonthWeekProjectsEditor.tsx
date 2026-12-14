/**
 * 月编辑页 · 周目标栏 + 本周项目列表（薄壳）。
 * 同一日历周可挂多条独立周目标；每条先指派自月达标再起名，项目挂到该条目。
 */
import { AcceptanceAssignFromParentSheet } from '@/components/life-road/AcceptanceAssignFromParentSheet';
import { MonthWeekGoalEntryBlock } from '@/components/life-road/MonthWeekGoalEntryBlock';
import { MonthWeekMountedList } from '@/components/life-road/MonthWeekMountedItems';
import {
  RoadProjectTaskTreeList,
} from '@/components/life-road/RoadProjectTaskTreeList';
import {
  lifeRoadType,
  type LifeRoadPalette,
} from '@/constants/life-road-theme';
import { AppIcon } from '@/components/ui/app-icon';
import type { LifeRoadAcceptanceItem } from '@/lib/life-road/life-road-acceptance';
import {
  LIFE_ROAD_WEEK_GOAL_TEXT_MAX,
  weekGoalsOf,
  type LifeRoadWeekGoalsMap,
} from '@/lib/life-road/life-road-weeks';
import {
  useMonthWeekProjectsEditor,
  type MonthWeekProjectRef,
} from '@/hooks/life-road/use-month-week-projects-editor';
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type { MonthWeekProjectRef };

type Props = {
  calendarYear: number;
  month: number;
  /** 已保存的月节点 id；新建未保存时为 null */
  monthNodeId: string | null;
  weekGoals: LifeRoadWeekGoalsMap;
  onChangeWeekGoals: (next: LifeRoadWeekGoalsMap) => void;
  /** 本月达标清单，供周目标指派 */
  monthAcceptance?: LifeRoadAcceptanceItem[];
  /** 月条目溯源：通常 `[季清单, 年清单]` */
  monthAcceptanceLineageLayers?: LifeRoadAcceptanceItem[][];
  projects: MonthWeekProjectRef[];
  onProjectsChanged: () => void;
  lr: LifeRoadPalette;
};

export function MonthWeekProjectsEditor(props: Props) {
  const model = useMonthWeekProjectsEditor(props);
  const monthAcceptanceLineageLayers = props.monthAcceptanceLineageLayers ?? [];
  const {
    lr,
    insets,
    weeks,
    monthAcceptance,
    currentWeekKey,
    expandedWeekKey,
    unassignedOpen,
    projectsByWeek,
    mountedTreeMap,
    weekGoals,
    assignTarget,
    importTarget,
    importCategories,
    importTreeMap,
    importTreeItems,
    importLoading,
    importBusyId,
    toggleWeek,
    toggleUnassigned,
    openCreate,
    openImport,
    closeImport,
    openProject,
    openTask,
    detachProject,
    detachTask,
    setWeekGoalText,
    confirmAssignFromMonth,
    clearWeekGoalEntry,
    openAssignNew,
    openAssignRe,
    closeAssign,
    goalsForWeek,
    mountedForGoal,
    orphanMountedForWeek,
    onImportAction,
    onImportTaskAction,
    isProjectImportDisabled,
    isProjectImportSelected,
    resolveProjectImportLabel,
    isTaskImportDisabled,
    isTaskImportSelected,
    resolveTaskImportLabel,
  } = model;

  /**
   * 仅本周已占用的月达标 id（跨周可重复指派同一月达标）。
   * 重新指派时排除当前条目自身。
   */
  const takenParentIds = useMemo(() => {
    const ids: string[] = [];
    const weekKey = assignTarget?.weekKey;
    if (!weekKey) return ids;
    const skipGoalId = assignTarget?.goalId?.trim() || null;
    for (const g of weekGoalsOf(weekGoals, weekKey)) {
      if (skipGoalId && g.id === skipGoalId) continue;
      const lid = g.link_item_id?.trim();
      if (lid) ids.push(lid);
    }
    return ids;
  }, [assignTarget?.goalId, assignTarget?.weekKey, weekGoals]);

  const reassignGoal = useMemo(() => {
    const goalId = assignTarget?.goalId?.trim();
    const weekKey = assignTarget?.weekKey;
    if (!goalId || !weekKey) return null;
    return weekGoalsOf(weekGoals, weekKey).find((g) => g.id === goalId) ?? null;
  }, [assignTarget?.goalId, assignTarget?.weekKey, weekGoals]);

  if (weeks.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.fieldLabel}>
          <Text style={[lifeRoadType.monoTiny, { color: lr.muted2 }]}>05</Text>
          <Text style={{ fontSize: 13, fontWeight: '600', color: lr.ink2 }}>周目标</Text>
        </View>
        <Text style={[lifeRoadType.monoTiny, { color: lr.muted2 }]}>
          {weeks.length} 周
        </Text>
      </View>
      <Text style={{ fontSize: 11, color: lr.muted, marginBottom: 8, lineHeight: 16 }}>
        同一周可多次指派自月达标、各起本周名；每条周目标下挂各自的项目。周一至周日、不跨月。
      </Text>

      {weeks.map((week) => {
        const goals = goalsForWeek(week.weekKey);
        const weekProjects = projectsByWeek.map.get(week.weekKey) ?? [];
        const orphans = orphanMountedForWeek(week.weekKey);
        const expanded = expandedWeekKey === week.weekKey;
        const isCurrent = currentWeekKey != null && week.weekKey === currentWeekKey;
        const summaryBits = [
          goals.length > 0 ? `${goals.length} 目标` : null,
          weekProjects.length > 0 ? `${weekProjects.length} 项目` : null,
        ].filter(Boolean);
        return (
          <View
            key={week.weekKey}
            style={[
              styles.weekCard,
              {
                borderColor: expanded ? lr.pine : lr.line2,
                backgroundColor: lr.chipSoft,
              },
            ]}>
            <Pressable
              onPress={() => toggleWeek(week.weekKey)}
              style={styles.weekFoldHead}
              accessibilityRole="button"
              accessibilityState={{ expanded }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.weekTitle, { color: lr.ink2, flexShrink: 1 }]} numberOfLines={1}>
                    {week.label}
                  </Text>
                  {isCurrent ? (
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: lr.onRoad,
                        backgroundColor: lr.pine,
                        overflow: 'hidden',
                        borderRadius: 6,
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                      }}>
                      本周
                    </Text>
                  ) : null}
                </View>
                {!expanded && summaryBits.length > 0 ? (
                  <Text style={{ fontSize: 10, color: lr.muted, marginTop: 2 }} numberOfLines={1}>
                    {summaryBits.join(' · ')}
                  </Text>
                ) : null}
              </View>
              <AppIcon
                name={expanded ? 'expand-less' : 'expand-more'}
                size={18}
                color={lr.sage}
              />
            </Pressable>

            {expanded ? (
              <View style={{ gap: 10 }}>
                {goals.map((goal) => {
                  const mounted = mountedForGoal(week.weekKey, goal.id);
                  return (
                    <MonthWeekGoalEntryBlock
                      key={goal.id}
                      goal={goal}
                      monthAcceptance={monthAcceptance}
                      projects={mounted.projects}
                      tasks={mounted.tasks}
                      treeMap={mountedTreeMap}
                      lr={lr}
                      onChangeText={(t) => setWeekGoalText(week.weekKey, goal.id, t)}
                      onReassign={() => openAssignRe(week.weekKey, goal.id)}
                      onClear={() => clearWeekGoalEntry(week.weekKey, goal.id)}
                      onCreate={() => openCreate(week, goal)}
                      onImport={() => void openImport(week, goal)}
                      onPressProject={openProject}
                      onPressTask={openTask}
                      onDetachProject={(p) => void detachProject(p)}
                      onDetachTask={(t) => void detachTask(t)}
                    />
                  );
                })}

                <Pressable
                  onPress={() => openAssignNew(week.weekKey)}
                  style={({ pressed }) => [
                    styles.assignBtn,
                    {
                      borderColor: lr.pine,
                      backgroundColor: lr.sage2,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: lr.pine }}>
                    + 指派自月达标
                  </Text>
                  <Text style={{ fontSize: 11, color: lr.muted2, marginTop: 2 }}>
                    {goals.length > 0
                      ? '再选月清单条目，新建另一条本周名字'
                      : '先选月清单条目，再起本周名字'}
                  </Text>
                </Pressable>

                {orphans.projects.length > 0 || orphans.tasks.length > 0 ? (
                  <View style={{ gap: 6 }}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: lr.muted }}>
                      未挂到具体周目标 · {orphans.projects.length + orphans.tasks.length}
                    </Text>
                    <MonthWeekMountedList
                      projects={orphans.projects}
                      tasks={orphans.tasks}
                      treeMap={mountedTreeMap}
                      lr={lr}
                      onPressProject={openProject}
                      onPressTask={openTask}
                      onDetachProject={(p) => void detachProject(p)}
                      onDetachTask={(t) => void detachTask(t)}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}

      {projectsByWeek.unassigned.length > 0 ? (
        <View
          style={[
            styles.weekCard,
            { borderColor: lr.line2, backgroundColor: lr.nextYearBg },
          ]}>
          <Pressable
            onPress={toggleUnassigned}
            style={styles.weekFoldHead}
            accessibilityRole="button"
            accessibilityState={{ expanded: unassignedOpen }}>
            <Text style={[styles.weekTitle, { color: lr.muted, flex: 1 }]}>
              未分周 · 仅挂月 · {projectsByWeek.unassigned.length}
            </Text>
            <AppIcon
              name={unassignedOpen ? 'expand-less' : 'expand-more'}
              size={18}
              color={lr.sage}
            />
          </Pressable>
          {unassignedOpen ? (
            <MonthWeekMountedList
              projects={projectsByWeek.unassigned}
              tasks={[]}
              treeMap={mountedTreeMap}
              lr={lr}
              onPressProject={openProject}
              onPressTask={openTask}
              onDetachProject={(p) => void detachProject(p)}
              onDetachTask={() => undefined}
            />
          ) : null}
        </View>
      ) : null}

      <Modal
        visible={importTarget != null}
        animationType="slide"
        transparent
        onRequestClose={closeImport}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={closeImport} />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: lr.card,
                paddingBottom: Math.max(insets.bottom, 14),
              },
            ]}>
            <View style={[styles.handle, { backgroundColor: lr.line2 }]} />
            <View style={styles.sheetHead}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[lifeRoadType.kickerTiny, { color: lr.clay }]}>
                  IMPORT · 引入
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: lr.ink, marginTop: 4 }}>
                  {importTarget?.weekGoalText ?? '本周目标'}
                </Text>
                <Text style={{ fontSize: 12, color: lr.muted, marginTop: 4 }}>
                  {importTarget?.week.label ?? '本周'} · 点空圈引入；√ 表示已挂本周
                </Text>
              </View>
              <Pressable onPress={closeImport} hitSlop={10}>
                <Text style={{ fontSize: 13, color: lr.muted }}>关闭</Text>
              </Pressable>
            </View>
            <ScrollView
              style={{ maxHeight: 420 }}
              contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 12 }}>
              {importLoading ? (
                <ActivityIndicator color={lr.pine} style={{ marginVertical: 24 }} />
              ) : (
                <RoadProjectTaskTreeList
                  projects={importTreeItems}
                  categories={importCategories}
                  treeMap={importTreeMap}
                  lr={lr}
                  emptyText="没有可引入的项目"
                  actionVisual="pick"
                  actionLabel={(project) => resolveProjectImportLabel(project)}
                  actionBusyId={importBusyId}
                  isProjectActionDisabled={isProjectImportDisabled}
                  isProjectActionSelected={isProjectImportSelected}
                  onAction={(item) => onImportAction(item.id)}
                  onPressProject={(item) => openProject(item.id)}
                  taskActionLabel="引入"
                  taskActionBusyId={importBusyId}
                  isTaskActionDisabled={(task, project) =>
                    isTaskImportDisabled(task, project.id)
                  }
                  isTaskActionSelected={(task, project) =>
                    isTaskImportSelected(task, project.id)
                  }
                  resolveTaskActionLabel={(task, project) =>
                    resolveTaskImportLabel(task, project.id)
                  }
                  onActionTask={onImportTaskAction}
                  onPressTask={(task) => openTask(task.id)}
                  defaultExpandProjects
                />
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <AcceptanceAssignFromParentSheet
        visible={assignTarget != null}
        onClose={closeAssign}
        onConfirm={confirmAssignFromMonth}
        parentLinkMode="month"
        parentItems={monthAcceptance}
        itemNoun="任务"
        resultLabel="周目标"
        textMax={LIFE_ROAD_WEEK_GOAL_TEXT_MAX}
        namePlaceholder="本周目标名称"
        confirmLabel={assignTarget?.goalId ? '更新本周目标' : '写入本周目标'}
        takenParentIds={takenParentIds}
        initialParentId={reassignGoal?.link_item_id ?? null}
        initialName={reassignGoal?.text ?? null}
        lineageLayers={monthAcceptanceLineageLayers}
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  weekCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  weekFoldHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 28,
  },
  weekTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  assignBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'flex-start',
  },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(20,32,26,0.32)',
  },
  sheet: {
    maxHeight: '78%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  handle: {
    width: 34,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginTop: 8,
    opacity: 0.65,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
  },
});

