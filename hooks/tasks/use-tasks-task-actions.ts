/**
 * 任务完成 / 计数器 / 展开折叠用例。
 * 主 Hook（use-tasks-screen）只接线本 Hook 导出的 handlers / 态。
 */
import { updateTaskInProjectTree } from '@/hooks/tasks/tasks-tree-utils';
import { writeTaskPatchToApi } from '@/hooks/tasks/tasks-entity-writes';
import { reactivateInboxCompletedProjectsWithOpenTasks } from '@/hooks/tasks/tasks-project-mutations';
import { toast, Alert } from '@/lib/app-feedback';
import { notifyCompletionCelebration } from '@/lib/completion-celebration-events';
import { suppressPointsEarnedToastForMs } from '@/lib/points-earned-toast-events';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import {
  getFrogAssignedOn,
  isFrogAssignedOn,
} from '@/lib/tasks/frog-assignment';
import { clearFrogSessionCompletedOn } from '@/lib/tasks/long-term-task';
import { isLeafProjectWithoutTasks } from '@/lib/tasks/project-frog';
import {
  fetchProjectsListForProject,
  mergeProjectTaskTreeMaps,
} from '@/lib/tasks/projects-list-api';
import { isProjectInInboxCategory } from '@/lib/repositories/projects/constants';
import {
  getProjectById,
  getProjectCategories,
} from '@/lib/repositories/projects/project';
import type { ProjectLockInfo } from '@/lib/repositories/projects/project-prerequisites';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import {
  isProjectTerminalStatus,
  normalizeProjectStatus,
} from '@/lib/repositories/projects/project.types';
import { insertFrogCompletionEvent } from '@/lib/repositories/tasks/frog-completion-events';
import {
  cascadeParentTaskStatusAfterChildChange,
  getTasksByProjectId,
  type TaskTreeNode,
} from '@/lib/repositories/tasks/task';
import { insertTaskExecutionEvent } from '@/lib/repositories/tasks/task-execution-events';
import {
  bumpProgressCounter,
  evaluateProgressCounters,
  formatTaskCounterIncompleteConfirmMessage,
  mergeProgressCountersIntoExtraData,
  parseProgressCounters,
} from '@/lib/repositories/progress/progress-counters';
import {
  completeTasksBoundToHabitIfGoalMet,
  type CompleteTasksBoundToHabitResult,
} from '@/lib/repositories/tasks/task-habit-binding';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  isTaskShelvedStatus,
  isTaskTerminalStatus,
} from '@/lib/repositories/tasks/task.types';
import { isStandaloneTodoTask } from '@/lib/tasks/standalone-todo-task';
import {
  patchExtraDataOnRepeatTaskComplete,
  patchExtraDataOnRepeatTaskReopen,
  taskHasRepeatingSchedule,
} from '@/lib/tasks/task-repeat-rollover';
import { sortStandaloneTodosLocally } from '@/lib/services';
import {
  alertProjectTaskLocked,
  countDirectChildTasks,
  findTaskNodeInTree,
  findTaskRowInProjectTreeMap,
  isProjectInboxProgressComplete,
  isTaskInProjectListScope,
  promptProjectCompletionWithHabitGate,
  sortProjectTaskTreeMap,
} from '@/hooks/tasks/tasks-screen-helpers';
import React from 'react';
import { LayoutAnimation } from 'react-native';

