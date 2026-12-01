/**
 * 项目窗格用例：完成/归档/搁置/取消/激活、inbox 迁移、计数器、进度习惯联动。
 * 主 Hook（use-tasks-screen）只接线本 Hook 导出的 handlers。
 */
import { writeProjectUpdate } from '@/hooks/tasks/tasks-entity-writes';
import {
  applyTaskPatchesToProjectTreeMap,
  computeProjectCounterMutationExtra,
  prepareCompleteProjectCelebration,
  writeArchiveProjectToInbox,
  writeCompleteIncompleteProjectTasks,
  writeDeleteInboxProject,
  writeProjectActivated,
  writeProjectCancelled,
  writeProjectShelved,
  writeReopenProjectFromInbox,
} from '@/hooks/tasks/tasks-project-mutations';
import { toast, Alert } from '@/lib/app-feedback';
import { getProjectById } from '@/lib/repositories/projects/project';
import {
  countIncompleteTasksByProjectId,
  type TaskTreeNode,
} from '@/lib/repositories/tasks/task';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import {
  isProjectActiveStatus,
  isProjectTerminalStatus,
  normalizeProjectStatus,
} from '@/lib/repositories/projects/project.types';
import type { ProjectLockInfo } from '@/lib/repositories/projects/project-prerequisites';
import {
  getProjectScheduleYmdBounds,
  isProjectScheduleNotYetStarted,
} from '@/lib/repositories/projects/project-schedule-status';
import {
  evaluateProjectProgressHabits,
  formatProjectProgressHabitsFullMessage,
  formatProjectProgressHabitsRemainMessage,
  notifyProjectsProgressHabitsAfterCheckIn,
  type ProjectProgressHabitsEvaluation,
} from '@/lib/repositories/projects/project-progress-habits';
import { parseProgressCounters } from '@/lib/repositories/progress/progress-counters';
import {
  alertProjectTaskLocked,
  areAllLeafTasksInTreeDone,
  collectIncompleteTasksFromProjectTree,
  countDirectChildTasks,
  getProjectTreeTaskProgress,
  isProjectInboxProgressComplete,
  promptProjectCompletionWithHabitGate,
} from '@/hooks/tasks/tasks-screen-helpers';
import React from 'react';
import { LayoutAnimation } from 'react-native';

export type UseTasksProjectActionsParams = {
  logicalTodayYmd: string;
  projectTab: string;
  projects: ProjectRow[];
  projectsRef: React.MutableRefObject<ProjectRow[]>;
  setProjects: React.Dispatch<React.SetStateAction<ProjectRow[]>>;
  projectCategories: ProjectCategoryRow[];
  projectTaskTreeMap: Record<string, TaskTreeNode[]>;
  setProjectTaskTreeMap: React.Dispatch<React.SetStateAction<Record<string, TaskTreeNode[]>>>;
  setProjectHabitProgressById: React.Dispatch<
    React.SetStateAction<Map<string, ProjectProgressHabitsEvaluation>>
  >;
  projectLockMap: Map<string, ProjectLockInfo>;
  markPageDirty: () => void;
  loadProjects: () => Promise<ProjectRow[]>;
  loadProjectTasks: (
    rows: ProjectRow[],
    opts?: {
      forceRefresh?: boolean;
      generation?: number;
      preloadedTasks?: import('@/lib/repositories/tasks/task.types').TaskRow[];
    },
  ) => Promise<unknown>;
  loadProjectsListFromApi: (
    tab: string,
    opts?: {
      forceRefresh?: boolean;
      generation?: number;
      replaceMap?: boolean;
      hideCompletedProjectTasks?: boolean;
    },
  ) => Promise<unknown>;
  scheduleHeatmapReload: () => void;
  grantTaskPointsWithToast: (
    taskId: string,
    direction: 'earn' | 'undo',
    extraData?: string | null,
  ) => Promise<number | void>;
  grantProjectPointsWithToast: (
    projectId: string,
    direction: 'earn' | 'undo',
    extraData?: string | null,
  ) => Promise<number>;
  runExclusiveMutation: <T>(
    label: string,
    action: () => Promise<T>,
    successMessage?: string,
  ) => Promise<T | undefined>;
  updateTaskInProjectTree: (
    treeMap: Record<string, TaskTreeNode[]>,
    taskId: string,
    updater: (node: TaskTreeNode) => TaskTreeNode,
  ) => Record<string, TaskTreeNode[]>;
};

