/**
 * 周目标「引入项目/任务」：打开候选树、挂载、互斥校验。
 * Hub 本周推进与月编辑 MonthWeekProjectsEditor 共用。
 */
import type { RoadProjectTreeItem } from '@/components/life-road/RoadProjectTaskTreeList';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  mergeLifeWeekKeyIntoExtraData,
  parseLifeWeekKey,
} from '@/hooks/bridges/life-road/project-road-link';
import { alignProjectExtraScheduleToWeekKey } from '@/lib/life-road/life-road-weeks';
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
  updateTask,
  type TaskTreeNode,
} from '@/hooks/bridges/repositories/tasks/task';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

export type WeekGoalImportTarget = {
  weekKey: string;
  weekLabel: string;
  weekGoalId: string;
  weekGoalText: string;
};

export type UseWeekGoalImportParams = {
  /** 已保存的月节点 id；未保存时禁止引入 */
  monthNodeId: string | null;
  /** 引入成功后刷新（Hub 重拉周挂载 / 月编辑重拉项目列表） */
  onImported: () => void;
};

export function useWeekGoalImport({ monthNodeId, onImported }: UseWeekGoalImportParams) {
  const router = useRouter();
  const [importTarget, setImportTarget] = useState<WeekGoalImportTarget | null>(null);
  const [importCandidates, setImportCandidates] = useState<ProjectRow[]>([]);
  const [importCategories, setImportCategories] = useState<ProjectCategoryRow[]>([]);
  const [importTreeMap, setImportTreeMap] = useState<Record<string, TaskTreeNode[]>>({});
  const [importLoading, setImportLoading] = useState(false);
  const [importBusyId, setImportBusyId] = useState<string | null>(null);

  const ensureSaved = useCallback(() => {
    if (!monthNodeId) {
      toast.warn('请先保存月节点，再挂项目或任务');
      return false;
    }
    return true;
  }, [monthNodeId]);

  const openImport = useCallback(
    async (target: WeekGoalImportTarget) => {
      if (!ensureSaved()) return;
      const gid = target.weekGoalId.trim();
      const weekKey = target.weekKey.trim();
      if (!gid || !weekKey) {
        toast.warn('请先创建本周目标，再挂项目');
        return;
      }
      setImportTarget({
        weekKey,
        weekLabel: target.weekLabel.trim() || '本周',
        weekGoalId: gid,
        weekGoalText: target.weekGoalText.trim() || '本周目标',
      });
      setImportLoading(true);
      try {
        const [all, categories] = await Promise.all([getProjects(), getProjectCategories()]);
        const candidates = (all ?? []).filter(
          (p) => p.status !== 'cancelled' && !isProjectInInboxCategory(p.category_id),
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

  const closeImport = useCallback(() => setImportTarget(null), []);

  const importWeekKey = importTarget?.weekKey ?? null;
  const importWeekGoalId = importTarget?.weekGoalId ?? null;

  const importTreeItems = useMemo((): RoadProjectTreeItem[] => {
    return importCandidates.map((p) => {
      const weekKey = parseLifeWeekKey(p.extra_data);
      const onThisWeek = importWeekKey != null && weekKey === importWeekKey;
      const tree = importTreeMap[p.id] ?? [];
      const hasPinnedTasks =
        importWeekKey != null &&
        getWeekProjectImportBlockReason(p.extra_data, tree, importWeekKey) === 'tasks';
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
        let nextExtra = mergeLifeWeekKeyIntoExtraData(
          project.extra_data,
          importWeekKey,
          importWeekGoalId,
        );
        let nextDueDate = project.due_date;
        const aligned = alignProjectExtraScheduleToWeekKey(nextExtra, importWeekKey);
        if (aligned) {
          nextExtra = aligned.extra_data;
          nextDueDate = aligned.due_date;
        }
        await updateProject(project.id, {
          life_month_goal_id: monthNodeId,
          extra_data: nextExtra,
          due_date: nextDueDate,
        });
        toast.success(`已引入项目「${project.name}」并对齐本周时间`);
        onImported();
        setImportCandidates((prev) =>
          prev.map((p) =>
            p.id === project.id
              ? {
                  ...p,
                  life_month_goal_id: monthNodeId,
                  extra_data: nextExtra,
                  due_date: nextDueDate,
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
      onImported,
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
        onImported();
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
      onImported,
    ],
  );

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

  useEffect(() => {
    if (!importTarget) {
      setImportCandidates([]);
      setImportCategories([]);
      setImportTreeMap({});
      setImportBusyId(null);
    }
  }, [importTarget]);

  return {
    importTarget,
    importCategories,
    importTreeMap,
    importTreeItems,
    importLoading,
    importBusyId,
    openImport,
    closeImport,
    openProject,
    openTask,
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