export type UseTasksTaskActionsParams = {
  logicalTodayYmd: string;
  projects: ProjectRow[];
  projectTaskTreeMap: Record<string, TaskTreeNode[]>;
  setProjectTaskTreeMap: React.Dispatch<React.SetStateAction<Record<string, TaskTreeNode[]>>>;
  setStandaloneTodos: React.Dispatch<React.SetStateAction<TaskRow[]>>;
  setMatrixWeekTasks: React.Dispatch<React.SetStateAction<TaskRow[]>>;
  setExpandedProjectIds: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setExpandedHabitSections: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  hideCompletedProjectTasks: boolean;
  saveExpandedProjectState: (next: Record<string, boolean>) => void | Promise<void>;
  lockedProjectIds: Set<string>;
  projectLockMap: Map<string, ProjectLockInfo>;
  findVisibleTask: (taskId: string) => TaskRow | undefined;
  patchVisibleTask: (
    taskId: string,
    patch: Partial<TaskRow> | ((row: TaskRow) => TaskRow),
  ) => void;
  markPageDirty: () => void;
  loadTasks: (opts?: { forceLocal?: boolean }) => Promise<unknown>;
  loadProjects: () => Promise<ProjectRow[]>;
  loadProjectTasks: (
    rows: ProjectRow[],
    opts?: {
      forceRefresh?: boolean;
      generation?: number;
      preloadedTasks?: import('@/lib/repositories/tasks/task.types').TaskRow[];
    },
  ) => Promise<unknown>;
  reloadProjectTasksFromLocal: () => Promise<unknown>;
  scheduleHeatmapReload: () => void;
  schedulePostMutationSync: (opts: {
    frogs?: boolean;
    tasks?: boolean;
    projectTasks?: boolean;
    projects?: boolean;
  }) => void;
  grantTaskPointsWithToast: (
    taskId: string,
    direction: 'earn' | 'undo',
    extraData?: string | null,
  ) => Promise<number | void>;
  promptProjectCompletionDisposition: (
    project: ProjectRow,
    incompleteCount?: number,
  ) => void;
  reopenProjectFromList: (project: ProjectRow) => void | Promise<void>;
  moveProjectToInboxById: (projectId: string) => void | Promise<void>;
};

