/**
 * 独立待办用例：快捷新建、升级项目、搁置/取消/删除、优先级 sheet 应用。
 * 主 Hook（use-tasks-screen）只接线本 Hook 导出的 handlers / 态。
 */
import type { QuickPriorityTarget } from '@/components/tasks/QuickPrioritySheet';
import { FOLD_MOTION_EASE, FOLD_MOTION_SPRING } from '@/hooks/fold-motion';
import {
  buildQuickPriorityTargetForProject,
  buildQuickPriorityTargetForTodo,
  buildQuickStandaloneTodo,
  writeActivateShelvedTodo,
  writeCancelStandaloneTodo,
  writeDeleteStandaloneTodo,
  writeProjectPriority,
  writeQuickStandaloneTodoCreate,
  writeShelveStandaloneTodo,
  writeTodoPriority,
  writeUncancelStandaloneTodo,
  writeUpgradeStandaloneTodo,
} from '@/hooks/tasks/tasks-todo-mutations';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import { nextExtraForCancelStandaloneTodo } from '@/lib/repositories/workflow-status';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  isTaskShelvedStatus,
  isTaskTerminalStatus,
  normalizeTaskPriority,
} from '@/lib/repositories/tasks/task.types';
import { sortStandaloneTodosLocally } from '@/lib/services';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useRouter } from 'expo-router';
import React from 'react';
import { Animated, LayoutAnimation } from 'react-native';

export type UseTasksTodoActionsParams = {
  logicalTodayYmd: string;
  projects: ProjectRow[];
  setProjects: React.Dispatch<React.SetStateAction<ProjectRow[]>>;
  setStandaloneTodos: React.Dispatch<React.SetStateAction<TaskRow[]>>;
  setExpandedProjectIds: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  saveExpandedProjectState: (next: Record<string, boolean>) => void | Promise<void>;
  standaloneTodoSwipeableRefs: React.MutableRefObject<Record<string, SwipeableMethods | null>>;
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
  schedulePostMutationSync: (opts: {
    frogs?: boolean;
    tasks?: boolean;
    projectTasks?: boolean;
    projects?: boolean;
  }) => void;
  runExclusiveMutation: <T>(
    label: string,
    action: () => Promise<T>,
    successMessage?: string,
  ) => Promise<T | undefined>;
  mutationInFlightRef: React.MutableRefObject<boolean>;
};

