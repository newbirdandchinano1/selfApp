/**
 * 日程/青蛙/矩阵编排：周条跳转、入格预选、青蛙完成/放弃、矩阵派生、课表变更回写。
 * 主 Hook（use-tasks-screen）只接线本 Hook；JSX（TasksSchedulePane）留在 View。
 */
import {
  isHabitGridItemCompletedToday,
  type HabitSection,
} from '@/hooks/tasks/habit-grid-helpers';
import type {
  ScheduleChangedDetail,
  SchedulePendingPlace,
} from '@/components/tasks/WeeklyFrogSchedule';
import {
  buildMatrixGroups,
  buildSchedulePlaceFromProject,
  buildScheduleSubjects,
  canAbandonFrogDay,
  canUnabandonFrogDay,
  nextExtraForAbandonFrogDay,
  nextExtraForCompleteFrogSession,
  nextExtraForFrogAssignChange,
  nextExtraForReopenFrogSession,
  nextExtraForUnabandonFrogDay,
  resolveFrogToggleDecision,
  tryBuildSchedulePlaceFromTask,
  type MatrixGroups,
  type ScheduleSubjects,
} from '@/hooks/tasks/tasks-frog-actions';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import {
  dismissCompletionCelebration,
  notifyCompletionCelebration,
} from '@/lib/completion-celebration-events';
import { isFrogAssignedOn } from '@/lib/tasks/frog-assignment';
import {
  persistProjectFrogExtraToApi,
  persistTaskFrogExtraToApi,
} from '@/lib/tasks/frog-assignment-persist';
import {
  isProjectEligibleAsFrog,
  projectToFrogTaskRow,
} from '@/lib/tasks/project-frog';
import { getProjectById } from '@/lib/repositories/projects/project';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import { isProjectActiveStatus } from '@/lib/repositories/projects/project.types';
import type { ProjectLockInfo } from '@/lib/repositories/projects/project-prerequisites';
import { isProjectScheduleNotYetStarted } from '@/lib/repositories/projects/project-schedule-status';
import { isProjectInInboxCategory } from '@/lib/repositories/projects/constants';
import { insertFrogCompletionEvent } from '@/lib/repositories/tasks/frog-completion-events';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { notifyFrogScheduleChanged } from '@/lib/tasks/schedule-events';
import { consumePendingSchedulePlace } from '@/lib/tasks/schedule-place-bridge';
import type { TasksPostMutationSyncPending } from '@/hooks/tasks/tasks-list-reload';
import {
  isTasksModuleLoadingEnabled,
  shouldShowTasksSectionSkeleton,
  type TasksLoadState,
} from '@/lib/tasks/tasks-page-module-loading';
import {
  alertProjectTaskLocked,
  collectAssignableFrogTasksFromTree,
  findTaskRowInProjectTreeMap,
  getProjectTreeTaskProgress,
} from '@/hooks/tasks/tasks-screen-helpers';
import { useFocusEffect } from 'expo-router';
import React from 'react';
import { LayoutAnimation } from 'react-native';

export type UseTasksScheduleParams = {
  logicalTodayYmd: string;
  projects: ProjectRow[];
  setProjects: React.Dispatch<React.SetStateAction<ProjectRow[]>>;
  standaloneTodos: TaskRow[];
  matrixWeekTasks: TaskRow[];
  projectTaskTreeMap: Record<string, TaskTreeNode[]>;
  setProjectTaskTreeMap: React.Dispatch<React.SetStateAction<Record<string, TaskTreeNode[]>>>;
  projectLockMap: Map<string, ProjectLockInfo>;
  lockedProjectIds: Set<string>;
  habitSections: HabitSection[];
  completionHeatmapReloadToken: number;
  tasksLoadStateHeatmap: TasksLoadState['heatmap'];
  setTasksLoadState: React.Dispatch<React.SetStateAction<TasksLoadState>>;
  mainScrollRef: React.RefObject<{ scrollToOffset?: (opts: { offset: number; animated?: boolean }) => void } | null>;
  findVisibleTask: (taskId: string) => TaskRow | undefined;
  patchVisibleTask: (
    taskId: string,
    patch: Partial<TaskRow> | ((row: TaskRow) => TaskRow),
  ) => void;
  updateTaskInProjectTree: (
    treeMap: Record<string, TaskTreeNode[]>,
    taskId: string,
    updater: (node: TaskTreeNode) => TaskTreeNode,
  ) => Record<string, TaskTreeNode[]>;
  markPageDirty: () => void;
  loadTasks: (opts?: { forceLocal?: boolean }) => Promise<unknown>;
  loadProjects: () => Promise<ProjectRow[]>;
  loadProjectTasks: (
    rows: ProjectRow[],
    opts?: {
      forceRefresh?: boolean;
      generation?: number;
      preloadedTasks?: TaskRow[];
    },
  ) => Promise<unknown>;
  scheduleHeatmapReload: () => void;
  schedulePostMutationSync: (pending: TasksPostMutationSyncPending) => void;
  runSilentPostMutationSync: (pending: TasksPostMutationSyncPending) => void | Promise<void>;
  isTaskInProjectListScope: (
    task: TaskRow,
    treeMap: Record<string, TaskTreeNode[]>,
    taskId: string,
  ) => boolean;
  toggleTaskDone: (taskId: string) => void | Promise<void>;
  promptProjectCompletionDisposition: (project: ProjectRow) => void;
  reopenProjectFromList: (project: ProjectRow) => void | Promise<void>;
};

