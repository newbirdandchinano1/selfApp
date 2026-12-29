/**
 * 编辑项目 · 任务树卡 + 青蛙指派锁条（1.G.2a）。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { editProjectFormStyles as styles } from '@/components/tasks/edit-project-form.styles';
import { ProjectFoldTaskTree } from '@/components/tasks/ProjectFoldTaskTree';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

function formatTaskPriorityShort(priority: number): string {
  if (priority >= 4) return 'P1';
  if (priority === 3) return 'P2';
  if (priority === 2) return 'P3';
  if (priority === 1) return 'P4';
  return '';
}

export type EditProjectTasksPaneProps = {
  animate: boolean;
  formBusy: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  hideCompletedTasks: boolean;
  onToggleHideCompleted: () => void;
  displayTaskTree: TaskTreeNode[];
  rawTaskTreeLength: number;
  logicalTodayYmd: string;
  collapsedTaskIds: Record<string, boolean>;
  formatDayLabel: (ymd: string, todayYmd: string) => string;
  onToggleCollapse: (taskId: string) => void;
  onToggleDone: (task: TaskRow) => void;
  onOpenTask: (taskId: string) => void;
  onAddTask: () => void;
  onAiPlan: () => void;
  projectFrogAssigned: boolean;
  canAiPlan: boolean;
  hasChildTasks: boolean;
  isDark: boolean;
  ink2: string;
  faint: string;
  muted: string;
  frog: string;
  line2: string;
};

export function EditProjectTasksPane({
  animate,
  formBusy,
  foldCardBg,
  foldCardBorder,
  hideCompletedTasks,
  onToggleHideCompleted,
  displayTaskTree,
  rawTaskTreeLength,
  logicalTodayYmd,
  collapsedTaskIds,
  formatDayLabel,
  onToggleCollapse,
  onToggleDone,
  onOpenTask,
  onAddTask,
  onAiPlan,
  projectFrogAssigned,
  canAiPlan,
  hasChildTasks,
  isDark,
  ink2,
  faint,
  muted,
  frog,
  line2,
}: EditProjectTasksPaneProps) {
  return (
    <>
      <FoldRiseIn animate={animate} index={3} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
        <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
          <View style={styles.treeHead}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: ink2 }}>任务树</Text>
            <Text style={{ fontSize: 10, color: faint, flex: 1 }}>可展开 / 勾选 / 进编辑</Text>
            <Pressable onPress={onToggleHideCompleted} hitSlop={6}>
              <Text style={{ fontSize: 11, color: '#8C998E' }}>
                {hideCompletedTasks ? '显示已完成' : '隐藏已完成'}
              </Text>
            </Pressable>
          </View>
          {displayTaskTree.length === 0 ? (
            <View style={[styles.emptyTree, { borderColor: foldCardBorder }]}>
              <MaterialIcons name="playlist-add-check" size={16} color={faint} />
              <Text style={{ flex: 1, fontSize: 12, color: muted }}>
                {rawTaskTreeLength === 0 ? '暂无任务，点下方加任务' : '已完成任务已隐藏'}
              </Text>
            </View>
          ) : (
            <ProjectFoldTaskTree
              nodes={displayTaskTree}
              expanded
              locked={formBusy}
              logicalTodayYmd={logicalTodayYmd}
              collapsedTaskIds={collapsedTaskIds}
              formatDayLabel={formatDayLabel}
              priorityLabel={formatTaskPriorityShort}
              onToggleCollapse={onToggleCollapse}
              onToggleDone={(task) => {
                if (formBusy) return;
                onToggleDone(task);
              }}
              onOpenTask={onOpenTask}
            />
          )}
          <View style={styles.treefoot}>
            <Pressable
              onPress={onAddTask}
              disabled={formBusy || projectFrogAssigned}
              style={({ pressed }) => [
                styles.treeAdd,
                {
                  opacity: formBusy || projectFrogAssigned ? 0.45 : pressed ? 0.8 : 1,
                },
              ]}>
              <MaterialIcons name="add" size={12} color={frog} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: frog }}>加任务</Text>
            </Pressable>
            <Pressable
              onPress={onAiPlan}
              disabled={formBusy || projectFrogAssigned || !canAiPlan}
              style={({ pressed }) => [
                styles.treeAdd,
                {
                  opacity:
                    formBusy || projectFrogAssigned || !canAiPlan ? 0.45 : pressed ? 0.8 : 1,
                },
              ]}>
              <MaterialIcons name="auto-awesome" size={12} color={frog} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: frog }}>AI 拆项目</Text>
            </Pressable>
            <Text style={{ fontSize: 10, color: faint }}>
              {projectFrogAssigned
                ? '已指派到日程，请先取消指派再加任务'
                : '未落库临时任务不能进编辑'}
            </Text>
          </View>
        </View>
      </FoldRiseIn>

      {projectFrogAssigned && !hasChildTasks ? (
        <FoldRiseIn animate={animate} index={4} duration={520} staggerMs={42} fromY={8} holdHidden={animate}>
          <View
            style={[
              styles.lockBanner,
              {
                backgroundColor: isDark ? 'rgba(245,237,224,0.12)' : 'rgba(245,237,224,0.7)',
                borderColor: isDark ? line2 : '#E4D3B9',
              },
            ]}>
            <View style={[styles.lockIcon, { backgroundColor: '#F1E3CC' }]}>
              <MaterialIcons name="lock-outline" size={14} color="#A87C3E" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#8B6B37' }}>
                已指派，不可再加任务
              </Text>
              <Text style={{ fontSize: 10, color: '#A38B63', marginTop: 2 }}>
                请先在日程中取消本项目指派，再拆分子任务
              </Text>
            </View>
          </View>
        </FoldRiseIn>
      ) : hasChildTasks ? (
        <FoldRiseIn animate={animate} index={4} duration={520} staggerMs={42} fromY={8} holdHidden={animate}>
          <View
            style={[
              styles.lockBanner,
              {
                backgroundColor: isDark ? 'rgba(245,237,224,0.12)' : 'rgba(245,237,224,0.7)',
                borderColor: isDark ? line2 : '#E4D3B9',
              },
            ]}>
            <View style={[styles.lockIcon, { backgroundColor: '#F1E3CC' }]}>
              <MaterialIcons name="lock-outline" size={14} color="#A87C3E" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#8B6B37' }}>
                项目暂不可直接指派青蛙
              </Text>
              <Text style={{ fontSize: 10, color: '#A38B63', marginTop: 2 }}>
                已有子任务；请把叶子任务放进日程
              </Text>
            </View>
            <Pressable onPress={onAddTask} style={[styles.miniChip, { backgroundColor: '#EFE6D6' }]}>
              <Text style={{ fontSize: 11, color: '#A38B63', fontWeight: '600' }}>选择叶子 ›</Text>
            </Pressable>
          </View>
        </FoldRiseIn>
      ) : null}
    </>
  );
}