export function useTasksTodoActions(params: UseTasksTodoActionsParams) {
  const {
    logicalTodayYmd,
    projects,
    setProjects,
    setStandaloneTodos,
    setExpandedProjectIds,
    saveExpandedProjectState,
    standaloneTodoSwipeableRefs,
    findVisibleTask,
    patchVisibleTask,
    markPageDirty,
    loadTasks,
    loadProjects,
    loadProjectTasks,
    schedulePostMutationSync,
    runExclusiveMutation,
    mutationInFlightRef,
  } = params;

  const router = useRouter();

  const [quickTodoDraft, setQuickTodoDraft] = React.useState('');
  const [quickTodoSaving, setQuickTodoSaving] = React.useState(false);
  const [todoDrawerId, setTodoDrawerId] = React.useState<string | null>(null);
  const [highlightTodoId, setHighlightTodoId] = React.useState<string | null>(null);
  const [prioritySheetTarget, setPrioritySheetTarget] = React.useState<QuickPriorityTarget | null>(
    null,
  );
  const quickInputCollapse = React.useRef(new Animated.Value(1)).current;
  const [upgradingStandaloneTodoId, setUpgradingStandaloneTodoId] = React.useState<string | null>(
    null,
  );
  const [activatingShelvedTodoId, setActivatingShelvedTodoId] = React.useState<string | null>(null);
  const [shelvingTodoId, setShelvingTodoId] = React.useState<string | null>(null);

  const activateShelvedTodo = React.useCallback(
    async (taskId: string) => {
      if (activatingShelvedTodoId || shelvingTodoId || upgradingStandaloneTodoId) return;
      const current = findVisibleTask(taskId);
      if (!current || !isTaskShelvedStatus(current.status)) return;

      standaloneTodoSwipeableRefs.current[taskId]?.close();
      markPageDirty();
      setActivatingShelvedTodoId(taskId);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      patchVisibleTask(taskId, { status: 'todo', completed_at: null });

      try {
        await writeActivateShelvedTodo(taskId, current.title ?? null);
      } catch (err) {
        console.warn('激活搁置待办失败', err);
        Alert.alert('激活失败', '请稍后重试。');
        await loadTasks({ forceLocal: true });
      } finally {
        setActivatingShelvedTodoId(null);
      }
    },
    [
      activatingShelvedTodoId,
      findVisibleTask,
      loadTasks,
      markPageDirty,
      patchVisibleTask,
      shelvingTodoId,
      standaloneTodoSwipeableRefs,
      upgradingStandaloneTodoId,
    ],
  );

  const confirmActivateShelvedTodo = React.useCallback(
    (taskId: string, titleLabel: string) => {
      Alert.alert(
        '激活待办',
        `确定将「${titleLabel}」激活为正常待办吗？激活后可安排日程并勾选完成。`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '激活',
            onPress: () => void activateShelvedTodo(taskId),
          },
        ],
      );
    },
    [activateShelvedTodo],
  );

  const shelveStandaloneTodo = React.useCallback(
    async (taskId: string) => {
      if (shelvingTodoId || activatingShelvedTodoId || upgradingStandaloneTodoId) return;
      const current = findVisibleTask(taskId);
      if (!current || isTaskShelvedStatus(current.status) || isTaskTerminalStatus(current.status)) {
        return;
      }

      standaloneTodoSwipeableRefs.current[taskId]?.close();
      markPageDirty();
      setShelvingTodoId(taskId);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      patchVisibleTask(taskId, { status: 'shelved', completed_at: null });

      try {
        await writeShelveStandaloneTodo(taskId);
      } catch (err) {
        console.warn('搁置待办失败', err);
        Alert.alert('搁置失败', '请稍后重试。');
        await loadTasks({ forceLocal: true });
      } finally {
        setShelvingTodoId(null);
      }
    },
    [
      activatingShelvedTodoId,
      findVisibleTask,
      loadTasks,
      markPageDirty,
      patchVisibleTask,
      shelvingTodoId,
      standaloneTodoSwipeableRefs,
      upgradingStandaloneTodoId,
    ],
  );

  const confirmShelveStandaloneTodo = React.useCallback(
    (taskId: string, titleLabel: string) => {
      Alert.alert(
        '搁置待办',
        `确定将「${titleLabel}」暂时搁置吗？搁置后不能勾选完成，可随时再激活。`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '搁置',
            onPress: () => void shelveStandaloneTodo(taskId),
          },
        ],
      );
    },
    [shelveStandaloneTodo],
  );

  const cancelStandaloneTodo = React.useCallback(
    async (taskId: string) => {
      const current = findVisibleTask(taskId);
      if (!current || isTaskTerminalStatus(current.status)) return;
      standaloneTodoSwipeableRefs.current[taskId]?.close();
      markPageDirty();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      const nextExtra = nextExtraForCancelStandaloneTodo(current.extra_data, logicalTodayYmd);
      patchVisibleTask(taskId, {
        status: 'cancelled',
        completed_at: null,
        extra_data: nextExtra,
      });
      try {
        await writeCancelStandaloneTodo(taskId, logicalTodayYmd);
      } catch (err) {
        console.warn('放弃待办失败', err);
        Alert.alert('放弃失败', '请稍后重试。');
        await loadTasks({ forceLocal: true });
      }
    },
    [
      findVisibleTask,
      loadTasks,
      logicalTodayYmd,
      markPageDirty,
      patchVisibleTask,
      standaloneTodoSwipeableRefs,
    ],
  );

  const confirmCancelStandaloneTodo = React.useCallback(
    (taskId: string, titleLabel: string) => {
      Alert.alert(
        '放弃待办',
        `确定放弃「${titleLabel}」吗？若已设置时间，将在次日或过期后收入收集箱；可随时取消放弃。`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '放弃',
            style: 'destructive',
            onPress: () => void cancelStandaloneTodo(taskId),
          },
        ],
      );
    },
    [cancelStandaloneTodo],
  );

  const uncancelStandaloneTodo = React.useCallback(
    async (taskId: string) => {
      const current = findVisibleTask(taskId);
      if (!current || current.status !== 'cancelled') return;
      standaloneTodoSwipeableRefs.current[taskId]?.close();
      markPageDirty();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      patchVisibleTask(taskId, { status: 'todo', completed_at: null });
      try {
        await writeUncancelStandaloneTodo(taskId);
      } catch (err) {
        console.warn('取消放弃失败', err);
        Alert.alert('恢复失败', '请稍后重试。');
        await loadTasks({ forceLocal: true });
      }
    },
    [findVisibleTask, loadTasks, markPageDirty, patchVisibleTask, standaloneTodoSwipeableRefs],
  );

  const confirmUncancelStandaloneTodo = React.useCallback(
    (taskId: string, titleLabel: string) => {
      Alert.alert('取消放弃', `将「${titleLabel}」恢复为待办吗？`, [
        { text: '取消', style: 'cancel' },
        { text: '恢复', onPress: () => void uncancelStandaloneTodo(taskId) },
      ]);
    },
    [uncancelStandaloneTodo],
  );

  const openQuickPriorityForTodo = React.useCallback(
    (task: TaskRow) => {
      setPrioritySheetTarget(buildQuickPriorityTargetForTodo(task, logicalTodayYmd));
    },
    [logicalTodayYmd],
  );

  const openQuickPriorityForProject = React.useCallback(
    (project: ProjectRow) => {
      setPrioritySheetTarget(buildQuickPriorityTargetForProject(project, logicalTodayYmd));
    },
    [logicalTodayYmd],
  );

  const applyQuickPriority = React.useCallback(
    async (target: QuickPriorityTarget, priority: 0 | 1 | 2 | 3 | 4) => {
      const next = normalizeTaskPriority(priority);
      markPageDirty();
      if (target.kind === 'task') {
        const prev = findVisibleTask(target.id);
        patchVisibleTask(target.id, { priority: next });
        try {
          await writeTodoPriority(target.id, next);
          toast.success('已更新优先级');
        } catch (err) {
          console.warn('快捷设置待办优先级失败', err);
          if (prev) patchVisibleTask(target.id, { priority: prev.priority });
          toast.error(toUserMessage(err, '优先级更新失败'));
        }
        return;
      }
      const prevProject = projects.find((p) => p.id === target.id);
      setProjects((rows) =>
        rows.map((p) => (p.id === target.id ? { ...p, priority: next } : p)),
      );
      try {
        await writeProjectPriority(target.id, next);
        toast.success('已更新优先级');
      } catch (err) {
        console.warn('快捷设置项目优先级失败', err);
        if (prevProject) {
          setProjects((rows) =>
            rows.map((p) => (p.id === target.id ? { ...p, priority: prevProject.priority } : p)),
          );
        }
        toast.error(toUserMessage(err, '优先级更新失败'));
      }
    },
    [findVisibleTask, markPageDirty, patchVisibleTask, projects, setProjects],
  );

  /** 从任务 Tab 底部快捷创建「无项目」待办 */
  const submitQuickStandaloneTodo = React.useCallback(async () => {
    const title = quickTodoDraft.trim();
    if (!title) {
      Alert.alert('提示', '请先输入待办内容。');
      return;
    }
    if (quickTodoSaving || mutationInFlightRef.current) return;
    setQuickTodoSaving(true);
    const built = buildQuickStandaloneTodo(title);
    try {
      await runExclusiveMutation('正在保存待办...', async () => {
        markPageDirty();
        // 设计稿：输入行收拢 180ms，新行顶部插入并高亮 1 次
        Animated.sequence([
          Animated.timing(quickInputCollapse, {
            toValue: 0.92,
            duration: TaskFoldMotion.quickInputCollapse / 2,
            easing: FOLD_MOTION_EASE,
            useNativeDriver: true,
          }),
          Animated.timing(quickInputCollapse, {
            toValue: 1,
            duration: TaskFoldMotion.quickInputCollapse / 2,
            easing: FOLD_MOTION_SPRING,
            useNativeDriver: true,
          }),
        ]).start();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setStandaloneTodos((prev) =>
          sortStandaloneTodosLocally([built.optimisticTask, ...prev], logicalTodayYmd),
        );
        setQuickTodoDraft('');
        setHighlightTodoId(built.id);
        setTodoDrawerId(null);
        setTimeout(() => setHighlightTodoId((cur) => (cur === built.id ? null : cur)), 1600);
        await writeQuickStandaloneTodoCreate(built.createInput);
        schedulePostMutationSync({ tasks: true });
      }, '待办已保存');
    } catch (err) {
      console.warn('创建无项目待办失败', err);
      await loadTasks({ forceLocal: true });
    } finally {
      setQuickTodoSaving(false);
    }
  }, [
    loadTasks,
    logicalTodayYmd,
    markPageDirty,
    mutationInFlightRef,
    quickInputCollapse,
    quickTodoDraft,
    quickTodoSaving,
    runExclusiveMutation,
    schedulePostMutationSync,
    setStandaloneTodos,
  ]);

  /** 左滑：独立待办升级为项目 */
  const handleUpgradeStandaloneTodo = React.useCallback(
    async (taskId: string) => {
      if (upgradingStandaloneTodoId || mutationInFlightRef.current) return;
      standaloneTodoSwipeableRefs.current[taskId]?.close();
      setUpgradingStandaloneTodoId(taskId);
      try {
        const result = await runExclusiveMutation('正在升级待办...', async () => {
          markPageDirty();
          const upgradeResult = await writeUpgradeStandaloneTodo(taskId);
          if (!upgradeResult.ok) return upgradeResult;
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          const rows = await loadProjects();
          await loadTasks({ forceLocal: true });
          await loadProjectTasks(rows);
          setExpandedProjectIds((prev) => {
            const next = { ...prev, [upgradeResult.projectId]: true };
            void saveExpandedProjectState(next);
            return next;
          });
          return upgradeResult;
        });
        if (!result) return;
        if (!result.ok) {
          Alert.alert('无法升级', result.message);
          return;
        }
        toast.success(`「${result.projectName}」已升级为项目`);
      } catch (err) {
        console.warn('待办升级为项目失败', err);
        toast.error(toUserMessage(err, '升级失败，请稍后重试'));
        await loadTasks({ forceLocal: true });
      } finally {
        setUpgradingStandaloneTodoId(null);
      }
    },
    [
      loadProjectTasks,
      loadProjects,
      loadTasks,
      markPageDirty,
      mutationInFlightRef,
      runExclusiveMutation,
      saveExpandedProjectState,
      setExpandedProjectIds,
      standaloneTodoSwipeableRefs,
      upgradingStandaloneTodoId,
    ],
  );

  const confirmDeleteStandaloneTodo = React.useCallback(
    (taskId: string, titleLabel: string) => {
      standaloneTodoSwipeableRefs.current[taskId]?.close();
      Alert.alert('删除待办', `确定删除「${titleLabel}」吗？（若有子任务会一并删除）`, [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              await runExclusiveMutation('正在删除待办...', async () => {
                markPageDirty();
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                await writeDeleteStandaloneTodo(taskId);
                await loadTasks({ forceLocal: true });
                await loadProjectTasks(projects);
              }, '待办已删除');
            } catch (err) {
              console.warn('删除待办失败', err);
              await loadTasks({ forceLocal: true });
            }
          },
        },
      ]);
    },
    [
      loadProjectTasks,
      loadTasks,
      markPageDirty,
      projects,
      runExclusiveMutation,
      standaloneTodoSwipeableRefs,
    ],
  );

  const openStandaloneTaskComposer = React.useCallback(() => {
    router.push({ pathname: '/add-task', params: { standalone: '1' } });
  }, [router]);

  return {
    activatingShelvedTodoId,
    applyQuickPriority,
    confirmActivateShelvedTodo,
    confirmCancelStandaloneTodo,
    confirmDeleteStandaloneTodo,
    confirmShelveStandaloneTodo,
    confirmUncancelStandaloneTodo,
    handleUpgradeStandaloneTodo,
    highlightTodoId,
    openQuickPriorityForProject,
    openQuickPriorityForTodo,
    openStandaloneTaskComposer,
    prioritySheetTarget,
    quickInputCollapse,
    quickTodoDraft,
    quickTodoSaving,
    setPrioritySheetTarget,
    setQuickTodoDraft,
    setTodoDrawerId,
    shelvingTodoId,
    submitQuickStandaloneTodo,
    todoDrawerId,
    upgradingStandaloneTodoId,
  };
}

export type TasksTodoActionsModel = ReturnType<typeof useTasksTodoActions>;