export function useTasksSchedule(params: UseTasksScheduleParams) {
  const {
    logicalTodayYmd,
    projects,
    setProjects,
    standaloneTodos,
    matrixWeekTasks,
    projectTaskTreeMap,
    setProjectTaskTreeMap,
    projectLockMap,
    lockedProjectIds,
    habitSections,
    completionHeatmapReloadToken,
    tasksLoadStateHeatmap,
    setTasksLoadState,
    mainScrollRef,
    findVisibleTask,
    patchVisibleTask,
    updateTaskInProjectTree,
    markPageDirty,
    loadTasks,
    loadProjects,
    loadProjectTasks,
    scheduleHeatmapReload,
    schedulePostMutationSync,
    runSilentPostMutationSync,
    isTaskInProjectListScope,
    toggleTaskDone,
    promptProjectCompletionDisposition,
    reopenProjectFromList,
  } = params;

  const [weekStripSelectedYmd, setWeekStripSelectedYmd] = React.useState<string | null>(null);
  const [scheduleJumpYmd, setScheduleJumpYmd] = React.useState<string | null>(null);
  const [pendingSchedulePlace, setPendingSchedulePlace] =
    React.useState<SchedulePendingPlace | null>(null);

  const heatmapEverReadyRef = React.useRef(false);

  const resolveFrogRow = React.useCallback(
    (taskId: string): { current: TaskRow; isProjectFrog: boolean; project: ProjectRow | undefined } | null => {
      const project = projects.find((p) => p.id === taskId);
      const isProjectFrog = Boolean(project);
      const current = isProjectFrog
        ? projectToFrogTaskRow(project!)
        : findVisibleTask(taskId) ?? findTaskRowInProjectTreeMap(projectTaskTreeMap, taskId);
      if (!current) return null;
      return { current, isProjectFrog, project };
    },
    [findVisibleTask, projectTaskTreeMap, projects],
  );

  const applyFrogExtraOptimistic = React.useCallback(
    (taskId: string, isProjectFrog: boolean, nextExtraData: string | null) => {
      if (isProjectFrog) {
        setProjects((prev) =>
          prev.map((p) => (p.id === taskId ? { ...p, extra_data: nextExtraData } : p)),
        );
        return;
      }
      patchVisibleTask(taskId, { extra_data: nextExtraData });
      setProjectTaskTreeMap((prev) =>
        updateTaskInProjectTree(prev, taskId, (node) => ({ ...node, extra_data: nextExtraData })),
      );
    },
    [patchVisibleTask, setProjectTaskTreeMap, setProjects, updateTaskInProjectTree],
  );

  const persistFrogExtra = React.useCallback(
    async (
      taskId: string,
      isProjectFrog: boolean,
      nextExtraData: string | null,
      current: TaskRow,
      project: ProjectRow | undefined,
    ) => {
      if (isProjectFrog) {
        const snap = project ?? (await getProjectById(taskId));
        await persistProjectFrogExtraToApi(
          taskId,
          nextExtraData,
          (snap ?? current) as Record<string, unknown>,
        );
        return;
      }
      await persistTaskFrogExtraToApi(
        taskId,
        nextExtraData,
        current as Record<string, unknown>,
      );
    },
    [],
  );

  const afterFrogWriteOk = React.useCallback(
    (taskId: string, isProjectFrog: boolean, current: TaskRow) => {
      scheduleHeatmapReload();
      schedulePostMutationSync({
        frogs: true,
        projects: isProjectFrog,
        projectTasks:
          !isProjectFrog && isTaskInProjectListScope(current, projectTaskTreeMap, taskId),
        tasks:
          !isProjectFrog && !isTaskInProjectListScope(current, projectTaskTreeMap, taskId),
      });
    },
    [isTaskInProjectListScope, projectTaskTreeMap, scheduleHeatmapReload, schedulePostMutationSync],
  );

  const reloadAfterFrogFailure = React.useCallback(
    async (isProjectFrog: boolean) => {
      await loadTasks({ forceLocal: true });
      if (isProjectFrog) await loadProjects();
      await loadProjectTasks(projects);
    },
    [loadProjectTasks, loadProjects, loadTasks, projects],
  );

  const beginSchedulePlace = React.useCallback(
    (subject: SchedulePendingPlace) => {
      setPendingSchedulePlace(subject);
      mainScrollRef.current?.scrollToOffset?.({ offset: 0, animated: true });
      toast.info('请确认入格时段');
    },
    [mainScrollRef],
  );

  useFocusEffect(
    React.useCallback(() => {
      const payload = consumePendingSchedulePlace();
      if (payload) beginSchedulePlace(payload);
    }, [beginSchedulePlace]),
  );

  const beginSchedulePlaceForTask = React.useCallback(
    (task: TaskRow, projectName?: string | null) => {
      const built = tryBuildSchedulePlaceFromTask(task, logicalTodayYmd, projectName);
      if (!built.ok) {
        Alert.alert('无法入格', built.reason);
        return;
      }
      beginSchedulePlace(built.place);
    },
    [beginSchedulePlace, logicalTodayYmd],
  );

  const handleProjectLongPressForSchedule = React.useCallback(
    (project: ProjectRow) => {
      const lockInfo = projectLockMap.get(project.id);
      const isScheduleNotStarted = isProjectScheduleNotYetStarted(project, logicalTodayYmd);
      const locked = !!(lockInfo?.locked || isScheduleNotStarted);
      const tree = projectTaskTreeMap[project.id] ?? [];
      const taskCount = getProjectTreeTaskProgress(tree).total;

      if (isProjectEligibleAsFrog(project, taskCount, locked)) {
        beginSchedulePlace(buildSchedulePlaceFromProject(project, logicalTodayYmd));
        return;
      }

      if (locked) {
        if (isScheduleNotStarted) {
          Alert.alert('无法入格', '该项目计划尚未开始，到达开始日期前不可指派青蛙。');
        } else {
          Alert.alert('无法入格', '该项目仍被前置项目锁定，请先完成前置项目。');
        }
        return;
      }

      if (!isProjectActiveStatus(project.status)) {
        Alert.alert('无法入格', '仅待办/进行中/受阻的项目可指派为青蛙。');
        return;
      }

      if (isProjectInInboxCategory(project.category_id)) {
        Alert.alert('无法入格', '收集箱中的项目请先移到正式分类后再指派。');
        return;
      }

      const assignable = collectAssignableFrogTasksFromTree(tree)
        .slice()
        .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
      if (assignable.length === 0) {
        Alert.alert(
          '无法直接入格',
          taskCount > 0
            ? '该项目暂无可用的叶子任务（需无未完成子任务）。可展开后长按任务入格。'
            : '该项目当前不可指派为青蛙。',
        );
        return;
      }

      const buttons: {
        text: string;
        onPress?: () => void;
        style?: 'cancel' | 'destructive' | 'default';
      }[] = assignable.slice(0, 6).map((t) => ({
        text: t.title.slice(0, 28) + (t.title.length > 28 ? '…' : ''),
        onPress: () => beginSchedulePlaceForTask(t, project.name),
      }));
      if (assignable.length > 6) {
        buttons.push({
          text: `还有 ${assignable.length - 6} 项…（请展开后长按）`,
        });
      }
      buttons.push({ text: '取消', style: 'cancel' });
      Alert.alert('选择任务入格', `「${project.name}」含任务，请选择要放入日程表的叶子任务：`, buttons);
    },
    [
      beginSchedulePlace,
      beginSchedulePlaceForTask,
      logicalTodayYmd,
      projectLockMap,
      projectTaskTreeMap,
    ],
  );

  const completeFrogSessionOnly = React.useCallback(
    async (taskId: string, assignYmd: string = logicalTodayYmd) => {
      const resolved = resolveFrogRow(taskId);
      if (!resolved) return;
      const { current, isProjectFrog, project } = resolved;

      if (!isProjectFrog && current.project_id && lockedProjectIds.has(current.project_id)) {
        alertProjectTaskLocked(projectLockMap.get(current.project_id));
        return;
      }
      if (isProjectFrog && lockedProjectIds.has(taskId)) {
        alertProjectTaskLocked(projectLockMap.get(taskId));
        return;
      }
      if (!isFrogAssignedOn(current.extra_data, assignYmd)) return;

      markPageDirty();
      const nextExtraData = nextExtraForCompleteFrogSession(current.extra_data, assignYmd);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      notifyCompletionCelebration({
        title:
          (isProjectFrog ? project?.name : current.title)?.trim() ||
          (isProjectFrog ? '该项目' : '该任务'),
      });
      applyFrogExtraOptimistic(taskId, isProjectFrog, nextExtraData);

      try {
        await persistFrogExtra(taskId, isProjectFrog, nextExtraData, current, project);
        try {
          await insertFrogCompletionEvent(taskId, assignYmd, 'completed', current.title ?? null);
        } catch (frogLogErr) {
          console.warn('记录青蛙完成事件失败', frogLogErr);
        }
        afterFrogWriteOk(taskId, isProjectFrog, current);
      } catch (err) {
        console.warn('完成青蛙会话失败', err);
        toast.error(toUserMessage(err, '未能完成青蛙，请稍后重试'));
        await reloadAfterFrogFailure(isProjectFrog);
      }
    },
    [
      afterFrogWriteOk,
      applyFrogExtraOptimistic,
      logicalTodayYmd,
      lockedProjectIds,
      markPageDirty,
      persistFrogExtra,
      projectLockMap,
      reloadAfterFrogFailure,
      resolveFrogRow,
    ],
  );

  const reopenFrogSessionOnly = React.useCallback(
    async (taskId: string, assignYmd: string = logicalTodayYmd) => {
      const resolved = resolveFrogRow(taskId);
      if (!resolved) return;
      const { current, isProjectFrog, project } = resolved;
      if (!isFrogAssignedOn(current.extra_data, assignYmd)) return;

      markPageDirty();
      dismissCompletionCelebration();
      const nextExtraData = nextExtraForReopenFrogSession(current.extra_data, assignYmd);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      applyFrogExtraOptimistic(taskId, isProjectFrog, nextExtraData);

      try {
        await persistFrogExtra(taskId, isProjectFrog, nextExtraData, current, project);
        try {
          await insertFrogCompletionEvent(taskId, assignYmd, 'reopened', current.title ?? null);
        } catch (frogLogErr) {
          console.warn('记录青蛙重开事件失败', frogLogErr);
        }
        afterFrogWriteOk(taskId, isProjectFrog, current);
      } catch (err) {
        console.warn('恢复青蛙会话失败', err);
        toast.error(toUserMessage(err, '未能恢复青蛙，请稍后重试'));
        await reloadAfterFrogFailure(isProjectFrog);
      }
    },
    [
      afterFrogWriteOk,
      applyFrogExtraOptimistic,
      logicalTodayYmd,
      markPageDirty,
      persistFrogExtra,
      reloadAfterFrogFailure,
      resolveFrogRow,
    ],
  );

  const abandonFrogDay = React.useCallback(
    async (taskId: string, assignYmd: string = logicalTodayYmd) => {
      const resolved = resolveFrogRow(taskId);
      if (!resolved) return;
      const { current, isProjectFrog, project } = resolved;
      if (!canAbandonFrogDay(current, assignYmd)) return;

      markPageDirty();
      dismissCompletionCelebration();
      const nextExtraData = nextExtraForAbandonFrogDay(current.extra_data, assignYmd);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      applyFrogExtraOptimistic(taskId, isProjectFrog, nextExtraData);

      try {
        await persistFrogExtra(taskId, isProjectFrog, nextExtraData, current, project);
        try {
          await insertFrogCompletionEvent(taskId, assignYmd, 'abandoned', current.title ?? null);
        } catch (frogLogErr) {
          console.warn('记录青蛙放弃事件失败', frogLogErr);
        }
        afterFrogWriteOk(taskId, isProjectFrog, current);
        notifyFrogScheduleChanged();
        toast.success('已放弃今日');
      } catch (err) {
        console.warn('放弃今日失败', err);
        toast.error(toUserMessage(err, '未能放弃今日，请稍后重试'));
        await reloadAfterFrogFailure(isProjectFrog);
      }
    },
    [
      afterFrogWriteOk,
      applyFrogExtraOptimistic,
      logicalTodayYmd,
      markPageDirty,
      persistFrogExtra,
      reloadAfterFrogFailure,
      resolveFrogRow,
    ],
  );

  const unabandonFrogDay = React.useCallback(
    async (taskId: string, assignYmd: string = logicalTodayYmd) => {
      const resolved = resolveFrogRow(taskId);
      if (!resolved) return;
      const { current, isProjectFrog, project } = resolved;
      if (!canUnabandonFrogDay(current, assignYmd)) return;

      markPageDirty();
      const nextExtraData = nextExtraForUnabandonFrogDay(current.extra_data, assignYmd);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      applyFrogExtraOptimistic(taskId, isProjectFrog, nextExtraData);

      try {
        await persistFrogExtra(taskId, isProjectFrog, nextExtraData, current, project);
        try {
          await insertFrogCompletionEvent(taskId, assignYmd, 'unabandoned', current.title ?? null);
        } catch (frogLogErr) {
          console.warn('记录青蛙撤销放弃事件失败', frogLogErr);
        }
        afterFrogWriteOk(taskId, isProjectFrog, current);
        notifyFrogScheduleChanged();
        toast.success('已撤销放弃');
      } catch (err) {
        console.warn('撤销放弃失败', err);
        toast.error(toUserMessage(err, '未能撤销放弃，请稍后重试'));
        await reloadAfterFrogFailure(isProjectFrog);
      }
    },
    [
      afterFrogWriteOk,
      applyFrogExtraOptimistic,
      logicalTodayYmd,
      markPageDirty,
      persistFrogExtra,
      reloadAfterFrogFailure,
      resolveFrogRow,
    ],
  );

  const toggleFrogDone = React.useCallback(
    (taskId: string, assignYmd: string = logicalTodayYmd) => {
      const resolved = resolveFrogRow(taskId);
      if (!resolved) return;
      const { current, isProjectFrog, project } = resolved;
      const decision = resolveFrogToggleDecision({
        current,
        isProjectFrog,
        assignYmd,
        isAssignedOnDay: isFrogAssignedOn(current.extra_data, assignYmd),
      });

      switch (decision.type) {
        case 'noop':
          return;
        case 'alert_deleted':
          Alert.alert('无法操作', '该青蛙对应的任务/项目已删除，仅保留完成记录。');
          return;
        case 'reopen_session':
          void reopenFrogSessionOnly(taskId, decision.assignYmd);
          return;
        case 'reopen_entity':
          dismissCompletionCelebration();
          if (decision.isProjectFrog && project) {
            void reopenProjectFromList(project);
          } else {
            void toggleTaskDone(taskId);
          }
          return;
        case 'confirm_long_term':
          Alert.alert(
            decision.isProjectFrog ? '完成长期项目？' : '完成长期任务？',
            decision.isProjectFrog
              ? `「${decision.titleLabel}」是长期项目。是否已完成此项目？`
              : `「${decision.titleLabel}」是长期任务。是否已完成此任务？`,
            [
              { text: '取消', style: 'cancel' },
              {
                text: '还未完成',
                onPress: () => {
                  void completeFrogSessionOnly(taskId, decision.assignYmd);
                },
              },
              {
                text: '完成',
                onPress: () => {
                  if (decision.isProjectFrog && project) {
                    promptProjectCompletionDisposition(project);
                  } else {
                    void toggleTaskDone(taskId);
                  }
                },
              },
            ],
          );
          return;
        case 'complete_entity':
          if (decision.isProjectFrog && project) {
            promptProjectCompletionDisposition(project);
          } else {
            void toggleTaskDone(taskId);
          }
          return;
      }
    },
    [
      completeFrogSessionOnly,
      logicalTodayYmd,
      promptProjectCompletionDisposition,
      reopenFrogSessionOnly,
      reopenProjectFromList,
      resolveFrogRow,
      toggleTaskDone,
    ],
  );

  const matrixGroups: MatrixGroups = React.useMemo(
    () =>
      buildMatrixGroups({
        matrixWeekTasks,
        projectTaskTreeMap,
        projects,
        logicalTodayYmd,
      }),
    [logicalTodayYmd, matrixWeekTasks, projectTaskTreeMap, projects],
  );

  const scheduleSubjects: ScheduleSubjects = React.useMemo(
    () =>
      buildScheduleSubjects({
        standaloneTodos,
        matrixWeekTasks,
        projectTaskTreeMap,
        projects,
      }),
    [standaloneTodos, matrixWeekTasks, projectTaskTreeMap, projects],
  );

  const applyFrogAssignToVisibleLists = React.useCallback(
    (detail: ScheduleChangedDetail) => {
      const nextExtra = (extra: string | null) =>
        nextExtraForFrogAssignChange(extra, detail.assignYmd, detail.action);

      if (detail.kind === 'project') {
        setProjects((prev) =>
          prev.map((p) => (p.id === detail.id ? { ...p, extra_data: nextExtra(p.extra_data) } : p)),
        );
        return;
      }

      patchVisibleTask(detail.id, (row) => ({ ...row, extra_data: nextExtra(row.extra_data) }));
      setProjectTaskTreeMap((prev) =>
        updateTaskInProjectTree(prev, detail.id, (node) => ({
          ...node,
          extra_data: nextExtra(node.extra_data),
        })),
      );
    },
    [patchVisibleTask, setProjectTaskTreeMap, setProjects, updateTaskInProjectTree],
  );

  const onScheduleChanged = React.useCallback(
    (detail?: ScheduleChangedDetail | ScheduleChangedDetail[]) => {
      markPageDirty();
      if (detail) {
        const list = Array.isArray(detail) ? detail : [detail];
        for (const item of list) applyFrogAssignToVisibleLists(item);
      }
      notifyFrogScheduleChanged();
      void runSilentPostMutationSync({
        frogs: false,
        tasks: true,
        projectTasks: true,
        projects: true,
      });
    },
    [applyFrogAssignToVisibleLists, markPageDirty, runSilentPostMutationSync],
  );

  const onWeekStripSelectDay = React.useCallback(
    (ymd: string) => {
      setWeekStripSelectedYmd(ymd === logicalTodayYmd ? null : ymd);
      setScheduleJumpYmd(ymd);
    },
    [logicalTodayYmd],
  );

  const onScheduleViewYmdChange = React.useCallback(
    (ymd: string) => {
      setWeekStripSelectedYmd(ymd === logicalTodayYmd ? null : ymd);
    },
    [logicalTodayYmd],
  );

  const onHeatmapLoadState = React.useCallback(
    (state: 'loading' | 'ready' | 'error') => {
      if (!isTasksModuleLoadingEnabled()) return;
      if (state === 'ready') heatmapEverReadyRef.current = true;
      setTasksLoadState((prev) => ({
        ...prev,
        heatmap: state,
      }));
    },
    [setTasksLoadState],
  );

  const showHeatmapSectionSkeleton =
    isTasksModuleLoadingEnabled() &&
    shouldShowTasksSectionSkeleton(tasksLoadStateHeatmap, heatmapEverReadyRef.current) &&
    completionHeatmapReloadToken > 0;

  const habitDoneTodayById = React.useMemo(() => {
    const map = new Map<string, boolean>();
    for (const section of habitSections) {
      for (const item of section.items) {
        map.set(item.id, isHabitGridItemCompletedToday(item, logicalTodayYmd));
      }
    }
    return map;
  }, [habitSections, logicalTodayYmd]);

  const clearPendingSchedulePlace = React.useCallback(() => {
    setPendingSchedulePlace(null);
  }, []);

  const clearScheduleJumpYmd = React.useCallback(() => {
    setScheduleJumpYmd(null);
  }, []);

  const onScheduleToggleDone = React.useCallback(
    (info: { kind?: 'task' | 'project'; id: string; assignYmd: string }) => {
      toggleFrogDone(info.id, info.assignYmd);
      notifyFrogScheduleChanged();
    },
    [toggleFrogDone],
  );

  return {
    abandonFrogDay,
    beginSchedulePlaceForTask,
    clearPendingSchedulePlace,
    clearScheduleJumpYmd,
    handleProjectLongPressForSchedule,
    habitDoneTodayById,
    matrixGroups,
    onHeatmapLoadState,
    onScheduleChanged,
    onScheduleToggleDone,
    onScheduleViewYmdChange,
    onWeekStripSelectDay,
    pendingSchedulePlace,
    scheduleJumpYmd,
    scheduleSubjects,
    showHeatmapSectionSkeleton,
    toggleFrogDone,
    unabandonFrogDay,
    weekStripSelectedYmd,
  };
}
