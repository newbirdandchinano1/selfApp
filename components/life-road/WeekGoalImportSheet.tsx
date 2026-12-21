/**
 * 周目标引入项目/任务底部弹层（Hub 本周推进 + 月编辑共用）。
 */
import {
  RoadProjectTaskTreeList,
  type RoadProjectTreeItem,
} from '@/components/life-road/RoadProjectTaskTreeList';
import {
  lifeRoadType,
  type LifeRoadPalette,
} from '@/constants/life-road-theme';
import type { WeekGoalImportTarget } from '@/hooks/life-road/use-week-goal-import';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import type { TaskTreeNode } from '@/hooks/bridges/repositories/tasks/task';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type WeekGoalImportSheetProps = {
  lr: LifeRoadPalette;
  importTarget: WeekGoalImportTarget | null;
  importCategories: ProjectCategoryRow[];
  importTreeMap: Record<string, TaskTreeNode[]>;
  importTreeItems: RoadProjectTreeItem[];
  importLoading: boolean;
  importBusyId: string | null;
  onClose: () => void;
  onImportAction: (itemId: string) => void;
  onImportTaskAction: (task: TaskTreeNode, project: RoadProjectTreeItem) => void;
  isProjectImportDisabled: (project: RoadProjectTreeItem) => boolean;
  isProjectImportSelected: (project: RoadProjectTreeItem) => boolean;
  resolveProjectImportLabel: (project: RoadProjectTreeItem) => string;
  isTaskImportDisabled: (task: TaskTreeNode, projectId: string) => boolean;
  isTaskImportSelected: (task: TaskTreeNode, projectId: string) => boolean;
  resolveTaskImportLabel: (task: TaskTreeNode, projectId: string) => string;
  onPressProject: (id: string) => void;
  onPressTask: (id: string) => void;
};

export function WeekGoalImportSheet({
  lr,
  importTarget,
  importCategories,
  importTreeMap,
  importTreeItems,
  importLoading,
  importBusyId,
  onClose,
  onImportAction,
  onImportTaskAction,
  isProjectImportDisabled,
  isProjectImportSelected,
  resolveProjectImportLabel,
  isTaskImportDisabled,
  isTaskImportSelected,
  resolveTaskImportLabel,
  onPressProject,
  onPressTask,
}: WeekGoalImportSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={importTarget != null}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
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
                {importTarget?.weekLabel ?? '本周'} · 点空圈引入；√ 表示已挂本周
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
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
                onPressProject={(item) => onPressProject(item.id)}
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
                onPressTask={(task) => onPressTask(task.id)}
                defaultExpandProjects
              />
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