export function useTasksTaskActions(params: UseTasksTaskActionsParams) {
  const {
    logicalTodayYmd,
    projects,
    projectTaskTreeMap,
    setProjectTaskTreeMap,
    setStandaloneTodos,
    setMatrixWeekTasks,
    setExpandedProjectIds,
    setExpandedHabitSections,
    hideCompletedProjectTasks,
    saveExpandedProjectState,
    lockedProjectIds,
    projectLockMap,
    findVisibleTask,
    patchVisibleTask,
    markPageDirty,
    loadTasks,
    loadProjects,
    loadProjectTasks,
    reloadProjectTasksFromLocal,
    scheduleHeatmapReload,
    schedulePostMutationSync,
    grantTaskPointsWithToast,
    promptProjectCompletionDisposition,
    reopenProjectFromList,
    moveProjectToInboxById,
  } = params;

  const [collapsedTaskIds, setCollapsedTaskIds] = React.useState<Record<string, boolean>>({});
  /** 计数满进度后弹窗结案（定义在后，经 ref 供 mutation 回调） */
  const offerCompleteTaskAfterCounterFullRef = React.useRef<(taskId: string) => void>(() => {});
  const projectTaskRefillInflightRef = React.useRef(new Set<string>());
  const projectTaskRefilledRef = React.useRef(new Set<string>());

  const applyTaskCounterMutation = React.useCallback(
    async (
      taskId: string,
      mutate: (
        counters: ReturnType<typeof parseProgressCounters>,
      ) => {
        counters: ReturnType<typeof parseProgressCounters>;
        becameFull: boolean;
      },
    ) => {
      const current =
        findVisibleTask(taskId) ?? findTaskRowInProjectTreeMap(projectTaskTreeMap, taskId);
      if (!current) return;
      if (isTaskTerminalStatus(current.status) || isTaskShelvedStatus(current.status)) return;
      const result = mutate(parseProgressCounters(current.extra_data));
      const nextExtra = JSON.stringify(
        mergeProgressCountersIntoExtraData(current.extra_data, result.counters),
      );
      markPageDirty();
      patchVisibleTask(taskId, { extra_data: nextExtra });
      setProjectTaskTreeMap((prev) =>
        updateTaskInProjectTree(prev, taskId, (node) => ({ ...node, extra_data: nextExtra })),
      );
      try {
        await writeTaskPatchToApi(
          taskId,
          { extra_data: nextExtra },
          current as Record<string, unknown>,
        );
        if (result.becameFull) {
          offerCompleteTaskAfterCounterFullRef.current?.(taskId);
        }
      } catch (err) {
        console.warn('更新任务计数进度失败', err);
        toast.error('计数更新失败，请稍后重试');
        patchVisibleTask(taskId, { extra_data: current.extra_data });
        setProjectTaskTreeMap((prev) =>
          updateTaskInProjectTree(prev, taskId, (node) => ({
            ...node,
            extra_data: current.extra_data,
          })),
        );
      }
    },
    [findVisibleTask, markPageDirty, patchVisibleTask, projectTaskTreeMap, setProjectTaskTreeMap],
  );

  const bumpTaskCounterFromList = React.useCallback(
    (task: TaskRow, counterId: string, delta: number) => {
      void applyTaskCounterMutation(task.id, (counters) =>
        bumpProgressCounter(counters, counterId, delta, logicalTodayYmd),
      );
    },
    [applyTaskCounterMutation, logicalTodayYmd],
  );

  const applyHabitBoundTaskSyncResult = React.useCallback(
    (result: CompleteTasksBoundToHabitResult) => {
      const changes = [...result.completedTasks, ...result.cascadeChanges];
      if (changes.length === 0) return;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setStandaloneTodos((prev) =>
        sortStandaloneTodosLocally(
          prev.map((task) => {
            const change = changes.find((item) => item.id === task.id);
            if (!change) return task;
            return { ...task, status: change.status, completed_at: change.completed_at };
          }),
          logicalTodayYmd),
      );
      setMatrixWeekTasks((prev) =>
        prev.map((task) => {
          const change = changes.find((item) => item.id === task.id);
          if (!change) return task;
          return { ...task, status: change.status, completed_at: change.completed_at };
        }),
      );
      setProjectTaskTreeMap((prev) => {
        let next = prev;
        for (const change of changes) {
          next = updateTaskInProjectTree(next, change.id, (node) => ({
            ...node,
            status: change.status,
            completed_at: change.completed_at,
          }));
        }
        return next;
      });
    },
    [logicalTodayYmd, setMatrixWeekTasks, setProjectTaskTreeMap, setStandaloneTodos],
  );

  const syncHabitBoundTasksForHabit = React.useCallback(
    async (habitId: string, todayCount?: number) => {
      try {
        const result = await completeTasksBoundToHabitIfGoalMet(habitId, { todayCount });
        applyHabitBoundTaskSyncResult(result);
      } catch (err) {
        console.warn('同步习惯绑定任务完成状态失败', err);
      }
    },
    [applyHabitBoundTaskSyncResult],
  );

  const toggleTaskDone = React.useCallback(
    async (taskId: string) => {
      const leafProject = projects.find((p) => p.id === taskId);
      if (
        leafProject &&
        isLeafProjectWithoutTasks(leafProject, (projectTaskTreeMap[leafProject.id] ?? []).length)
      ) {
        const wasDone = isProjectTerminalStatus(leafProject.status);
        if (wasDone) {
          void reopenProjectFromList(leafProject);
        } else {
          promptProjectCompletionDisposition(leafProject);
        }
        return;
      }

      const current = findVisibleTask(taskId) ?? findTaskRowInProjectTreeMap(projectTaskTreeMap, taskId);
      if (!current) return;

      if (isTaskShelvedStatus(current.status)) return;

      if (current.project_id && lockedProjectIds.has(current.project_id)) {
        alertProjectTaskLocked(projectLockMap.get(current.project_id));
        return;
      }

      const wasDone = isTaskTerminalStatus(current.status);
      if (!wasDone) {
        const counterEval = evaluateProgressCounters(current.extra_data, { logicalTodayYmd });
        const confirmMsg = formatTaskCounterIncompleteConfirmMessage(counterEval);
        if (confirmMsg) {
          const confirmed = await new Promise<boolean>((resolve) => {
            Alert.alert('计数未完成', confirmMsg, [
              { text: '取消', style: 'cancel', onPress: () => resolve(false) },
              { text: '仍要完成', style: 'destructive', onPress: () => resolve(true) },
            ]);
          });
          if (!confirmed) return;
        }
      }

      markPageDirty();

      const nextStatus: TaskRow['status'] = wasDone ? 'todo' : 'done';
      const nextCompletedAt = wasDone ? null : formatTaskAuditDatetimeLocal();
      let nextExtraData = current.extra_data;
      if (taskHasRepeatingSchedule(current.extra_data)) {
        if (nextStatus === 'done') {
          nextExtraData = patchExtraDataOnRepeatTaskComplete(current.extra_data, logicalTodayYmd);
        } else if (wasDone) {
          nextExtraData = patchExtraDataOnRepeatTaskReopen(current.extra_data);
        }
      }
      if (nextStatus === 'done' || wasDone) {
        nextExtraData = clearFrogSessionCompletedOn(nextExtraData);
      }

      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

      // optimistic update: 待办/矩阵、项目树
      patchVisibleTask(taskId, {
        status: nextStatus,
        completed_at: nextCompletedAt,
        extra_data: nextExtraData,
      });
      setProjectTaskTreeMap((prev) =>
        sortProjectTaskTreeMap(
          updateTaskInProjectTree(prev, taskId, (node) => ({
            ...node,
            status: nextStatus,
            completed_at: nextCompletedAt,
            extra_data: nextExtraData,
          })),
        ),
      );

      try {
        await writeTaskPatchToApi(
          taskId,
          {
            status: nextStatus,
            completed_at: nextCompletedAt,
            extra_data: nextExtraData,
          },
          current as Record<string, unknown>,
        );
        if (nextStatus === 'done' || wasDone) {
          suppressPointsEarnedToastForMs(3500);
        }
        const pointsDelta = await grantTaskPointsWithToast(
          taskId,
          wasDone ? 'undo' : 'earn',
          nextExtraData ?? current.extra_data,
        );
        if (nextStatus === 'done') {
          notifyCompletionCelebration({
            title: current.title,
            pointsDelta: pointsDelta != null && pointsDelta > 0 ? pointsDelta : undefined,
          });
        }
        const frogAssignedToday = isFrogAssignedOn(current.extra_data, logicalTodayYmd);
        // 待办热力图仅统计无项目待办；青蛙完成走 frog_completion_events，避免同一任务重复计入
        if (isStandaloneTodoTask(current) && !frogAssignedToday && !getFrogAssignedOn(current.extra_data)) {
          try {
            await insertTaskExecutionEvent(taskId, wasDone ? 'reopened' : 'completed', current.title ?? null);
          } catch (logErr) {
            console.warn('记录待办执行事件失败', logErr);
          }
        }
        if (frogAssignedToday) {
          try {
            await insertFrogCompletionEvent(
              taskId,
              logicalTodayYmd,
              wasDone ? 'reopened' : 'completed',
              current.title ?? null
            );
          } catch (frogLogErr) {
            console.warn('记录青蛙完成事件失败', frogLogErr);
          }
        }
        const cascadeChanges = await cascadeParentTaskStatusAfterChildChange(taskId, nextStatus === 'done');
        if (cascadeChanges.length > 0) {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          for (const change of cascadeChanges) {
            patchVisibleTask(change.id, {
              status: change.status,
              completed_at: change.completed_at,
            });
            const cascadeRow =
              findVisibleTask(change.id) ?? findTaskRowInProjectTreeMap(projectTaskTreeMap, change.id);
            if (cascadeRow && isStandaloneTodoTask(cascadeRow)) {
              try {
                await insertTaskExecutionEvent(
                  change.id,
                  change.status === 'done' ? 'completed' : 'reopened',
                  change.title ?? null,
                );
              } catch (logErr) {
                console.warn('记录父任务级联执行事件失败', logErr);
              }
            }
            if (change.status === 'done' || change.status === 'todo') {
              await grantTaskPointsWithToast(
                change.id,
                change.status === 'done' ? 'earn' : 'undo',
                cascadeRow?.extra_data,
              );
            }
          }
          setProjectTaskTreeMap((prev) => {
            let next = prev;
            for (const change of cascadeChanges) {
              next = updateTaskInProjectTree(next, change.id, (node) => ({
                ...node,
                status: change.status,
                completed_at: change.completed_at,
              }));
            }
            return sortProjectTaskTreeMap(next);
          });
        }
        scheduleHeatmapReload();
        if (nextStatus === 'done' && current.project_id) {
          const pid = current.project_id;
          const proj = projects.find((p) => p.id === pid);
          if (
            proj &&
            !isProjectTerminalStatus(proj.status) &&
            !isProjectInInboxCategory(proj.category_id)
          ) {
            let nextTreeMap = updateTaskInProjectTree(projectTaskTreeMap, taskId, (node) => ({
              ...node,
              status: nextStatus,
              completed_at: nextCompletedAt,
              extra_data: nextExtraData,
            }));
            for (const change of cascadeChanges) {
              nextTreeMap = updateTaskInProjectTree(nextTreeMap, change.id, (node) => ({
                ...node,
                status: change.status,
                completed_at: change.completed_at,
              }));
            }
            const tree = nextTreeMap[pid] ?? [];
            if (isProjectInboxProgressComplete(proj, tree)) {
              void promptProjectCompletionWithHabitGate(proj, {
                softWaitHabits: true,
                onArchive: () => void moveProjectToInboxById(pid),
              });
            }
          }
        }
        if (current.project_id) {
          const pid = current.project_id;
          void (async () => {
            try {
              const proj = await getProjectById(pid);
              if (
                !proj ||
                (normalizeProjectStatus(proj.status) !== 'done' &&
                  normalizeProjectStatus(proj.status) !== 'cancelled') ||
                !isProjectInInboxCategory(proj.category_id)
              ) {
                return;
              }
              const tree = await getTasksByProjectId(pid);
              const cats = await getProjectCategories();
              const n = await reactivateInboxCompletedProjectsWithOpenTasks([proj], { [pid]: tree }, cats);
              if (n > 0) {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                const rr = await loadProjects();
                await loadProjectTasks(rr);
              }
            } catch (e) {
              console.warn('收集箱已完成项目恢复状态同步失败', e);
            }
          })();
        }
        schedulePostMutationSync({
          frogs: true,
          projectTasks: isTaskInProjectListScope(current, projectTaskTreeMap, taskId),
          tasks: !isTaskInProjectListScope(current, projectTaskTreeMap, taskId),
        });
      } catch (err) {
        console.warn('更新任务状态失败', err);
        // fallback: reload to ensure consistency
        if (isTaskInProjectListScope(current, projectTaskTreeMap, taskId)) {
          await reloadProjectTasksFromLocal();
        } else {
          await loadTasks({ forceLocal: true });
          await loadProjectTasks(projects);
        }
      }
    },
    [
      findVisibleTask,
      grantTaskPointsWithToast,
      loadProjectTasks,
      loadProjects,
      loadTasks,
      lockedProjectIds,
      logicalTodayYmd,
      markPageDirty,
      moveProjectToInboxById,
      patchVisibleTask,
      projectLockMap,
      projectTaskTreeMap,
      projects,
      promptProjectCompletionDisposition,
      reloadProjectTasksFromLocal,
      reopenProjectFromList,
      scheduleHeatmapReload,
      schedulePostMutationSync,
      setProjectTaskTreeMap,
    ],
  );

  /**
   * 计数满进度：弹窗询问是否完成。
   * 仅当「最多 1 个子任务」时可自动完成（含子任务一并勾完）。
   */
  const offerCompleteTaskAfterCounterFull = React.useCallback(
    (taskId: string) => {
      const current =
        findVisibleTask(taskId) ?? findTaskRowInProjectTreeMap(projectTaskTreeMap, taskId);
      if (!current || isTaskTerminalStatus(current.status)) return;

      let childCount = 0;
      if (current.project_id) {
        const tree = projectTaskTreeMap[current.project_id] ?? [];
        const node = findTaskNodeInTree(tree, taskId);
        childCount = countDirectChildTasks(node?.children);
      }

      const name = current.title.trim() || '未命名任务';
      if (childCount > 1) {
        Alert.alert(
          '计数进度已满',
          `「${name}」计数已满，但仍有 ${childCount} 个子任务。请先处理子任务后再手动完成。`,
          [{ text: '知道了', style: 'cancel' }],
        );
        return;
      }

      const body =
        childCount === 1
          ? `「${name}」计数已满，且仅有 1 个子任务。是否一并完成子任务并标记本任务完成？`
          : `「${name}」计数已满，是否标记任务完成？`;

      Alert.alert('计数进度已满', body, [
        { text: '稍后', style: 'cancel' },
        {
          text: '完成',
          style: 'default',
          onPress: () => {
            void (async () => {
              if (childCount === 1 && current.project_id) {
                const tree = projectTaskTreeMap[current.project_id] ?? [];
                const node = findTaskNodeInTree(tree, taskId);
                const child = (node?.children ?? []).find(
                  (c) => !isTaskTerminalStatus(c.status) && !isTaskShelvedStatus(c.status),
                );
                if (child) await toggleTaskDone(child.id);
              }
              const still = findVisibleTask(taskId) ?? findTaskRowInProjectTreeMap(projectTaskTreeMap, taskId);
              if (still && !isTaskTerminalStatus(still.status)) {
                await toggleTaskDone(taskId);
              }
            })();
          },
        },
      ]);
    },
    [findVisibleTask, projectTaskTreeMap, toggleTaskDone],
  );

  offerCompleteTaskAfterCounterFullRef.current = offerCompleteTaskAfterCounterFull;

  const toggleProjectExpand = React.useCallback(
    (projectId: string) => {
      let willExpand = false;
      setExpandedProjectIds((prev) => {
        willExpand = !prev[projectId];
        const next = { ...prev, [projectId]: willExpand };
        void saveExpandedProjectState(next);
        return next;
      });
      if (!willExpand) return;
      if (projectTaskRefillInflightRef.current.has(projectId)) return;
      const skipApi = projectTaskRefilledRef.current.has(projectId);
      projectTaskRefillInflightRef.current.add(projectId);
      void (async () => {
        try {
          const localTree = await getTasksByProjectId(projectId);
          setProjectTaskTreeMap((prev) =>
            mergeProjectTaskTreeMaps(prev, { [projectId]: localTree }),
          );
          if (skipApi) return;
          const result = await fetchProjectsListForProject(projectId, {
            hideCompletedProjectTasks,
            serverFallback: true,
          });
          const fromApi = result.projectTaskTreeMap[projectId];
          if (fromApi) {
            setProjectTaskTreeMap((prev) =>
              mergeProjectTaskTreeMaps(prev, { [projectId]: fromApi }),
            );
          }
          projectTaskRefilledRef.current.add(projectId);
        } catch (err) {
          console.warn('展开项目时补全任务失败', err);
        } finally {
          projectTaskRefillInflightRef.current.delete(projectId);
        }
      })();
    },
    [hideCompletedProjectTasks, saveExpandedProjectState, setExpandedProjectIds, setProjectTaskTreeMap],
  );

  const toggleTaskCollapse = React.useCallback((taskId: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCollapsedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  }, []);

  const toggleHabitSection = React.useCallback((sectionId: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedHabitSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  }, [setExpandedHabitSections]);

  return {
    applyTaskCounterMutation,
    bumpTaskCounterFromList,
    syncHabitBoundTasksForHabit,
    toggleTaskDone,
    toggleProjectExpand,
    toggleTaskCollapse,
    toggleHabitSection,
    collapsedTaskIds,
  };
}
