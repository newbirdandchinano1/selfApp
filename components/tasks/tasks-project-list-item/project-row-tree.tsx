import { ProjectFoldTaskTree } from '@/components/tasks/ProjectFoldTaskTree';
import type { ProjectLockInfo } from '@/lib/repositories/projects/project-prerequisites';
import type { ProjectRow } from '@/hooks/bridges/repositories/projects/project.types';
import type { TaskRow } from '@/hooks/bridges/repositories/tasks/task.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { rowStyles } from './styles';

export type ProjectRowTreeProps = {
  project: ProjectRow;
  tf: TaskFoldPalette;
  outline: string;
  outlineVariant: string;
  taskUiSurfaceFrost: string;
  hasAnyTasks: boolean;
  isExpanded: boolean;
  isLocked: boolean;
  isCompleted: boolean;
  lockInfo: ProjectLockInfo | undefined;
  logicalTodayYmd: string;
  collapsedTaskIds: Record<string, boolean>;
  displayTaskTree: TaskTreeNode[];
  filterHitTaskIds: Set<string> | null;
  hideCompletedProjectTasks: boolean;
  progress: { total: number; done: number; ratio: number };
  hasFrogAssignment: boolean;
  frogAbandonedToday: boolean;
  frogAssignedBadgeText: string;
  dueDateLabel: string | null | undefined;
  dueYmd: string | null;
  isScheduleExpired: boolean;
  formatFrogAssignDayLabel: (ymd: string, todayYmd: string) => string;
  formatTaskPriorityShort: (priority: number) => string;
  onToggleTaskCollapse: (id: string) => void;
  onToggleTaskDone: (id: string) => void;
  onOpenTask: (id: string) => void;
  onLongPressTask: (task: TaskRow, projectName: string) => void;
  onBumpTaskCounter: (task: TaskRow, counterId: string, delta: number) => void;
  onProjectTaskLocked?: (lockInfo: ProjectLockInfo | undefined) => void;
  onOpenQuickAddTask: (project: ProjectRow) => void;
  onChangeHideCompleted: (hide: boolean) => void;
  onOpenProject: (id: string) => void;
  onToggleProjectExpand: (id: string) => void;
};

