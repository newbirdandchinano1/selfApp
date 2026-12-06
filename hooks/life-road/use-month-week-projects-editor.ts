/**
 * 月编辑 · 周目标 / 引入项目与任务：读写与编排。MonthWeekProjectsEditor 壳只渲染。
 * 同一日历周可有多条独立周目标；项目/任务挂到具体 weekGoalId。
 */
import type { RoadProjectTreeItem } from '@/components/life-road/RoadProjectTaskTreeList';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  findAcceptanceById,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import {
  appendWeekGoal,
  findWeekContainingYmd,
  lifeRoadTodayYmd,
  listWeeksInMonth,
  patchWeekGoal,
  removeWeekGoal,
  weekGoalsOf,
  type LifeRoadWeekGoalEntry,
  type LifeRoadWeekGoalsMap,
  type LifeRoadWeekSlot,
} from '@/lib/life-road/life-road-weeks';
import {
  mergeLifeWeekKeyIntoExtraData,
  parseLifeWeekGoalId,
  parseLifeWeekKey,
} from '@/hooks/bridges/life-road/project-road-link';
import {
  getWeekProjectImportBlockReason,
  getWeekTaskImportBlockReason,
  weekProjectImportActionLabel,
  weekProjectImportBlockMessage,
  weekTaskImportActionLabel,
  weekTaskImportBlockMessage,
} from '@/lib/life-road/week-task-import-rules';
import { isProjectInInboxCategory } from '@/hooks/bridges/repositories/projects/constants';
import {
  getProjectCategories,
  getProjects,
  updateProject,
} from '@/hooks/bridges/repositories/projects/project';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import {
  getProjectTaskTreeMap,
  getTasks,
  updateTask,
  type TaskTreeNode,
} from '@/hooks/bridges/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type MonthWeekProjectRef = {
  id: string;
  name: string;
  status: string;
  weekKey: string | null;
  /** 挂到的周目标条目 id；旧数据可空 */
  weekGoalId: string | null;
};

export type MonthWeekTaskRef = {
  id: string;
  title: string;
  status: string;
  projectId: string;
  projectName: string;
  weekKey: string;
  weekGoalId: string | null;
  dueDate: string | null;
  parentTaskId: string | null;
  parentTitle: string | null;
  /** 有子任务挂在本周时，用于列表侧展示迷你树 */
  childCount: number;
};

export type MonthWeekImportTarget = {
  week: LifeRoadWeekSlot;
  weekGoalId: string;
  weekGoalText: string;
};

export type MonthWeekAssignTarget = {
  weekKey: string;
  /** null = 新增一条；有值 = 重新指派该条 */
  goalId: string | null;
};

export type UseMonthWeekProjectsEditorParams = {
  calendarYear: number;
  month: number;
  /** 已保存的月节点 id；新建未保存时为 null */
  monthNodeId: string | null;
  weekGoals: LifeRoadWeekGoalsMap;
  onChangeWeekGoals: (next: LifeRoadWeekGoalsMap) => void;
  /** 本月达标清单（周目标指派来源） */
  monthAcceptance?: LifeRoadAcceptanceItem[];
  projects: MonthWeekProjectRef[];
  onProjectsChanged: () => void;
  lr: LifeRoadPalette;
};