export function useTasksProjectActions(params: UseTasksProjectActionsParams) {
  const {
    logicalTodayYmd,
    projectTab,
    projects,
    projectsRef,
    setProjects,
    projectCategories,
    projectTaskTreeMap,
    setProjectTaskTreeMap,
    setProjectHabitProgressById,
    projectLockMap,
    markPageDirty,
    loadProjects,
    loadProjectTasks,
    loadProjectsListFromApi,
    scheduleHeatmapReload,
    grantTaskPointsWithToast,
    grantProjectPointsWithToast,
    runExclusiveMutation,
    updateTaskInProjectTree,
  } = params;

  const offerCompleteProjectAfterCounterFullRef = React.useRef<(projectId: string) => void>(
    () => {},
  );

  const applyProjectCounterMutation = React.useCallback(
    async (
      projectId: string,
      mutate: (
        counters: ReturnType<typeof parseProgressCounters>,
      ) => {
        counters: ReturnType<typeof parseProgressCounters>;
        becameFull: boolean;
      },
    ) => {
      const project = projectsRef.current.find((p) => p.id === projectId);
      if (!project) return;
      const computed = computeProjectCounterMutationExtra(project, mutate);
      if (!computed) return;
      const { nextExtra, becameFull } = computed;
      markPageDirty();
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, extra_data: nextExtra } : p)),
      );
      try {
        await writeProjectUpdate(projectId, { extra_data: nextExtra });
        if (becameFull) {
          offerCompleteProjectAfterCounterFullRef.current?.(projectId);
        }
      } catch (err) {
        console.warn('更新项目计数进度失败', err);
        toast.error('计数更新失败，请稍后重试');
        void loadProjects();
      }
    },
    [loadProjects, markPageDirty, projectsRef, setProjects],
  );

  const moveProjectToInboxById = React.useCallback(
    async (projectId: string) => {
      try {
        await runExclusiveMutation(
          '正在收纳项目...',
          async () => {
            markPageDirty();
            const proj =
              projects.find((p) => p.id === projectId) ?? (await getProjectById(projectId));
            const tree = projectTaskTreeMap[projectId] ?? [];
            const progress = getProjectTreeTaskProgress(tree);
            await writeArchiveProjectToInbox({
              projectId,
              project: proj,
              progress,
              logicalTodayYmd,
              grantProjectPoints: grantProjectPointsWithToast,
              grantPointsIfNotTerminal: true,
            });
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            await loadProjects();
          },
          '已收入收集箱归档',
        );
      } catch (err) {
        console.warn('收纳项目失败', err);
      }
    },
    [
      grantProjectPointsWithToast,
      loadProjects,
      logicalTodayYmd,
      markPageDirty,
      projects,
      projectTaskTreeMap,
      runExclusiveMutation,
    ],
  );

  const completeIncompleteProjectTasksForProject = React.useCallback(
    async (project: ProjectRow) => {
      const tree = projectTaskTreeMap[project.id] ?? [];
      const result = await writeCompleteIncompleteProjectTasks({
        project,
        tree,
        projects,
        logicalTodayYmd,
        resolveProject: getProjectById,
        grantTaskPoints: grantTaskPointsWithToast,
      });

      if (result.patches.length > 0) {
        setProjectTaskTreeMap((prev) =>
          applyTaskPatchesToProjectTreeMap(
            prev,
            result.patches.map((p) => ({
              taskId: p.taskId,
              status: 'done',
              completed_at: p.completedAt,
              extra_data: p.nextExtraData,
            })),
            updateTaskInProjectTree,
          ),
        );
        scheduleHeatmapReload();
      }
      if (result.projectFrogAssignedToday) {
        scheduleHeatmapReload();
      }
      return { proj: result.proj, nextProjectExtra: result.nextProjectExtra };
    },
    [
      grantTaskPointsWithToast,
      logicalTodayYmd,
      projectTaskTreeMap,
      projects,
      scheduleHeatmapReload,
      setProjectTaskTreeMap,
      updateTaskInProjectTree,
    ],
  );

  /** 项目列表：完成项目并收纳到收集箱（写入完成履历） */
  const completeProjectFromList = React.useCallback(
    async (project: ProjectRow) => {
      try {
        await runExclusiveMutation(
          '正在完成项目...',
          async () => {
            markPageDirty();
            prepareCompleteProjectCelebration();
            const tree = projectTaskTreeMap[project.id] ?? [];
            const progress = getProjectTreeTaskProgress(tree);
            const { proj, nextProjectExtra } =
              await completeIncompleteProjectTasksForProject(project);
            await writeArchiveProjectToInbox({
              projectId: project.id,
              project: proj,
              progress,
              logicalTodayYmd,
              nextProjectExtra,
              grantProjectPoints: grantProjectPointsWithToast,
              forceGrantPoints: true,
              celebrate: true,
              celebrateTitle: project.name,
              forceDoneTaskCounts: true,
            });
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            const rows = await loadProjects();
            await loadProjectTasks(rows);
          },
          '已收入收集箱归档',
        );
      } catch (err) {
        console.warn('完成项目失败', err);
        await loadProjects();
      }
    },
    [
      completeIncompleteProjectTasksForProject,
      grantProjectPointsWithToast,
      loadProjectTasks,
      loadProjects,
      logicalTodayYmd,
      markPageDirty,
      projectTaskTreeMap,
      runExclusiveMutation,
    ],
  );

  const promptProjectCompletionDisposition = React.useCallback(
    (project: ProjectRow, incompleteCount?: number) => {
      void promptProjectCompletionWithHabitGate(project, {
        incompleteCount,
        onArchive: () => void completeProjectFromList(project),
      });
    },
    [completeProjectFromList],
  );

  /** 收集箱已完成项目：恢复为进行中并移出收集箱 */
  const reopenProjectFromList = React.useCallback(
    async (project: ProjectRow) => {
      try {
        await runExclusiveMutation(
          '正在恢复项目...',
          async () => {
            markPageDirty();
            await writeReopenProjectFromInbox({
              project,
              projectCategories,
              grantProjectPoints: grantProjectPointsWithToast,
            });
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            await loadProjects();
          },
          '项目已恢复',
        );
      } catch (err) {
        console.warn('恢复项目失败', err);
        await loadProjects();
      }
    },
    [
      grantProjectPointsWithToast,
      loadProjects,
      markPageDirty,
      projectCategories,
      runExclusiveMutation,
    ],
  );

  const handleProjectCompleteToggle = React.useCallback(
    (project: ProjectRow) => {
      const tree = projectTaskTreeMap[project.id] ?? [];
      const isCompleted = isProjectTerminalStatus(project.status);
      if (!isCompleted && tree.length > 0 && !areAllLeafTasksInTreeDone(tree)) return;

      if (isCompleted) {
        Alert.alert('恢复项目', `确定将「${project.name}」恢复为待办吗？`, [
          { text: '取消', style: 'cancel' },
          { text: '恢复', onPress: () => void reopenProjectFromList(project) },
        ]);
        return;
      }

      const lockInfo = projectLockMap.get(project.id);
      const isScheduleNotStarted = isProjectScheduleNotYetStarted(project, logicalTodayYmd);
      if (lockInfo?.locked || isScheduleNotStarted) {
        alertProjectTaskLocked({
          locked: !!(lockInfo?.locked || isScheduleNotStarted),
          unmetPrerequisiteNames: lockInfo?.unmetPrerequisiteNames ?? [],
          scheduleNotStarted: isScheduleNotStarted,
          scheduleStartYmd:
            lockInfo?.scheduleStartYmd ?? getProjectScheduleYmdBounds(project).startYmd,
        });
        return;
      }

      const incomplete = collectIncompleteTasksFromProjectTree(tree);
      promptProjectCompletionDisposition(project, incomplete.length);
    },
    [
      logicalTodayYmd,
      projectLockMap,
      projectTaskTreeMap,
      promptProjectCompletionDisposition,
      reopenProjectFromList,
    ],
  );

  const handleProjectSwipeArchive = React.useCallback(
    (project: ProjectRow) => {
      const tree = projectTaskTreeMap[project.id] ?? [];
      if (!isProjectInboxProgressComplete(project, tree)) {
        Alert.alert(
          '暂时无法收纳',
          '请先完成项目内的全部任务（或将任务标记为取消）后，再收入收集箱归档。',
        );
        return;
      }
      void moveProjectToInboxById(project.id);
    },
    [moveProjectToInboxById, projectTaskTreeMap],
  );

  const confirmDeleteInboxProject = React.useCallback(
    (project: ProjectRow) => {
      void (async () => {
        let message = `确定删除「${project.name}」的完整记录吗？\n\n任务细节将无法恢复，但完成履历会保留，仍可在「完成履历」中查看。`;
        try {
          const incomplete = await countIncompleteTasksByProjectId(project.id);
          if (incomplete > 0) {
            message = `「${project.name}」下仍有 ${incomplete} 个未完成任务。\n\n删除后任务细节不可恢复，但完成履历会保留。`;
          }
        } catch (err) {
          console.warn('统计项目未完成任务失败', err);
        }
        Alert.alert('删除完整记录', message, [
          { text: '取消', style: 'cancel' },
          {
            text: '删除',
            style: 'destructive',
            onPress: async () => {
              try {
                await runExclusiveMutation(
                  '正在删除项目...',
                  async () => {
                    markPageDirty();
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    const tree = projectTaskTreeMap[project.id] ?? [];
                    await writeDeleteInboxProject({
                      project,
                      tree,
                      logicalTodayYmd,
                    });
                    const rows = await loadProjects();
                    await loadProjectTasks(rows);
                    await loadProjectsListFromApi(projectTab, { replaceMap: true });
                  },
                  '已删除，履历已保留',
                );
              } catch (err) {
                console.warn('删除收集箱项目失败', err);
                await loadProjects();
              }
            },
          },
        ]);
      })();
    },
    [
      loadProjectTasks,
      loadProjects,
      loadProjectsListFromApi,
      logicalTodayYmd,
      markPageDirty,
      projectTab,
      projectTaskTreeMap,
      runExclusiveMutation,
    ],
  );

  const shelveProjectFromList = React.useCallback(
    async (projectId: string) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project || !isProjectActiveStatus(project.status)) return;
      markPageDirty();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, status: 'shelved' } : p)),
      );
      try {
        await writeProjectShelved(projectId);
      } catch (err) {
        console.warn('搁置项目失败', err);
        Alert.alert('搁置失败', '请稍后重试。');
        await loadProjects();
      }
    },
    [loadProjects, markPageDirty, projects, setProjects],
  );

  const confirmShelveProject = React.useCallback(
    (projectId: string, nameLabel: string) => {
      Alert.alert('搁置项目', `确定将「${nameLabel}」暂时搁置吗？可随时再恢复。`, [
        { text: '取消', style: 'cancel' },
        { text: '搁置', onPress: () => void shelveProjectFromList(projectId) },
      ]);
    },
    [shelveProjectFromList],
  );

  const cancelProjectFromList = React.useCallback(
    async (projectId: string) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project || isProjectTerminalStatus(project.status)) return;
      markPageDirty();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, status: 'cancelled' } : p)),
      );
      try {
        await writeProjectCancelled(projectId, logicalTodayYmd);
      } catch (err) {
        console.warn('放弃项目失败', err);
        Alert.alert('放弃失败', '请稍后重试。');
        await loadProjects();
      }
    },
    [loadProjects, logicalTodayYmd, markPageDirty, projects, setProjects],
  );

  const confirmCancelProject = React.useCallback(
    (projectId: string, nameLabel: string) => {
      Alert.alert(
        '放弃项目',
        `确定放弃「${nameLabel}」吗？若已设置时间，将在次日或过期后收入收集箱；可随时取消放弃。`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '放弃',
            style: 'destructive',
            onPress: () => void cancelProjectFromList(projectId),
          },
        ],
      );
    },
    [cancelProjectFromList],
  );

  const activateProjectWorkflow = React.useCallback(
    async (projectId: string) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project) return;
      const status = normalizeProjectStatus(project.status);
      if (status !== 'shelved' && status !== 'cancelled') return;
      markPageDirty();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      const blocked = projectLockMap.get(projectId)?.locked === true;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, status: blocked ? 'blocked' : 'todo' } : p,
        ),
      );
      try {
        await writeProjectActivated(projectId, { blocked });
      } catch (err) {
        console.warn('恢复项目失败', err);
        Alert.alert('恢复失败', '请稍后重试。');
        await loadProjects();
      }
    },
    [loadProjects, markPageDirty, projectLockMap, projects, setProjects],
  );

  const confirmActivateProjectWorkflow = React.useCallback(
    (projectId: string, nameLabel: string) => {
      Alert.alert('恢复项目', `将「${nameLabel}」恢复为待办吗？`, [
        { text: '取消', style: 'cancel' },
        { text: '恢复', onPress: () => void activateProjectWorkflow(projectId) },
      ]);
    },
    [activateProjectWorkflow],
  );

  const offerCompleteProjectAfterCounterFull = React.useCallback(
    (projectId: string) => {
      const project = projectsRef.current.find((p) => p.id === projectId);
      if (!project || isProjectTerminalStatus(project.status)) return;

      void (async () => {
        try {
          const habitEval = await evaluateProjectProgressHabits(project.extra_data);
          if (habitEval.ratio != null && !habitEval.full) {
            const remain = formatProjectProgressHabitsRemainMessage(habitEval);
            Alert.alert('计数进度已满', remain || '习惯进度尚未满，暂不能自动结案。', [
              { text: '知道了', style: 'cancel' },
            ]);
            return;
          }
        } catch (err) {
          console.warn('检查习惯进度失败', err);
        }

        const tree = projectTaskTreeMap[projectId] ?? [];
        const childCount = countDirectChildTasks(tree);
        const name = project.name.trim() || '未命名项目';

        if (childCount > 1) {
          Alert.alert(
            '计数进度已满',
            `「${name}」计数已满，但仍有 ${childCount} 个任务。请先处理任务后再手动结案。`,
            [{ text: '知道了', style: 'cancel' }],
          );
          return;
        }

        const body =
          childCount === 1
            ? `「${name}」计数已满，且仅有 1 个任务。是否一并完成该任务并结案归档？`
            : `「${name}」计数已满，是否结案归档到收集箱？`;

        Alert.alert('计数进度已满', body, [
          { text: '稍后', style: 'cancel' },
          {
            text: '结案',
            style: 'default',
            onPress: () => void completeProjectFromList(project),
          },
        ]);
      })();
    },
    [completeProjectFromList, projectTaskTreeMap, projectsRef],
  );

  offerCompleteProjectAfterCounterFullRef.current = offerCompleteProjectAfterCounterFull;

  /** 打卡后同步绑定了该习惯的项目进度轨 */
  const syncProjectProgressHabitsForHabit = React.useCallback(
    async (habitId: string, opts?: { silent?: boolean }) => {
      try {
        const result = await notifyProjectsProgressHabitsAfterCheckIn(habitId, {
          silent: opts?.silent,
        });
        if (result.updates.length > 0) {
          setProjectHabitProgressById((prev) => {
            const next = new Map(prev);
            for (const update of result.updates) {
              if (update.evaluation.checks.length > 0 || update.evaluation.ratio != null) {
                next.set(update.projectId, update.evaluation);
              } else {
                next.delete(update.projectId);
              }
            }
            return next;
          });
        }
        if (opts?.silent) return;
        const message = formatProjectProgressHabitsFullMessage(result.updates);
        if (message) toast.info(message);
      } catch (err) {
        console.warn('同步项目习惯进度失败', err);
      }
    },
    [setProjectHabitProgressById],
  );

  return {
    applyProjectCounterMutation,
    moveProjectToInboxById,
    completeIncompleteProjectTasksForProject,
    completeProjectFromList,
    promptProjectCompletionDisposition,
    reopenProjectFromList,
    handleProjectCompleteToggle,
    handleProjectSwipeArchive,
    confirmDeleteInboxProject,
    shelveProjectFromList,
    confirmShelveProject,
    cancelProjectFromList,
    confirmCancelProject,
    activateProjectWorkflow,
    confirmActivateProjectWorkflow,
    offerCompleteProjectAfterCounterFull,
    syncProjectProgressHabitsForHabit,
  };
}

export type TasksProjectActionsModel = ReturnType<typeof useTasksProjectActions>;