export function ProjectRowTree(props: ProjectRowTreeProps) {
  const {
    project, tf, outline, outlineVariant, taskUiSurfaceFrost, hasAnyTasks, isExpanded, isLocked,
    isCompleted, lockInfo, logicalTodayYmd, collapsedTaskIds, displayTaskTree, filterHitTaskIds,
    hideCompletedProjectTasks, progress, hasFrogAssignment, frogAbandonedToday, frogAssignedBadgeText,
    dueDateLabel, dueYmd, isScheduleExpired, formatFrogAssignDayLabel, formatTaskPriorityShort,
    onToggleTaskCollapse, onToggleTaskDone, onOpenTask, onLongPressTask, onBumpTaskCounter,
    onProjectTaskLocked, onOpenQuickAddTask, onChangeHideCompleted, onOpenProject, onToggleProjectExpand,
  } = props;

  return (
    <>
                  {hasAnyTasks ? (
                    <View style={rowStyles.projectFoldTreeWrap}>
                      {displayTaskTree.length === 0 ? (
                        isExpanded ? (
                          <Text style={[rowStyles.projectTaskEmpty, { color: outline }]}>
                            已完成任务已隐藏，取消勾选「隐藏已完成任务」可查看
                          </Text>
                        ) : null
                      ) : (
                        <ProjectFoldTaskTree
                          nodes={displayTaskTree}
                          expanded={isExpanded}
                          locked={isLocked}
                          logicalTodayYmd={logicalTodayYmd}
                          collapsedTaskIds={collapsedTaskIds}
                          formatDayLabel={formatFrogAssignDayLabel}
                          priorityLabel={formatTaskPriorityShort}
                          highlightTaskIds={filterHitTaskIds}
                          onToggleCollapse={onToggleTaskCollapse}
                          onToggleDone={(task) => {
                            if (isLocked) {
                              onProjectTaskLocked?.(lockInfo);
                              return;
                            }
                            onToggleTaskDone(task.id);
                          }}
                          onOpenTask={onOpenTask}
                          onLongPressTask={(task) => {
                            if (isLocked) {
                              onProjectTaskLocked?.(lockInfo);
                              return;
                            }
                            onLongPressTask(task, project.name);
                          }}
                          onBumpCounter={onBumpTaskCounter}
                        />
                      )}
                      {isExpanded ? (
                        <View style={rowStyles.projectTreeFoot}>
                          <Pressable
                            onPress={() => onOpenQuickAddTask(project)}
                            hitSlop={6}
                            style={({ pressed }) => [
                              rowStyles.projectTreeFootAdd,
                              pressed && { opacity: 0.75 },
                            ]}>
                            <MaterialIcons name="add" size={12} color={tf.frog} />
                            <Text style={[rowStyles.projectTreeFootAddText, { color: tf.frog }]}>
                              加任务
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              onChangeHideCompleted(!hideCompletedProjectTasks)
                            }
                            hitSlop={6}>
                            <Text style={{ fontSize: 11, color: tf.muted }}>
                              {hideCompletedProjectTasks ? '显示已完成' : '隐藏已完成'}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => onOpenProject(project.id)}
                            hitSlop={6}
                            style={{ marginLeft: 'auto' }}>
                            <Text style={{ fontSize: 11, color: tf.faint }}>
                              指派青蛙 · 详情 ›
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                      <Pressable
                        onPress={() => {
                          if (hasAnyTasks) onToggleProjectExpand(project.id);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isExpanded
                            ? `收起任务树，${progress.done} / ${progress.total} 任务`
                            : `展开任务树，${progress.done} / ${progress.total} 任务`
                        }
                        style={({ pressed }) => [
                          rowStyles.projectFoldFoot,
                          { borderTopColor: tf.line, opacity: pressed ? 0.85 : 1 },
                        ]}>
                        {hasFrogAssignment && !isCompleted ? (
                          <View
                            style={[
                              rowStyles.projectFrogChip,
                              {
                                backgroundColor: frogAbandonedToday ? tf.rose2 : tf.lily2,
                              },
                            ]}>
                            <MaterialIcons
                              name={frogAbandonedToday ? 'block' : 'eco'}
                              size={11}
                              color={frogAbandonedToday ? tf.rose : tf.frog}
                            />
                            <Text
                              style={{
                                fontSize: 10,
                                color: frogAbandonedToday ? tf.rose : '#557A51',
                                fontWeight: '700',
                              }}>
                              {frogAssignedBadgeText}
                            </Text>
                          </View>
                        ) : null}
                        <MaterialIcons
                          name={isExpanded ? 'expand-less' : 'expand-more'}
                          size={16}
                          color={tf.faint}
                        />
                        <Text style={{ fontSize: 11, color: tf.faint }}>
                          {progress.done} / {progress.total} 任务
                        </Text>
                        <View style={{ marginLeft: 'auto', flexDirection: 'row', gap: 8 }}>
                          {(project.priority ?? 0) >= 1 ? (
                            <Text style={{ fontSize: 11, color: tf.muted }}>
                              {formatTaskPriorityShort(project.priority ?? 0)}
                            </Text>
                          ) : null}
                          {dueDateLabel ? (
                            <Text style={{ fontSize: 11, color: isScheduleExpired ? tf.rose : tf.muted }}>
                              {dueYmd
                                ? `${Number(dueYmd.slice(5, 7))}/${Number(dueYmd.slice(8, 10))}`
                                : dueDateLabel}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    </View>
                  ) : (
                    <View
                      style={[
                        rowStyles.projectTaskBody,
                        {
                          borderTopColor: outlineVariant,
                          backgroundColor: taskUiSurfaceFrost,
                        },
                      ]}>
                      <Text style={[rowStyles.projectTaskEmpty, { color: outline }]}>暂无任务</Text>
                    </View>
                  )}
    </>
  );
}