export function useMonthWeekProjectsEditor({
  calendarYear,
  month,
  monthNodeId,
  weekGoals,
  onChangeWeekGoals,
  monthAcceptance = [],
  projects,
  onProjectsChanged,
  lr,
}: UseMonthWeekProjectsEditorParams) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const weeks = useMemo(
    () => listWeeksInMonth(calendarYear, month),
    [calendarYear, month],
  );

  /** 真正落在今天的周栏（非当月则为 null） */
  const currentWeekKey = useMemo(() => {
    return findWeekContainingYmd(weeks, lifeRoadTodayYmd())?.weekKey ?? null;
  }, [weeks]);

  /** 默认只展开本周；非当月则展开第一周 */
  const defaultExpandedKey = currentWeekKey ?? weeks[0]?.weekKey ?? null;

  const [expandedWeekKey, setExpandedWeekKey] = useState<string | null>(defaultExpandedKey);
  const [unassignedOpen, setUnassignedOpen] = useState(false);
  const [linkedTasks, setLinkedTasks] = useState<MonthWeekTaskRef[]>([]);
  /** 本月挂载项目的任务树（周栏展示用） */
  const [mountedTreeMap, setMountedTreeMap] = useState<Record<string, TaskTreeNode[]>>({});
  const [assignTarget, setAssignTarget] = useState<MonthWeekAssignTarget | null>(null);
  const [importTarget, setImportTarget] = useState<MonthWeekImportTarget | null>(null);

  useEffect(() => {
    setExpandedWeekKey(defaultExpandedKey);
    setUnassignedOpen(false);
  }, [defaultExpandedKey]);

  const reloadMountedTrees = useCallback(async () => {
    if (projects.length === 0) {
      setMountedTreeMap({});
      return;
    }
    try {
      const treeMap = await getProjectTaskTreeMap(projects.map((p) => p.id));
      setMountedTreeMap(treeMap);
    } catch {
      setMountedTreeMap({});
    }
  }, [projects]);

  const reloadLinkedTasks = useCallback(async () => {
    if (!monthNodeId || projects.length === 0) {
      setLinkedTasks([]);
      return;
    }
    try {
      const projectById = new Map(projects.map((p) => [p.id, p]));
      const all = await getTasks();
      const byId = new Map((all ?? []).map((t) => [t.id, t]));
      const weekPinnedByParent = new Map<string, number>();
      for (const t of all ?? []) {
        if (t.status === 'cancelled') continue;
        const parentId = t.parent_task_id?.trim() || '';
        if (!parentId) continue;
        if (!parseLifeWeekKey(t.extra_data)) continue;
        weekPinnedByParent.set(parentId, (weekPinnedByParent.get(parentId) ?? 0) + 1);
      }
      const next: MonthWeekTaskRef[] = [];
      for (const t of all ?? []) {
        if (t.status === 'cancelled') continue;
        const projectId = t.project_id?.trim() || '';
        if (!projectId || !projectById.has(projectId)) continue;
        const weekKey = parseLifeWeekKey(t.extra_data);
        if (!weekKey) continue;
        // 整项目已挂该周时，任务随项目树展示，不再平铺
        const project = projectById.get(projectId)!;
        if (project.weekKey === weekKey) continue;
        const parentTaskId = t.parent_task_id?.trim() || null;
        const parent = parentTaskId ? byId.get(parentTaskId) : undefined;
        next.push({
          id: t.id,
          title: t.title?.trim() || '未命名任务',
          status: t.status,
          projectId,
          projectName: project.name,
          weekKey,
          weekGoalId: parseLifeWeekGoalId(t.extra_data),
          dueDate: t.due_date?.trim() || null,
          parentTaskId,
          parentTitle: parent?.title?.trim() || null,
          childCount: weekPinnedByParent.get(t.id) ?? 0,
        });
      }
      next.sort((a, b) => a.title.localeCompare(b.title, 'zh'));
      setLinkedTasks(next);
    } catch {
      setLinkedTasks([]);
    }
  }, [monthNodeId, projects]);

  const reloadMountedLists = useCallback(async () => {
    await Promise.all([reloadLinkedTasks(), reloadMountedTrees()]);
  }, [reloadLinkedTasks, reloadMountedTrees]);

  useEffect(() => {
    void reloadMountedLists();
  }, [reloadMountedLists]);

  const toggleWeek = useCallback((weekKey: string) => {
    setExpandedWeekKey((prev) => (prev === weekKey ? null : weekKey));
  }, []);

  const [importCandidates, setImportCandidates] = useState<ProjectRow[]>([]);
  const [importCategories, setImportCategories] = useState<ProjectCategoryRow[]>([]);
  const [importTreeMap, setImportTreeMap] = useState<Record<string, TaskTreeNode[]>>({});
  const [importLoading, setImportLoading] = useState(false);
  const [importBusyId, setImportBusyId] = useState<string | null>(null);

  const projectsByWeek = useMemo(() => {
    const map = new Map<string, MonthWeekProjectRef[]>();
    const unassigned: MonthWeekProjectRef[] = [];
    for (const p of projects) {
      const key = p.weekKey?.trim() || '';
      if (!key) {
        unassigned.push(p);
        continue;
      }
      const list = map.get(key) ?? [];
      list.push(p);
      map.set(key, list);
    }
    return { map, unassigned };
  }, [projects]);

  const tasksByWeek = useMemo(() => {
    const map = new Map<string, MonthWeekTaskRef[]>();
    for (const t of linkedTasks) {
      const list = map.get(t.weekKey) ?? [];
      list.push(t);
      map.set(t.weekKey, list);
    }
    return map;
  }, [linkedTasks]);

  const ensureSaved = useCallback(() => {
    if (!monthNodeId) {
      toast.warn('请先保存月节点，再挂项目或任务');
      return false;
    }
    return true;
  }, [monthNodeId]);

  const openCreate = useCallback(
    (week: LifeRoadWeekSlot, goal: LifeRoadWeekGoalEntry) => {
      if (!ensureSaved()) return;
      const gid = goal.id?.trim();
      if (!gid) {
        toast.warn('请先创建本周目标，再挂项目');
        return;
      }
      const linkedAcceptance = goal.link_item_id
        ? findAcceptanceById(monthAcceptance, goal.link_item_id)
        : null;
      // 项目名默认 = 所挂月达标文案（与新建页 title 预填约定一致，上限 80）
      const defaultName = (linkedAcceptance?.text?.trim() || '').slice(0, 80);
      router.push({
        pathname: '/add-project',
        params: {
          life_month_goal_id: monthNodeId!,
          life_week_key: week.weekKey,
          life_week_goal_id: gid,
          ...(defaultName ? { title: defaultName } : {}),
        },
      });
    },
    [ensureSaved, monthAcceptance, monthNodeId, router],
  );

  const openImport = useCallback(
    async (week: LifeRoadWeekSlot, goal: LifeRoadWeekGoalEntry) => {
      if (!ensureSaved()) return;
      const gid = goal.id?.trim();
      if (!gid) {
        toast.warn('请先创建本周目标，再挂项目');
        return;
      }
      setImportTarget({
        week,
        weekGoalId: gid,
        weekGoalText: goal.text?.trim() || '本周目标',
      });
      setImportLoading(true);
      try {
        const [all, categories] = await Promise.all([getProjects(), getProjectCategories()]);
        const candidates = (all ?? []).filter(
          (p) =>
            p.status !== 'cancelled' &&
            !isProjectInInboxCategory(p.category_id),
        );
        const treeMap = await getProjectTaskTreeMap(candidates.map((p) => p.id));
        setImportCandidates(candidates);
        setImportCategories(categories ?? []);
        setImportTreeMap(treeMap);
      } catch (e) {
        toast.error(toUserMessage(e, '加载项目失败'));
        setImportTarget(null);
      } finally {
        setImportLoading(false);
      }
    },
    [ensureSaved],
  );

  const importWeekKey = importTarget?.week.weekKey ?? null;
  const importWeekGoalId = importTarget?.weekGoalId ?? null;

  const importTreeItems = useMemo((): RoadProjectTreeItem[] => {
    return importCandidates.map((p) => {
      const weekKey = parseLifeWeekKey(p.extra_data);
      const onThisWeek = importWeekKey != null && weekKey === importWeekKey;
      const tree = importTreeMap[p.id] ?? [];
      const hasPinnedTasks =
        importWeekKey != null &&
        getWeekProjectImportBlockReason(p.extra_data, tree, importWeekKey) ===
          'tasks';
      return {
        id: p.id,
        name: p.name,
        status: p.status,
        category_id: p.category_id,
        life_month_goal_id: p.life_month_goal_id,
        hint: onThisWeek
          ? '项目已挂本周 · 旗下任务随项目'
          : hasPinnedTasks
            ? '已有任务挂本周 · 不可再整挂项目'
            : p.life_month_goal_id
              ? '已有道路归属'
              : null,
      };
    });
  }, [importCandidates, importTreeMap, importWeekKey]);

  const attachProject = useCallback(
    async (project: ProjectRow) => {
      if (!importTarget || !monthNodeId || !importWeekKey || !importWeekGoalId) return;
      const tree = importTreeMap[project.id] ?? [];
      const block = getWeekProjectImportBlockReason(
        project.extra_data,
        tree,
        importWeekKey,
      );
      if (block) {
        toast.warn(weekProjectImportBlockMessage(block));
        return;
      }
      setImportBusyId(project.id);
      try {
        const nextExtra = mergeLifeWeekKeyIntoExtraData(
          project.extra_data,
          importWeekKey,
          importWeekGoalId,
        );
        await updateProject(project.id, {
          life_month_goal_id: monthNodeId,
          extra_data: nextExtra,
        });
        toast.success(`已引入项目「${project.name}」`);
        onProjectsChanged();
        setImportCandidates((prev) =>
          prev.map((p) =>
            p.id === project.id
              ? {
                  ...p,
                  life_month_goal_id: monthNodeId,
                  extra_data: nextExtra,
                }
              : p,
          ),
        );
      } catch (e) {
        toast.error(toUserMessage(e, '引入失败'));
      } finally {
        setImportBusyId(null);
      }
    },
    [
      importTarget,
      importTreeMap,
      importWeekGoalId,
      importWeekKey,
      monthNodeId,
      onProjectsChanged,
    ],
  );

  const attachTask = useCallback(
    async (task: TaskTreeNode, projectItem: RoadProjectTreeItem) => {
      if (!importTarget || !monthNodeId || !importWeekKey || !importWeekGoalId) return;
      const project = importCandidates.find((p) => p.id === projectItem.id);
      if (!project) return;
      const tree = importTreeMap[project.id] ?? [];
      const projectPinnedToWeek =
        parseLifeWeekKey(project.extra_data) === importWeekKey;
      const block = getWeekTaskImportBlockReason(task, tree, importWeekKey, {
        projectPinnedToWeek,
      });
      if (block) {
        toast.warn(weekTaskImportBlockMessage(block));
        return;
      }
      setImportBusyId(task.id);
      try {
        // 只保证项目归属本月；不要写项目的 life_week_key，
        // 否则会变成「整项目已挂」，旗下其它任务无法再单独引入。
        if (project.life_month_goal_id !== monthNodeId) {
          await updateProject(project.id, {
            life_month_goal_id: monthNodeId,
          });
          setImportCandidates((prev) =>
            prev.map((p) =>
              p.id === project.id ? { ...p, life_month_goal_id: monthNodeId } : p,
            ),
          );
        }
        const nextExtra = mergeLifeWeekKeyIntoExtraData(
          task.extra_data,
          importWeekKey,
          importWeekGoalId,
        );
        await updateTask(task.id, {
          extra_data: nextExtra,
        });
        toast.success(`已引入「${task.title?.trim() || '任务'}」`);
        onProjectsChanged();
        await reloadMountedLists();
        setImportTreeMap((prev) => {
          const tree = prev[project.id] ?? [];
          const patchTree = (nodes: TaskTreeNode[]): TaskTreeNode[] =>
            nodes.map((n) =>
              n.id === task.id
                ? { ...n, extra_data: nextExtra }
                : { ...n, children: patchTree(n.children ?? []) },
            );
          return { ...prev, [project.id]: patchTree(tree) };
        });
      } catch (e) {
        toast.error(toUserMessage(e, '引入任务失败'));
      } finally {
        setImportBusyId(null);
      }
    },
    [
      importCandidates,
      importTarget,
      importTreeMap,
      importWeekGoalId,
      importWeekKey,
      monthNodeId,
      onProjectsChanged,
      reloadMountedLists,
    ],
  );

  const detachProject = useCallback(
    async (project: MonthWeekProjectRef) => {
      try {
        const rows = await getProjects();
        const full = rows.find((p) => p.id === project.id);
        await updateProject(project.id, {
          life_month_goal_id: null,
          extra_data: mergeLifeWeekKeyIntoExtraData(full?.extra_data ?? null, null),
        });
        toast.success('已移出本周');
        onProjectsChanged();
      } catch (e) {
        toast.error(toUserMessage(e, '移出失败'));
      }
    },
    [onProjectsChanged],
  );

  const detachTask = useCallback(
    async (task: MonthWeekTaskRef) => {
      try {
        const rows = await getTasks();
        const full = (rows ?? []).find((t: TaskRow) => t.id === task.id);
        await updateTask(task.id, {
          extra_data: mergeLifeWeekKeyIntoExtraData(full?.extra_data ?? null, null),
        });
        toast.success('已移出本周任务');
        await reloadMountedLists();
      } catch (e) {
        toast.error(toUserMessage(e, '移出失败'));
      }
    },
    [reloadMountedLists],
  );

  const setWeekGoalText = useCallback(
    (weekKey: string, goalId: string, text: string) => {
      onChangeWeekGoals(patchWeekGoal(weekGoals, weekKey, goalId, { text }));
    },
    [onChangeWeekGoals, weekGoals],
  );

  /** 新增一条，或重新指派已有条目的月达标 + 本周名 */
  const confirmAssignFromMonth = useCallback(
    (input: { linkItemId: string; text: string }) => {
      if (!assignTarget) return;
      const { weekKey, goalId } = assignTarget;
      if (goalId) {
        onChangeWeekGoals(
          patchWeekGoal(weekGoals, weekKey, goalId, {
            text: input.text,
            link_item_id: input.linkItemId,
          }),
        );
      } else {
        onChangeWeekGoals(
          appendWeekGoal(weekGoals, weekKey, {
            text: input.text,
            linkItemId: input.linkItemId,
          }),
        );
      }
      setAssignTarget(null);
    },
    [assignTarget, onChangeWeekGoals, weekGoals],
  );

  const clearWeekGoalEntry = useCallback(
    (weekKey: string, goalId: string) => {
      onChangeWeekGoals(removeWeekGoal(weekGoals, weekKey, goalId));
    },
    [onChangeWeekGoals, weekGoals],
  );

  const openAssignNew = useCallback((weekKey: string) => {
    setAssignTarget({ weekKey, goalId: null });
  }, []);

  const openAssignRe = useCallback((weekKey: string, goalId: string) => {
    setAssignTarget({ weekKey, goalId });
  }, []);

  const closeAssign = useCallback(() => setAssignTarget(null), []);

  const closeImport = useCallback(() => setImportTarget(null), []);

  const openProject = useCallback(
    (id: string) => {
      router.push({ pathname: '/edit-project', params: { id } });
    },
    [router],
  );

  const openTask = useCallback(
    (id: string) => {
      router.push({ pathname: '/edit-task', params: { id } });
    },
    [router],
  );

  const onImportAction = useCallback(
    (itemId: string) => {
      const full = importCandidates.find((p) => p.id === itemId);
      if (full) void attachProject(full);
    },
    [attachProject, importCandidates],
  );

  const onImportTaskAction = useCallback(
    (task: TaskTreeNode, project: RoadProjectTreeItem) => {
      void attachTask(task, project);
    },
    [attachTask],
  );

  const resolveProjectImportBlock = useCallback(
    (project: RoadProjectTreeItem) => {
      if (!importWeekKey) return null;
      const full = importCandidates.find((p) => p.id === project.id);
      const tree = importTreeMap[project.id] ?? [];
      return getWeekProjectImportBlockReason(
        full?.extra_data,
        tree,
        importWeekKey,
      );
    },
    [importCandidates, importTreeMap, importWeekKey],
  );

  const isProjectImportDisabled = useCallback(
    (project: RoadProjectTreeItem) => resolveProjectImportBlock(project) != null,
    [resolveProjectImportBlock],
  );

  const isProjectImportSelected = useCallback(
    (project: RoadProjectTreeItem) => resolveProjectImportBlock(project) === 'already',
    [resolveProjectImportBlock],
  );

  const resolveProjectImportLabel = useCallback(
    (project: RoadProjectTreeItem) =>
      weekProjectImportActionLabel(resolveProjectImportBlock(project), '引入项目'),
    [resolveProjectImportBlock],
  );

  const resolveTaskImportBlock = useCallback(
    (task: TaskTreeNode, projectId: string) => {
      if (!importWeekKey) return null;
      const tree = importTreeMap[projectId] ?? [];
      const full = importCandidates.find((p) => p.id === projectId);
      const projectPinnedToWeek =
        parseLifeWeekKey(full?.extra_data) === importWeekKey;
      return getWeekTaskImportBlockReason(task, tree, importWeekKey, {
        projectPinnedToWeek,
      });
    },
    [importCandidates, importTreeMap, importWeekKey],
  );

  const isTaskImportDisabled = useCallback(
    (task: TaskTreeNode, projectId: string) => {
      return resolveTaskImportBlock(task, projectId) != null;
    },
    [resolveTaskImportBlock],
  );

  const isTaskImportSelected = useCallback(
    (task: TaskTreeNode, projectId: string) =>
      resolveTaskImportBlock(task, projectId) === 'already',
    [resolveTaskImportBlock],
  );

  const resolveTaskImportLabel = useCallback(
    (task: TaskTreeNode, projectId: string) => {
      return weekTaskImportActionLabel(resolveTaskImportBlock(task, projectId), '引入');
    },
    [resolveTaskImportBlock],
  );

  const toggleUnassigned = useCallback(() => {
    setUnassignedOpen((v) => !v);
  }, []);

  const goalsForWeek = useCallback(
    (weekKey: string) => weekGoalsOf(weekGoals, weekKey),
    [weekGoals],
  );

  const mountedForGoal = useCallback(
    (weekKey: string, goalId: string) => {
      const weekProjects = projectsByWeek.map.get(weekKey) ?? [];
      const weekTasks = tasksByWeek.get(weekKey) ?? [];
      return {
        projects: weekProjects.filter((p) => (p.weekGoalId ?? '') === goalId),
        tasks: weekTasks.filter((t) => (t.weekGoalId ?? '') === goalId),
      };
    },
    [projectsByWeek.map, tasksByWeek],
  );

  /** 已分周但未挂到（或挂到已删除）具体周目标的旧数据 */
  const orphanMountedForWeek = useCallback(
    (weekKey: string) => {
      const goals = weekGoalsOf(weekGoals, weekKey);
      const ids = new Set(goals.map((g) => g.id));
      const weekProjects = projectsByWeek.map.get(weekKey) ?? [];
      const weekTasks = tasksByWeek.get(weekKey) ?? [];
      return {
        projects: weekProjects.filter((p) => !p.weekGoalId || !ids.has(p.weekGoalId)),
        tasks: weekTasks.filter((t) => !t.weekGoalId || !ids.has(t.weekGoalId)),
      };
    },
    [projectsByWeek.map, tasksByWeek, weekGoals],
  );

  useEffect(() => {
    if (!importTarget) {
      setImportCandidates([]);
      setImportCategories([]);
      setImportTreeMap({});
      setImportBusyId(null);
    }
  }, [importTarget]);

  return {
    lr,
    insets,
    weeks,
    weekGoals,
    monthAcceptance,
    currentWeekKey,
    expandedWeekKey,
    unassignedOpen,
    projectsByWeek,
    tasksByWeek,
    mountedTreeMap,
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
  };
}

