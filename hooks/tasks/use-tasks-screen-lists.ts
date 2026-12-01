/**
 * 任务页列表派生：筛选、收集箱、项目/待办排序计数、导航入口、习惯摘要。
 * 主 Hook（use-tasks-screen）只接线本 Hook。
 */
import {
  isHabitGridItemCompletedToday,
  isHabitHiddenByCalendarCycleOnTasks,
  isHabitScheduledToday,
  type HabitSection,
} from '@/hooks/tasks/habit-grid-helpers';
import {
  getInboxRetentionDaysLeft,
  isInboxAbandonedProject,
  projectMatchesInboxInnerFilter,
  type InboxInnerFilter,
} from '@/hooks/tasks/inbox-archive-helpers';
import type { ProjectListFlatItem } from '@/components/tasks/tasks-project-list-item';
import { acknowledgeInboxSources } from '@/lib/repositories/notifications/notification-inbox';
import { isHabitDayDisplayCompleted } from '@/lib/repositories/habits/habit-goal';
import {
  INBOX_PROJECT_CATEGORY_ID,
  INBOX_PROJECT_CATEGORY_NAME,
  isProjectInInboxCategory,
} from '@/lib/repositories/projects/constants';
import {
  listOrphanProjectCompletionLogs,
  type ProjectCompletionLogRow,
} from '@/lib/repositories/projects/project-completion-logs';
import {
  buildProjectLockMap,
  sortProjectsForList,
} from '@/lib/repositories/projects/project-prerequisites';
import type {
  ProjectCategoryRow,
  ProjectRow,
} from '@/lib/repositories/projects/project.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { isTaskShelvedStatus } from '@/lib/repositories/tasks/task.types';
import { isStandaloneTodoTask, standaloneTodoEditorHref } from '@/lib/tasks/standalone-todo-task';
import {
  applyProjectListFilter,
  applyTaskListFilter,
  EMPTY_TASK_LIST_FILTER,
  type TaskListFilterState,
} from '@/lib/tasks/task-list-filter';
import {
  isStandaloneTodoOpen,
  isStandaloneTodoRepeatWaiting,
  isStandaloneTodoTomorrowPreview,
  standaloneTodoPassesDayBoundaryFilter,
} from '@/lib/tasks/standalone-todo-visibility';
import { sortHabitGridSections } from '@/lib/tasks/habit-grid-sort';
import { logicalYmdToLocalDate } from '@/lib/tasks/tasks-logical-day';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import {
  isTasksModuleLoadingEnabled,
  shouldShowTasksSectionSkeleton,
  type TasksLoadState,
} from '@/lib/tasks/tasks-page-module-loading';
import { sortStandaloneTodosLocally } from '@/lib/services';
import {
  findTaskRowInProjectTreeMap,
} from '@/hooks/tasks/tasks-screen-helpers';
import {
  isLeafProjectWithoutTasks,
  projectToFrogTaskRow,
} from '@/lib/tasks/project-frog';
import { useRouter } from 'expo-router';
import React from 'react';
import { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

export type UseTasksScreenListsParams = {
  logicalTodayYmd: string;
  dayBoundary: TasksDayBoundary;
  projectTab: string;
  projects: ProjectRow[];
  projectCategories: ProjectCategoryRow[];
  projectTaskTreeMap: Record<string, TaskTreeNode[]>;
  standaloneTodos: TaskRow[];
  setStandaloneTodos: React.Dispatch<React.SetStateAction<TaskRow[]>>;
  matrixWeekTasks: TaskRow[];
  setMatrixWeekTasks: React.Dispatch<React.SetStateAction<TaskRow[]>>;
  habitSections: HabitSection[];
  tasksLoadStateHabits: TasksLoadState['habits'];
};

export function useTasksScreenLists(params: UseTasksScreenListsParams) {
  const {
    logicalTodayYmd,
    dayBoundary,
    projectTab,
    projects,
    projectCategories,
    projectTaskTreeMap,
    standaloneTodos,
    setStandaloneTodos,
    matrixWeekTasks,
    setMatrixWeekTasks,
    habitSections,
    tasksLoadStateHabits,
  } = params;

  const router = useRouter();
  const standaloneTodoSwipeableRefs = React.useRef<Record<string, SwipeableMethods | null>>({});

  const [todoListFilter, setTodoListFilter] =
    React.useState<TaskListFilterState>(EMPTY_TASK_LIST_FILTER);
  const [projectListFilter, setProjectListFilter] =
    React.useState<TaskListFilterState>(EMPTY_TASK_LIST_FILTER);

  const habitScheduleAnchorDate = React.useMemo(
    () => logicalYmdToLocalDate(logicalTodayYmd),
    [logicalTodayYmd],
  );

  const projectLockMap = React.useMemo(
    () => buildProjectLockMap(projects, projectTaskTreeMap, logicalTodayYmd),
    [logicalTodayYmd, projects, projectTaskTreeMap],
  );

  const lockedProjectIds = React.useMemo(() => {
    const ids = new Set<string>();
    projectLockMap.forEach((info, id) => {
      if (info.locked) ids.add(id);
    });
    return ids;
  }, [projectLockMap]);

  const projectsInActiveTab = React.useMemo(() => {
    const base =
      projectTab === 'all'
        ? projects.filter((p) => !isProjectInInboxCategory(p.category_id))
        : projectTab === INBOX_PROJECT_CATEGORY_ID
          ? projects.filter((p) => isProjectInInboxCategory(p.category_id))
          : projects.filter((p) => p.category_id === projectTab);
    return sortProjectsForList(base, lockedProjectIds);
  }, [lockedProjectIds, projects, projectTab]);

  const projectListTasksByProjectId = React.useMemo(() => {
    const map: Record<string, TaskRow[]> = {};
    for (const project of projectsInActiveTab) {
      const nodes = projectTaskTreeMap[project.id] ?? [];
      const rows: TaskRow[] = [];
      const walk = (list: TaskTreeNode[]) => {
        for (const node of list) {
          const { children, ...rest } = node;
          rows.push(rest as TaskRow);
          if (Array.isArray(children) && children.length > 0) walk(children);
        }
      };
      walk(nodes);
      map[project.id] = rows;
    }
    return map;
  }, [projectTaskTreeMap, projectsInActiveTab]);

  const projectsShownInList = React.useMemo(
    () =>
      applyProjectListFilter(projectsInActiveTab, projectListFilter, {
        logicalTodayYmd,
        tasksByProjectId: projectListTasksByProjectId,
      }),
    [logicalTodayYmd, projectListFilter, projectListTasksByProjectId, projectsInActiveTab],
  );

  const [orphanCompletionLogs, setOrphanCompletionLogs] = React.useState<ProjectCompletionLogRow[]>([]);
  const [inboxInnerFilter, setInboxInnerFilter] = React.useState<InboxInnerFilter>('all');
  const [inboxSearchQuery, setInboxSearchQuery] = React.useState('');
  const [inboxDetailProjectId, setInboxDetailProjectId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (projectTab !== INBOX_PROJECT_CATEGORY_ID) {
      setOrphanCompletionLogs([]);
      setInboxInnerFilter('all');
      setInboxSearchQuery('');
      setInboxDetailProjectId(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const alive = new Set(projects.map((p) => p.id));
        const logs = await listOrphanProjectCompletionLogs(alive);
        if (!cancelled) setOrphanCompletionLogs(logs);
      } catch (e) {
        console.warn('加载收集箱履历摘要失败', e);
        if (!cancelled) setOrphanCompletionLogs([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectTab, projects]);

  const inboxStats = React.useMemo(() => {
    const inboxProjects = projects.filter((p) => isProjectInInboxCategory(p.category_id));
    let doneCount = 0;
    let abandonedCount = 0;
    let nearestRetentionDays: number | null = null;
    for (const p of inboxProjects) {
      if (isInboxAbandonedProject(p)) abandonedCount += 1;
      else doneCount += 1;
      const left = getInboxRetentionDaysLeft(p, logicalTodayYmd);
      if (nearestRetentionDays == null || left < nearestRetentionDays) {
        nearestRetentionDays = left;
      }
    }
    return {
      fullCount: inboxProjects.length,
      doneCount,
      abandonedCount,
      nearestRetentionDays: inboxProjects.length > 0 ? nearestRetentionDays : null,
    };
  }, [logicalTodayYmd, projects]);

  const inboxDetailProject = React.useMemo(
    () =>
      inboxDetailProjectId
        ? (projects.find((p) => p.id === inboxDetailProjectId) ?? null)
        : null,
    [inboxDetailProjectId, projects],
  );

  const projectListFlatItems = React.useMemo((): ProjectListFlatItem[] => {
    if (projectTab !== INBOX_PROJECT_CATEGORY_ID) {
      return projectsShownInList.map((p) => ({ kind: 'project' as const, key: p.id, project: p }));
    }

    const q = inboxSearchQuery.trim().toLowerCase();
    const nameHit = (name: string) => !q || name.toLowerCase().includes(q);
    const items: ProjectListFlatItem[] = [];

    const showProjects = inboxInnerFilter !== 'log';
    const showLogs = inboxInnerFilter === 'all' || inboxInnerFilter === 'log';

    if (showProjects) {
      const filtered = projectsInActiveTab.filter(
        (p) => projectMatchesInboxInnerFilter(p, inboxInnerFilter) && nameHit(p.name),
      );
      if (filtered.length > 0) {
        items.push({
          kind: 'inbox-section',
          key: 'inbox-section:full',
          title: '仍保留完整细节',
          meta: `${filtered.length} 个项目`,
        });
        for (const p of filtered) {
          items.push({ kind: 'project', key: p.id, project: p });
        }
      }
    }

    if (showLogs) {
      const logs = orphanCompletionLogs.filter((log) => nameHit(log.name));
      if (logs.length > 0) {
        items.push({
          kind: 'inbox-section',
          key: 'inbox-section:log',
          title: '已压缩为完成履历',
          meta: `只读快照 · ${logs.length} 条`,
        });
        for (const log of logs) {
          items.push({ kind: 'log', key: `log:${log.id}`, log });
        }
      }
    }

    return items;
  }, [
    inboxInnerFilter,
    inboxSearchQuery,
    orphanCompletionLogs,
    projectTab,
    projectsInActiveTab,
    projectsShownInList,
  ]);

  const findVisibleTask = React.useCallback(
    (taskId: string): TaskRow | undefined => {
      const fromLists =
        standaloneTodos.find((t) => t.id === taskId) ??
        matrixWeekTasks.find((t) => t.id === taskId) ??
        findTaskRowInProjectTreeMap(projectTaskTreeMap, taskId);
      if (fromLists) return fromLists;
      const project = projects.find((p) => p.id === taskId);
      if (!project || !isLeafProjectWithoutTasks(project, (projectTaskTreeMap[project.id] ?? []).length)) {
        return undefined;
      }
      return projectToFrogTaskRow(project);
    },
    [standaloneTodos, matrixWeekTasks, projectTaskTreeMap, projects],
  );

  const patchVisibleTask = React.useCallback(
    (taskId: string, patch: Partial<TaskRow> | ((row: TaskRow) => TaskRow)) => {
      const apply = (row: TaskRow) => (typeof patch === 'function' ? patch(row) : { ...row, ...patch });
      setStandaloneTodos((prev) =>
        sortStandaloneTodosLocally(
          prev.map((t) => (t.id === taskId ? apply(t) : t)),
          logicalTodayYmd),
      );
      setMatrixWeekTasks((prev) => prev.map((t) => (t.id === taskId ? apply(t) : t)));
    },
    [logicalTodayYmd, setMatrixWeekTasks, setStandaloneTodos],
  );

  // 标签就绪后终排：先按日界隐藏「今日之前已完成/取消」，再结构层 + 标签权重终排
  const standaloneTodosSorted = React.useMemo(
    () =>
      sortStandaloneTodosLocally(
        standaloneTodos.filter((t) =>
          standaloneTodoPassesDayBoundaryFilter(t, dayBoundary, logicalTodayYmd),
        ),
        logicalTodayYmd),
    [dayBoundary, logicalTodayYmd, standaloneTodos],
  );

  const standaloneTodosShown = React.useMemo(
    () =>
      applyTaskListFilter(standaloneTodosSorted, todoListFilter, {
        logicalTodayYmd,
      }),
    [logicalTodayYmd, standaloneTodosSorted, todoListFilter],
  );

  const standaloneTodoOpenCount = React.useMemo(
    () => standaloneTodosSorted.filter((t) => isStandaloneTodoOpen(t)).length,
    [standaloneTodosSorted],
  );
  const standaloneTodoTodayCount = React.useMemo(
    () =>
      standaloneTodosSorted.filter((t) => {
        if (!isStandaloneTodoOpen(t)) return false;
        if (isStandaloneTodoTomorrowPreview(t, logicalTodayYmd)) return false;
        if (isStandaloneTodoRepeatWaiting(t, logicalTodayYmd)) return false;
        const due = t.due_date?.slice(0, 10) ?? '';
        return !due || due === logicalTodayYmd;
      }).length,
    [logicalTodayYmd, standaloneTodosSorted],
  );
  const standaloneTodoShelvedCount = React.useMemo(
    () => standaloneTodosSorted.filter((t) => isTaskShelvedStatus(t.status)).length,
    [standaloneTodosSorted],
  );

  const projectCategoryMap = React.useMemo(() => {
    const map = new Map<string, string>();
    projectCategories.forEach((category) => {
      map.set(category.id, category.name);
    });
    return map;
  }, [projectCategories]);

  const projectTabs = React.useMemo(() => {
    const base: Array<{ key: string; label: string }> = [
      { key: 'all', label: '全部' },
      { key: INBOX_PROJECT_CATEGORY_ID, label: INBOX_PROJECT_CATEGORY_NAME },
    ];
    const extra = projectCategories
      .filter((c) => c.id !== INBOX_PROJECT_CATEGORY_ID)
      .map((c) => ({ key: c.id, label: c.name }));
    return [...base, ...extra];
  }, [projectCategories]);

  const openProject = React.useCallback((id: string) => {
    void acknowledgeInboxSources({ entity: { kind: 'project', id } });
    router.push({ pathname: '/edit-project', params: { id } });
  }, [router]);

  const openTask = React.useCallback((id: string) => {
    if (projects.some((p) => p.id === id)) {
      openProject(id);
      return;
    }
    void acknowledgeInboxSources({ entity: { kind: 'task', id } });
    const row = findVisibleTask(id);
    if (row && isStandaloneTodoTask(row)) {
      router.push(standaloneTodoEditorHref(id));
      return;
    }
    router.push({ pathname: '/task/[id]', params: { id } });
  }, [findVisibleTask, openProject, projects, router]);

  const openQuickAddTaskForProject = React.useCallback((project: ProjectRow) => {
    router.push({
      pathname: '/add-task',
      params: {
        source: `tasks-quick-add-${project.id}`,
        projectId: project.id,
        categoryId: project.category_id ?? INBOX_PROJECT_CATEGORY_ID,
      },
    });
  }, [router]);

  /** 情境内：未完成在前、已完成沉底；不再按标签权重排序。 */
  const displayHabitSections = React.useMemo(() => {
    return sortHabitGridSections(habitSections, undefined, {
      isCompleted: (it) => isHabitGridItemCompletedToday(it, logicalTodayYmd),
    });
  }, [habitSections, logicalTodayYmd]);

  const habitsCollapseSummary = React.useMemo(() => {
    let total = 0;
    let pending = 0;
    for (const section of habitSections) {
      for (const item of section.items) {
        if (isHabitHiddenByCalendarCycleOnTasks(item.extraData, habitScheduleAnchorDate)) continue;
        total += 1;
        const scheduleAllowsToday = item.extraData
          ? isHabitScheduledToday(item.extraData, habitScheduleAnchorDate)
          : true;
        const isBreak = item.kind === 'break';
        const goalMet = isBreak
          ? scheduleAllowsToday &&
            isHabitDayDisplayCompleted({
              kind: item.kind,
              todayCount: item.todayCount,
              dailyGoal: item.dailyGoal,
              hasDayRecord: item.hasTodayRecord,
              ymd: logicalTodayYmd,
              logicalTodayYmd,
            })
          : isHabitGridItemCompletedToday(item, logicalTodayYmd);
        if (!goalMet) pending += 1;
      }
    }
    if (total === 0) return '暂无习惯';
    if (pending === 0) return `${total} 项 · 今日已完成`;
    return `${total} 项 · 待完成 ${pending}`;
  }, [habitSections, habitScheduleAnchorDate, logicalTodayYmd]);

  const showHabitsSectionSkeleton =
    isTasksModuleLoadingEnabled() &&
    shouldShowTasksSectionSkeleton(
      tasksLoadStateHabits,
      habitSections.some((s) => s.items.length > 0),
    );

  return {
    displayHabitSections,
    findVisibleTask,
    habitScheduleAnchorDate,
    habitsCollapseSummary,
    inboxDetailProject,
    inboxDetailProjectId,
    inboxInnerFilter,
    inboxSearchQuery,
    inboxStats,
    lockedProjectIds,
    openProject,
    openQuickAddTaskForProject,
    openTask,
    orphanCompletionLogs,
    patchVisibleTask,
    projectCategoryMap,
    projectListFilter,
    projectListFlatItems,
    projectListTasksByProjectId,
    projectLockMap,
    projectTabs,
    projectsInActiveTab,
    projectsShownInList,
    router,
    setInboxDetailProjectId,
    setInboxInnerFilter,
    setInboxSearchQuery,
    setProjectListFilter,
    setTodoListFilter,
    showHabitsSectionSkeleton,
    standaloneTodoOpenCount,
    standaloneTodoShelvedCount,
    standaloneTodoSwipeableRefs,
    standaloneTodoTodayCount,
    standaloneTodosShown,
    standaloneTodosSorted,
    todoListFilter,
  };
}
