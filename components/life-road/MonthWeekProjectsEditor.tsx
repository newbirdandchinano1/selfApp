/**
 * 月编辑页 · 周目标栏 + 本周项目列表（薄壳，2.I.9）。
 * 读写/引入编排在 useMonthWeekProjectsEditor。
 */
import { MonthWeekMountedList } from '@/components/life-road/MonthWeekMountedItems';
import {
  RoadProjectTaskTreeList,
} from '@/components/life-road/RoadProjectTaskTreeList';
import {
  lifeRoadType,
  type LifeRoadPalette,
} from '@/constants/life-road-theme';
import { AppIcon } from '@/components/ui/app-icon';
import type { LifeRoadWeekGoalEntry } from '@/lib/life-road/life-road-weeks';
import {
  useMonthWeekProjectsEditor,
  type MonthWeekProjectRef,
} from '@/hooks/life-road/use-month-week-projects-editor';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export type { MonthWeekProjectRef };

type Props = {
  calendarYear: number;
  month: number;
  /** 已保存的月节点 id；新建未保存时为 null */
  monthNodeId: string | null;
  weekGoals: Record<string, LifeRoadWeekGoalEntry>;
  onChangeWeekGoals: (next: Record<string, LifeRoadWeekGoalEntry>) => void;
  projects: MonthWeekProjectRef[];
  onProjectsChanged: () => void;
  lr: LifeRoadPalette;
};

export function MonthWeekProjectsEditor(props: Props) {
  const model = useMonthWeekProjectsEditor(props);
  const {
    lr,
    insets,
    weeks,
    weekGoals,
    currentWeekKey,
    expandedWeekKey,
    unassignedOpen,
    projectsByWeek,
    tasksByWeek,
    mountedTreeMap,
    importWeek,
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
    setWeekText,
    onImportAction,
    onImportTaskAction,
    isProjectImportDisabled,
    isProjectImportSelected,
    resolveProjectImportLabel,
    isTaskImportDisabled,
    isTaskImportSelected,
    resolveTaskImportLabel,
  } = model;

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
        统一规则：周一至周日、不跨月，月初/月末残段各自成栏。栏下可新建项目，或引入项目 / 任务 /
        子任务。
      </Text>

      {weeks.map((week) => {
        const goal = weekGoals[week.weekKey];
        const weekProjects = projectsByWeek.map.get(week.weekKey) ?? [];
        const weekTasks = tasksByWeek.get(week.weekKey) ?? [];
        const expanded = expandedWeekKey === week.weekKey;
        const isCurrent = currentWeekKey != null && week.weekKey === currentWeekKey;
        const summaryBits = [
          goal?.text?.trim() ? '有目标' : null,
          weekProjects.length > 0 ? `${weekProjects.length} 项目` : null,
          weekTasks.length > 0 ? `${weekTasks.length} 任务` : null,
        ].filter(Boolean);
        return (
          <View
            key={week.weekKey}
            style={[
              styles.weekCard,
              {
                borderColor: expanded ? lr.pine : lr.line,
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
                  <Text style={[styles.weekTitle, { color: lr.pine, flexShrink: 1 }]} numberOfLines={1}>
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
              <>
                <TextInput
                  value={goal?.text ?? ''}
                  onChangeText={(t) => setWeekText(week.weekKey, t)}
                  placeholder="本周目标（可选）"
                  placeholderTextColor={lr.muted2}
                  style={[
                    styles.weekInput,
                    {
                      color: lr.ink3,
                      borderColor: lr.line,
                      backgroundColor: lr.softPanel,
                    },
                  ]}
                />
                <View style={styles.projHead}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: lr.ink3 }}>
                    本周挂载 · {weekProjects.length + weekTasks.length}
                  </Text>
                  <View style={styles.projActions}>
                    <Pressable
                      onPress={() => openCreate(week)}
                      style={[styles.miniBtn, { borderColor: lr.pine }]}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: lr.pine }}>
                        新建
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void openImport(week)}
                      style={[styles.miniBtn, { borderColor: lr.line }]}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: lr.ink3 }}>
                        引入
                      </Text>
                    </Pressable>
                  </View>
                </View>
                {weekProjects.length === 0 && weekTasks.length === 0 ? (
                  <Text style={{ fontSize: 11, color: lr.muted, fontStyle: 'italic' }}>
                    暂无项目或任务 · 点「引入」可从任务树挂入
                  </Text>
                ) : (
                  <MonthWeekMountedList
                    projects={weekProjects}
                    tasks={weekTasks}
                    treeMap={mountedTreeMap}
                    lr={lr}
                    onPressProject={openProject}
                    onPressTask={openTask}
                    onDetachProject={(p) => void detachProject(p)}
                    onDetachTask={(t) => void detachTask(t)}
                  />
                )}
              </>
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
        visible={importWeek != null}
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
                  {importWeek?.label ?? '本周'}
                </Text>
                <Text style={{ fontSize: 12, color: lr.muted, marginTop: 4 }}>
                  点空圈引入；√ 表示已挂本周。整挂项目与单独挂任务互斥（灰圈=不可选）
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
  weekInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  projHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  projActions: { flexDirection: 'row', gap: 6 },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },  backdrop: {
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
