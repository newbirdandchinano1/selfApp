/**
 * 任务 Tab 加载与列表态：projects/tasks/habits/categories reload、展开偏好、静默同步。
 * 主 Hook（use-tasks-screen）只接线本 Hook 导出的 reload/load* 与列表 state。
 */
import {
  overlayHabitSectionsWithLocalCheckIns,
  type HabitSection,
} from '@/hooks/tasks/habit-grid-helpers';
import {
  HABITS_RELOAD_DEBOUNCE_MS,
  HEATMAP_RELOAD_DEBOUNCE_MS,
  POST_MUTATION_SYNC_DELAY_MS,
  applyDeadlineTaskPriorityBumps,
  applyDueSoonProjectPriorityBump,
} from '@/hooks/tasks/tasks-screen-helpers';
import { reactivateInboxCompletedProjectsWithOpenTasks } from '@/hooks/tasks/tasks-project-mutations';
import { useLocalQuery } from '@/hooks/use-local-query';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import {
  buildHabitSectionsFromGrid,
  EMPTY_POST_MUTATION_SYNC_PENDING,
  filterProjectsForTab,
  habitLookupFromSections,
  mergeExpandedHabitSections,
  mergeExpandedProjectIdsWithDefaults,
  type TasksPostMutationSyncPending,
} from '@/hooks/tasks/tasks-list-reload';
import {
  loadTasksListPrefsBundle,
  saveExpandedProjectState,
  saveHideCompletedProjectTasksPref,
  saveMainListViewPref,
  type TasksMainListView,
} from '@/hooks/tasks/tasks-prefs';
import { notifyFrogScheduleChanged } from '@/lib/tasks/schedule-events';
import { consumeForceFullApiRefreshAfterLocalClear } from '@/lib/page-api-session';
import { markTabHomeUiLoadEnd, markTabHomeUiLoadStart } from '@/lib/page-api-ui-load-timing';
import { listUiRefreshTables } from '@/lib/page-api-scope';
import {
  fetchProjectsListForTab,
  mergeProjectRowsById,
  mergeProjectTaskTreeMaps,
  reconcileProjectRowsForTab,
  reconcileProjectTaskTreeMapsForTab,
} from '@/lib/tasks/projects-list-api';
import {
  scheduleSyncBreakHabitCompletions,
} from '@/lib/repositories/habits/habit-break-success';
import {
  scheduleSyncBuildHabitCompletions,
} from '@/lib/repositories/habits/habit-build-success';
import {
  getHabitDayRecordFlagsForYmd,
  getTodayHabitCountsMap,
  loadHabitCheckInPageData,
} from '@/lib/repositories/habits/habit-check-in';
import { INBOX_PROJECT_FULL_RETENTION_DAYS } from '@/lib/repositories/projects/constants';
import {
  compressInboxProjectsPastRetentionDays,
  getProjectCategories,
  getProjects,
} from '@/lib/repositories/projects/project';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import {
  archiveCancelledEntitiesDueForInbox,
  syncDerivedWorkflowStatuses,
} from '@/lib/repositories/projects/sync-workflow-status';
import {
  evaluateProjectsProgressHabitsMap,
  type ProjectProgressHabitsEvaluation,
} from '@/lib/repositories/projects/project-progress-habits';
import {
  formatProjectRoadCaption,
  roadWeekCaptionKey,
} from '@/lib/life-road/project-road-link';
import { listWeeksInMonth } from '@/lib/life-road/life-road-weeks';
import { getLifeRoadNodesLocal } from '@/lib/repositories/life-road/life-road-node';
import {
  getProjectTaskTreeMap,
  getTasks,
  type TaskTreeNode,
} from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  syncAllHabitBoundTaskCompletions,
} from '@/lib/repositories/tasks/task-habit-binding';
import { applyRepeatingTaskRollovers } from '@/lib/tasks/task-repeat-rollover';
import { fetchTasksHabitsGrid } from '@/lib/tasks/tasks-habits-grid-api';
import {
  getLogicalLocalYmd,
  type TasksDayBoundary,
} from '@/lib/tasks/tasks-logical-day';
import { isAbortError } from '@/lib/cloud-fetch-retry';
import {
  IDLE_TASKS_LOAD_STATE,
  isTasksModuleLoadingEnabled,
  markModuleLoading,
  markModuleResult,
  shouldShowTasksFullPageSkeleton,
  type TasksLoadState,
} from '@/lib/tasks/tasks-page-module-loading';
import {
  fetchMatrixWeekTasks,
  fetchStandaloneTodos,
  fetchTasksPageCoreData,
  fetchTasksPageData,
  resolveMatrixProjectIds,
} from '@/lib/tasks-page-api';
import { fetchTasksBootstrapV2Bundle } from '@/lib/tasks/tasks-bootstrap-v2-api';
import { syncTasksTableFromApi } from '@/lib/tasks/tasks-table-sync';
import { subscribePointsBalanceChanged } from '@/lib/points-balance-events';
import { getPointsBalance } from '@/lib/repositories/points/points';
import { syncScheduleSlotReminderNotifications } from '@/lib/tasks/schedule-slot-reminder-notifications';
import { syncTaskDeadlineReminderNotifications } from '@/lib/tasks/task-deadline-reminder-notifications';
import { syncProjectProgressReminderNotifications } from '@/lib/tasks/project-progress-reminder-notifications';
import React from 'react';
import { LayoutAnimation, Platform } from 'react-native';

export const TASKS_PAGE_API_KEY = 'tabs/tasks';
const LOCAL_TABLES = listUiRefreshTables(TASKS_PAGE_API_KEY);

export type UseTasksScreenLoadDeps = {
  dayBoundary: TasksDayBoundary;
  logicalTodayYmd: string;
  projectTab: string;
};

export function useTasksScreenLoad(deps: UseTasksScreenLoadDeps) {
  const { dayBoundary, logicalTodayYmd, projectTab } = deps;

  const { wrapLoad, resetSync } = usePageApiSync(TASKS_PAGE_API_KEY);
  /** 用户在本页做过写操作后调用，下次聚焦时再从后端全量拉取 */
  const markPageDirty = resetSync;

  const [initialTasksLoadPending, setInitialTasksLoadPending] = React.useState(true);
  const [tasksLoadState, setTasksLoadState] = React.useState<TasksLoadState>(IDLE_TASKS_LOAD_STATE);
  const [hasLocalTasksSnapshot, setHasLocalTasksSnapshot] = React.useState(false);
  const reloadAbortRef = React.useRef<AbortController | null>(null);
  const tasksModuleLoadingEnabled = isTasksModuleLoadingEnabled();
  const tasksFullPageSkeletonPending = shouldShowTasksFullPageSkeleton({
    enabled: tasksModuleLoadingEnabled,
    hasLocalSnapshot: hasLocalTasksSnapshot,
    core: tasksLoadState.core,
    legacyPending: initialTasksLoadPending,
  });

  const [pointsBalance, setPointsBalance] = React.useState(0);
  React.useEffect(() => {
    return subscribePointsBalanceChanged(setPointsBalance);
  }, []);

  const [mainListView, setMainListView] = React.useState<TasksMainListView>('projects');
  const [projects, setProjects] = React.useState<ProjectRow[]>([]);
  const [projectHabitProgressById, setProjectHabitProgressById] = React.useState<
    Map<string, ProjectProgressHabitsEvaluation>
  >(() => new Map());
  const [projectCategories, setProjectCategories] = React.useState<ProjectCategoryRow[]>([]);
  const [lifeRoadTitleById, setLifeRoadTitleById] = React.useState<Map<string, string>>(
    () => new Map(),
  );
  const [standaloneTodos, setStandaloneTodos] = React.useState<TaskRow[]>([]);
  const [matrixWeekTasks, setMatrixWeekTasks] = React.useState<TaskRow[]>([]);
  const [completionHeatmapReloadToken, setCompletionHeatmapReloadToken] = React.useState(0);
  const [projectTaskTreeMap, setProjectTaskTreeMap] = React.useState<Record<string, TaskTreeNode[]>>(
    {},
  );
  const [expandedProjectIds, setExpandedProjectIds] = React.useState<Record<string, boolean>>({});
  const [hideCompletedProjectTasks, setHideCompletedProjectTasks] = React.useState(false);
  const [habitSections, setHabitSections] = React.useState<HabitSection[]>([]);
  /** 丢弃过期的 loadHabits 结果，避免乐观更新后被陈旧请求覆盖。 */
  const habitLoadGenerationRef = React.useRef(0);
  const [habitLookupById, setHabitLookupById] = React.useState<
    Map<string, { name: string; icon: string }>
  >(() => new Map());
  const [expandedHabitSections, setExpandedHabitSections] = React.useState<Record<string, boolean>>(
    {},
  );

  const postMutationSyncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const heatmapReloadTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const habitsReloadTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPostMutationSyncRef = React.useRef<TasksPostMutationSyncPending>({
    ...EMPTY_POST_MUTATION_SYNC_PENDING,
  });

  const reloadGenerationRef = React.useRef(0);
  const projectTabApiReadyRef = React.useRef(false);
  const skipProjectsListEffectOnceRef = React.useRef(false);
  const loadProjectsListFromApiRef = React.useRef<
    | ((
        tab: string,
        opts?: {
          forceRefresh?: boolean;
          generation?: number;
          replaceMap?: boolean;
          hideCompletedProjectTasks?: boolean;
        },
      ) => Promise<Record<string, TaskTreeNode[]>>)
    | null
  >(null);
  const projectsRef = React.useRef(projects);
  projectsRef.current = projects;

  React.useEffect(() => {
    return () => {
      if (postMutationSyncTimerRef.current) clearTimeout(postMutationSyncTimerRef.current);
      if (heatmapReloadTimerRef.current) clearTimeout(heatmapReloadTimerRef.current);
      if (habitsReloadTimerRef.current) clearTimeout(habitsReloadTimerRef.current);
    };
  }, []);

  const refreshProjectHabitProgress = React.useCallback(async (rows?: ProjectRow[]) => {
    const list = rows ?? projectsRef.current;
    try {
      const map = await evaluateProjectsProgressHabitsMap(list);
      setProjectHabitProgressById(map);
    } catch (err) {
      console.warn('加载项目习惯进度失败', err);
      setProjectHabitProgressById(new Map());
    }
  }, []);

  const loadProjects = React.useCallback(async () => {
    try {
      let rows = await getProjects();
      const dueSoonBumped = await applyDueSoonProjectPriorityBump(rows, logicalTodayYmd);
      if (dueSoonBumped > 0) {
        rows = await getProjects();
      }
      setProjects(rows);
      void refreshProjectHabitProgress(rows);
      return rows;
    } catch (err) {
      console.warn('加载项目列表失败', err);
      setProjects([]);
      setProjectHabitProgressById(new Map());
      return [];
    }
  }, [logicalTodayYmd, refreshProjectHabitProgress]);

  const refreshLifeRoadTitles = React.useCallback(async () => {
    try {
      const nodes = await getLifeRoadNodesLocal();
      const map = new Map<string, string>();
      for (const n of nodes) {
        const monthCaption =
          n.kind === 'month' && n.month != null
            ? formatProjectRoadCaption({ month: n.month, monthTitle: n.title })
            : n.title;
        map.set(n.id, monthCaption);
        if (n.kind === 'month' && n.calendar_year != null && n.month != null) {
          for (const week of listWeeksInMonth(n.calendar_year, n.month)) {
            map.set(
              roadWeekCaptionKey(n.id, week.weekKey),
              formatProjectRoadCaption({
                month: n.month,
                monthTitle: n.title,
                weekKey: week.weekKey,
                weekLabel: week.label,
              }),
            );
          }
        }
      }
      setLifeRoadTitleById(map);
    } catch (err) {
      console.warn('加载道路标题失败', err);
      setLifeRoadTitleById(new Map());
    }
  }, []);

  React.useEffect(() => {
    void refreshLifeRoadTitles();
  }, [projects, refreshLifeRoadTitles]);

  const onHideCompletedProjectTasksChange = React.useCallback(
    (hide: boolean) => {
      setHideCompletedProjectTasks(hide);
      void saveHideCompletedProjectTasksPref(hide);
      // 开启隐藏：仅客户端 filterProjectListTaskTree 过滤列表即可。
      // 勿用 includeCompleted=false 重拉并 replaceMap，否则共享任务树丢掉终态，
      // 日程表 resolveSubject 会把已完成任务当成「已删除」。
      // 关闭隐藏：再拉一次，确保接口带回本地可能尚未拼全的终态任务。
      if (!hide && projectTabApiReadyRef.current) {
        void loadProjectsListFromApiRef.current?.(projectTab, {
          replaceMap: true,
          hideCompletedProjectTasks: false,
        });
      }
    },
    [projectTab],
  );

  const onMainListViewChange = React.useCallback((view: TasksMainListView) => {
    setMainListView(view);
    void saveMainListViewPref(view);
  }, []);

  const loadProjectCategories = React.useCallback(async (): Promise<ProjectCategoryRow[]> => {
    try {
      const rows = await getProjectCategories();
      setProjectCategories(rows);
      return rows;
    } catch (err) {
      console.warn('加载项目分类失败', err);
      setProjectCategories([]);
      return [];
    }
  }, []);

  const loadTasks = React.useCallback(
    async (opts?: {
      forceRefresh?: boolean;
      forceLocal?: boolean;
      /** 后台对齐：不触发列表 LayoutAnimation */
      silent?: boolean;
    }): Promise<number> => {
      try {
        let rows = await getTasks(opts);
        const logicalToday = getLogicalLocalYmd(new Date(), dayBoundary);
        const rolled = await applyRepeatingTaskRollovers(rows, logicalToday, dayBoundary);
        const priorityBumped = await applyDeadlineTaskPriorityBumps(rows, logicalToday);
        if (rolled > 0 || priorityBumped > 0) {
          if (!opts?.silent) {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          }
          rows = await getTasks(opts);
        }

        const standalone = await fetchStandaloneTodos({
          boundary: dayBoundary,
          serverFallback: true,
          forceLocal: opts?.forceLocal,
          forceRefresh: opts?.forceRefresh,
        });
        setStandaloneTodos(standalone.tasks);
        return rolled + priorityBumped;
      } catch (err) {
        console.warn('加载任务列表失败', err);
        return 0;
      }
    },
    [dayBoundary],
  );

  const loadHabits = React.useCallback(
    async (opts?: { signal?: AbortSignal }): Promise<boolean> => {
      const generation = ++habitLoadGenerationRef.current;
      try {
        const data = await fetchTasksHabitsGrid({
          boundary: dayBoundary,
          serverFallback: true,
          signal: opts?.signal,
        });
        scheduleSyncBreakHabitCompletions();
        scheduleSyncBuildHabitCompletions();
        if (generation !== habitLoadGenerationRef.current) return false;
        const [recordFlags, todayCounts, checkInPage] = await Promise.all([
          getHabitDayRecordFlagsForYmd(logicalTodayYmd),
          getTodayHabitCountsMap(logicalTodayYmd),
          loadHabitCheckInPageData(),
        ]);
        if (generation !== habitLoadGenerationRef.current) return false;
        const sections = buildHabitSectionsFromGrid(data.sections as HabitSection[], {
          logicalTodayYmd,
          recordFlags,
          todayCounts,
          checkInsMaps: checkInPage.checkInsMaps,
        });
        if (generation !== habitLoadGenerationRef.current) return false;
        setHabitLookupById(habitLookupFromSections(sections));
        setHabitSections((prev) => {
          if (generation !== habitLoadGenerationRef.current) return prev;
          return sections;
        });
        setExpandedHabitSections((prev) => {
          if (generation !== habitLoadGenerationRef.current) return prev;
          return mergeExpandedHabitSections(prev, sections);
        });
        return true;
      } catch (err) {
        if (isAbortError(err)) throw err;
        if (generation !== habitLoadGenerationRef.current) return false;
        console.warn('加载习惯失败', err);
        setHabitSections([]);
        setHabitLookupById(new Map());
        return false;
      }
    },
    [dayBoundary, logicalTodayYmd],
  );

  const refreshHabitSectionsFromLocalCheckIns = React.useCallback(async () => {
    const generation = habitLoadGenerationRef.current;
    try {
      const [recordFlags, todayCounts, checkInPage] = await Promise.all([
        getHabitDayRecordFlagsForYmd(logicalTodayYmd),
        getTodayHabitCountsMap(logicalTodayYmd),
        loadHabitCheckInPageData(),
      ]);
      if (generation !== habitLoadGenerationRef.current) return;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setHabitSections((prev) => {
        if (generation !== habitLoadGenerationRef.current) return prev;
        return overlayHabitSectionsWithLocalCheckIns(prev, {
          logicalTodayYmd,
          recordFlags,
          todayCounts,
          checkInsMaps: checkInPage.checkInsMaps,
        });
      });
    } catch (err) {
      if (__DEV__) console.warn('[habits] 本地打卡态刷新失败', err);
    }
  }, [logicalTodayYmd]);

  const loadProjectTasks = React.useCallback(
    async (
      rows: ProjectRow[],
      opts?: { forceRefresh?: boolean; generation?: number; preloadedTasks?: TaskRow[] },
    ): Promise<Record<string, TaskTreeNode[]>> => {
      const shouldApply = () =>
        opts?.generation == null || opts.generation === reloadGenerationRef.current;

      if (rows.length === 0) {
        if (shouldApply()) setProjectTaskTreeMap({});
        return {};
      }
      try {
        const map = await getProjectTaskTreeMap(
          rows.map((p) => p.id),
          {
            ...(opts?.forceRefresh ? { forceRefresh: true } : {}),
            ...(opts?.preloadedTasks ? { preloadedTasks: opts.preloadedTasks } : {}),
          },
        );
        if (shouldApply()) {
          setProjectTaskTreeMap(map);
        } else {
          setProjectTaskTreeMap((prev) => {
            const prevCount = Object.values(prev).reduce((n, nodes) => n + nodes.length, 0);
            const nextCount = Object.values(map).reduce((n, nodes) => n + nodes.length, 0);
            return prevCount === 0 && nextCount > 0 ? map : prev;
          });
        }
        return map;
      } catch (err) {
        console.warn('加载项目任务失败', err);
        throw err;
      }
    },
    [],
  );

  const reloadProjectTasksFromLocal = React.useCallback(async () => {
    const cachedTasks = await getTasks({ forceLocal: true });
    await loadProjectTasks(projectsRef.current, { preloadedTasks: cachedTasks });
  }, [loadProjectTasks]);

  const scheduleHeatmapReload = React.useCallback(() => {
    if (heatmapReloadTimerRef.current) clearTimeout(heatmapReloadTimerRef.current);
    heatmapReloadTimerRef.current = setTimeout(() => {
      heatmapReloadTimerRef.current = null;
      setCompletionHeatmapReloadToken((n) => n + 1);
    }, HEATMAP_RELOAD_DEBOUNCE_MS);
  }, []);

  const cancelScheduledHabitsReload = React.useCallback(() => {
    if (habitsReloadTimerRef.current) {
      clearTimeout(habitsReloadTimerRef.current);
      habitsReloadTimerRef.current = null;
    }
  }, []);

  const scheduleHabitsReload = React.useCallback(() => {
    cancelScheduledHabitsReload();
    habitsReloadTimerRef.current = setTimeout(() => {
      habitsReloadTimerRef.current = null;
      void loadHabits();
    }, HABITS_RELOAD_DEBOUNCE_MS);
  }, [cancelScheduledHabitsReload, loadHabits]);

  const runSilentPostMutationSync = React.useCallback(
    async (pending: TasksPostMutationSyncPending) => {
      const silentTaskOpts = { forceLocal: true as const, silent: true as const };
      if (pending.projects) {
        const rows = await loadProjects();
        if (pending.projectTasks) {
          await loadProjectTasks(rows, { preloadedTasks: await getTasks({ forceLocal: true }) });
        }
      } else if (pending.projectTasks) {
        await reloadProjectTasksFromLocal();
      }
      if (pending.tasks) {
        await loadTasks(silentTaskOpts);
        // 日程 subjects 会合并 matrixWeekTasks；他端放弃/会话态写进 SQLite 后必须重读，
        // 否则仍显示旧 extra_data（loadTasks 只更新 standaloneTodos）。
        try {
          const projectsForMatrix = projectsRef.current;
          const matrix = await fetchMatrixWeekTasks({
            boundary: dayBoundary,
            projectIds: resolveMatrixProjectIds(projectsForMatrix),
            projects: projectsForMatrix,
            forceLocal: true,
            serverFallback: true,
          });
          setMatrixWeekTasks(matrix.tasks);
        } catch (err) {
          console.warn('[tasks] silent matrixWeek 刷新失败', err);
        }
      }
      if (pending.frogs) {
        notifyFrogScheduleChanged();
      }
    },
    [dayBoundary, loadProjectTasks, loadProjects, loadTasks, reloadProjectTasksFromLocal],
  );

  const schedulePostMutationSync = React.useCallback(
    (opts: { frogs?: boolean; tasks?: boolean; projectTasks?: boolean; projects?: boolean }) => {
      const pending = pendingPostMutationSyncRef.current;
      pending.frogs = pending.frogs || Boolean(opts.frogs);
      pending.tasks = pending.tasks || Boolean(opts.tasks);
      pending.projectTasks = pending.projectTasks || Boolean(opts.projectTasks);
      pending.projects = pending.projects || Boolean(opts.projects);
      if (postMutationSyncTimerRef.current) clearTimeout(postMutationSyncTimerRef.current);
      postMutationSyncTimerRef.current = setTimeout(() => {
        postMutationSyncTimerRef.current = null;
        const snapshot = { ...pendingPostMutationSyncRef.current };
        pendingPostMutationSyncRef.current = { ...EMPTY_POST_MUTATION_SYNC_PENDING };
        void runSilentPostMutationSync(snapshot);
      }, POST_MUTATION_SYNC_DELAY_MS);
    },
    [runSilentPostMutationSync],
  );

  const loadProjectsListFromApi = React.useCallback(
    async (
      tab: string,
      opts?: {
        forceRefresh?: boolean;
        generation?: number;
        replaceMap?: boolean;
        hideCompletedProjectTasks?: boolean;
      },
    ): Promise<Record<string, TaskTreeNode[]>> => {
      const shouldApply = () =>
        opts?.generation == null || opts.generation === reloadGenerationRef.current;

      try {
        const result = await fetchProjectsListForTab(tab, {
          hideCompletedProjectTasks: opts?.hideCompletedProjectTasks ?? hideCompletedProjectTasks,
          forceRefresh: opts?.forceRefresh,
          serverFallback: true,
        });
        if (shouldApply()) {
          if (opts?.replaceMap) {
            const prevProjects = projectsRef.current;
            const nextProjects = reconcileProjectRowsForTab(prevProjects, result.projects, tab);
            setProjects(nextProjects);
            void refreshProjectHabitProgress(nextProjects);
            setProjectTaskTreeMap((treePrev) =>
              reconcileProjectTaskTreeMapsForTab(
                treePrev,
                result.projectTaskTreeMap,
                prevProjects,
                tab,
                nextProjects,
              ),
            );
          } else {
            setProjects((prev) => {
              const merged = mergeProjectRowsById(prev, result.projects);
              void refreshProjectHabitProgress(merged);
              return merged;
            });
            setProjectTaskTreeMap((prev) =>
              mergeProjectTaskTreeMaps(prev, result.projectTaskTreeMap),
            );
          }
        }
        return result.projectTaskTreeMap;
      } catch (err) {
        console.warn('加载项目列表 API 失败，回退本地组树', err);
        return loadProjectTasks(filterProjectsForTab(projectsRef.current, tab), {
          generation: opts?.generation,
        });
      }
    },
    [hideCompletedProjectTasks, loadProjectTasks, refreshProjectHabitProgress],
  );
  loadProjectsListFromApiRef.current = loadProjectsListFromApi;

  React.useEffect(() => {
    if (!projectTabApiReadyRef.current) return;
    if (skipProjectsListEffectOnceRef.current) {
      skipProjectsListEffectOnceRef.current = false;
      return;
    }
    void loadProjectsListFromApi(projectTab, { replaceMap: true });
  }, [projectTab, loadProjectsListFromApi]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const { expanded, hideCompleted, mainListView: storedMain } = await loadTasksListPrefsBundle();
      if (cancelled) return;
      if (expanded) setExpandedProjectIds(expanded);
      if (hideCompleted != null) setHideCompletedProjectTasks(hideCompleted);
      if (storedMain != null) setMainListView(storedMain);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (Platform.OS === 'web') return;
    void syncScheduleSlotReminderNotifications();
    void syncTaskDeadlineReminderNotifications();
    void syncProjectProgressReminderNotifications();
  }, [standaloneTodos, matrixWeekTasks]);

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      reloadAbortRef.current?.abort();
      const ac = new AbortController();
      reloadAbortRef.current = ac;
      const signal = ac.signal;

      const generation = ++reloadGenerationRef.current;
      const isStale = () => generation !== reloadGenerationRef.current || signal.aborted;
      const forceFullRefresh = consumeForceFullApiRefreshAfterLocalClear();
      const localTaskOpts = { forceLocal: true as const };
      const projectTaskOpts = (extra?: { forceRefresh?: boolean; preloadedTasks?: TaskRow[] }) => ({
        ...extra,
        generation,
      });
      const forceNet = forceRefresh || forceFullRefresh || undefined;
      const moduleLoading = isTasksModuleLoadingEnabled();

      const logicalToday = logicalTodayYmd;
      const {
        expanded: storedExpanded,
        hideCompleted: storedHideCompleted,
        mainListView: storedMainListView,
      } = await loadTasksListPrefsBundle();
      if (isStale()) return;

      const effectiveHideCompleted = storedHideCompleted ?? hideCompletedProjectTasks;

      let pageData: Awaited<ReturnType<typeof fetchTasksPageData>>;
      let projectsListResult: Awaited<ReturnType<typeof fetchProjectsListForTab>> | null = null;

      if (moduleLoading) {
        setTasksLoadState((prev) =>
          markModuleLoading(prev, ['core', 'projects', 'matrix', 'habits', 'heatmap', 'points']),
        );

        try {
          const local = await fetchTasksPageData({ boundary: dayBoundary, forceLocal: true });
          if (isStale()) return;
          setProjects(local.projects);
          setProjectCategories(local.projectCategories);
          setStandaloneTodos(local.standaloneTodos);
          setMatrixWeekTasks(local.matrixWeekTasks);
          const hasLocal =
            local.projects.length > 0 ||
            local.standaloneTodos.length > 0 ||
            local.matrixWeekTasks.length > 0;
          if (hasLocal) {
            setHasLocalTasksSnapshot(true);
            setInitialTasksLoadPending(false);
            markTabHomeUiLoadEnd(TASKS_PAGE_API_KEY);
          }
        } catch (e) {
          if (!isAbortError(e)) console.warn('[tasks] 本地快照 paint 失败', e);
        }

        // Phase 1：去掉页内 gate(3)；并发只走全局 api-request-queue（含 priority）
        let coreData: Awaited<ReturnType<typeof fetchTasksPageCoreData>> | null = null;
        let projectsList: Awaited<ReturnType<typeof fetchProjectsListForTab>> | null = null;

        const bootstrapBundle = await (async () => {
          try {
            return await fetchTasksBootstrapV2Bundle({
              projectTab,
              boundary: dayBoundary,
              hideCompletedProjectTasks: effectiveHideCompleted,
              forceRefresh: forceNet,
              serverFallback: true,
              signal,
            });
          } catch (e) {
            if (!isAbortError(e)) console.warn('[tasks] bootstrap-v2 失败', e);
            return null;
          }
        })();

        if (bootstrapBundle) {
          coreData = bootstrapBundle.core;
          projectsList = bootstrapBundle.projectsList;
        } else {
          const [core, projectsListRes] = await Promise.all([
            (async () => {
              try {
                return await fetchTasksPageCoreData({
                  boundary: dayBoundary,
                  serverFallback: true,
                  forceRefresh: forceNet,
                  signal,
                });
              } catch (e) {
                if (!isAbortError(e)) console.warn('[tasks] core 加载失败', e);
                return null;
              }
            })(),
            (async () => {
              try {
                return await fetchProjectsListForTab(projectTab, {
                  hideCompletedProjectTasks: effectiveHideCompleted,
                  forceRefresh: forceNet,
                  serverFallback: true,
                  skipTasksTableSync: true,
                  signal,
                });
              } catch (err) {
                if (!isAbortError(err)) console.warn('加载项目列表 API 失败，回退本地组树', err);
                return null;
              }
            })(),
          ]);
          coreData = core;
          projectsList = projectsListRes;
        }
        if (isStale()) return;

        setTasksLoadState((prev) =>
          markModuleResult(
            markModuleResult(prev, 'core', coreData != null),
            'projects',
            projectsList != null,
          ),
        );
        projectsListResult = projectsList;

        if (coreData) {
          pageData = {
            logicalToday: coreData.logicalToday,
            weekStart: coreData.weekStart,
            weekEnd: coreData.weekEnd,
            standaloneTodos: coreData.standaloneTodos,
            matrixWeekTasks: [],
            standaloneServerFiltered: coreData.standaloneServerFiltered,
            matrixServerFiltered: false,
            filtersVersion: coreData.filtersVersion,
            projects: coreData.projects,
            projectCategories: coreData.projectCategories,
            taskCategories: coreData.taskCategories,
          };
          setHasLocalTasksSnapshot(true);
          setInitialTasksLoadPending(false);
          markTabHomeUiLoadEnd(TASKS_PAGE_API_KEY);
        } else {
          pageData = await fetchTasksPageData({ boundary: dayBoundary, forceLocal: true });
          if (isStale()) return;
        }

        void syncTasksTableFromApi({ forceRefresh: forceNet, signal }).catch((e) => {
          if (!isAbortError(e)) console.warn('[tasks] 后台 tasks sync 失败', e);
        });

        const earlyProjects = projectsListResult
          ? reconcileProjectRowsForTab(pageData.projects, projectsListResult.projects, projectTab)
          : pageData.projects;

        // P3：habits / points 不阻塞 reload 完成态（priority=low 已在 endpoint 侧）
        void loadHabits({ signal })
          .then((ok) => {
            if (!isStale()) setTasksLoadState((p) => markModuleResult(p, 'habits', ok !== false));
          })
          .catch((err) => {
            if (isAbortError(err) || isStale()) return;
            console.warn('加载习惯失败', err);
            setTasksLoadState((p) => markModuleResult(p, 'habits', false));
          });

        void getPointsBalance({ serverFallback: true })
          .then((balance) => {
            if (isStale()) return;
            setPointsBalance(balance);
            setTasksLoadState((p) => markModuleResult(p, 'points', true));
          })
          .catch((err) => {
            if (isAbortError(err) || isStale()) return;
            if (__DEV__) console.warn('加载积分余额失败', err);
            setTasksLoadState((p) => markModuleResult(p, 'points', false));
          });

        // P2：matrix 后台填充，不阻塞主列表可交互
        void fetchMatrixWeekTasks({
          boundary: dayBoundary,
          projectIds: resolveMatrixProjectIds(earlyProjects),
          projects: earlyProjects,
          serverFallback: true,
          forceRefresh: forceNet,
          signal,
        })
          .then((matrix) => {
            if (isStale()) return;
            setMatrixWeekTasks(matrix.tasks);
            setTasksLoadState((p) => markModuleResult(p, 'matrix', true));
          })
          .catch((e) => {
            if (isAbortError(e) || isStale()) return;
            console.warn('[tasks] matrixWeek 加载失败', e);
            setTasksLoadState((p) => markModuleResult(p, 'matrix', false));
          });
      } else {
        // 旧路径：仍不阻塞首屏完成态，habits/points 后台填充
        void loadHabits()
          .then(() => undefined)
          .catch((err) => {
            if (__DEV__) console.warn('加载习惯失败', err);
          });
        void getPointsBalance({ serverFallback: true })
          .then((balance) => {
            if (!isStale()) setPointsBalance(balance);
          })
          .catch((err) => {
            if (__DEV__) console.warn('加载积分余额失败', err);
          });

        const [legacyPage, legacyProjects] = await Promise.all([
          fetchTasksPageData({
            boundary: dayBoundary,
            serverFallback: true,
            forceRefresh: forceNet,
            signal,
          }),
          fetchProjectsListForTab(projectTab, {
            hideCompletedProjectTasks: effectiveHideCompleted,
            forceRefresh: forceNet,
            serverFallback: true,
            signal,
          }).catch((err) => {
            console.warn('加载项目列表 API 失败，回退本地组树', err);
            return null;
          }),
        ]);
        if (isStale()) return;
        pageData = legacyPage;
        projectsListResult = legacyProjects;
      }

      if (isStale()) return;

      const catalogProjects = pageData.projects;
      const mergedProjects = projectsListResult
        ? reconcileProjectRowsForTab(catalogProjects, projectsListResult.projects, projectTab)
        : catalogProjects;
      setProjects(mergedProjects);
      setProjectCategories(pageData.projectCategories);
      if (isStale()) return;
      setStandaloneTodos(pageData.standaloneTodos);
      setMatrixWeekTasks(pageData.matrixWeekTasks);

      const mergedExpanded = mergeExpandedProjectIdsWithDefaults(
        storedExpanded,
        mergedProjects.map((p) => p.id),
      );
      setExpandedProjectIds(mergedExpanded);
      await saveExpandedProjectState(mergedExpanded);
      if (storedHideCompleted != null) {
        setHideCompletedProjectTasks(storedHideCompleted);
      }
      if (storedMainListView != null) {
        setMainListView(storedMainListView);
      }

      let treeMap: Record<string, TaskTreeNode[]>;
      if (projectsListResult) {
        treeMap = projectsListResult.projectTaskTreeMap;
        setProjectTaskTreeMap((prev) =>
          reconcileProjectTaskTreeMapsForTab(
            prev,
            treeMap,
            catalogProjects,
            projectTab,
            mergedProjects,
          ),
        );
      } else {
        treeMap = await loadProjectTasks(filterProjectsForTab(mergedProjects, projectTab), {
          generation,
        });
      }
      skipProjectsListEffectOnceRef.current = true;
      projectTabApiReadyRef.current = true;
      if (isStale()) return;

      let workingRows = mergedProjects;
      let cachedTasks = await getTasks(localTaskOpts);
      const catRows = pageData.projectCategories;
      if (isStale()) return;

      const reactivated = await reactivateInboxCompletedProjectsWithOpenTasks(
        workingRows,
        treeMap,
        catRows,
      );
      if (reactivated > 0) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const refreshed = await loadProjects();
        if (isStale()) return;
        cachedTasks = await getTasks(localTaskOpts);
        await loadProjectTasks(refreshed, projectTaskOpts({ preloadedTasks: cachedTasks }));
        if (isStale()) return;
      }
      const purgedInbox = await compressInboxProjectsPastRetentionDays(
        INBOX_PROJECT_FULL_RETENTION_DAYS,
      );
      if (purgedInbox > 0) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        const afterPurge = await loadProjects();
        if (isStale()) return;
        cachedTasks = await getTasks(localTaskOpts);
        await loadProjectTasks(afterPurge, projectTaskOpts({ preloadedTasks: cachedTasks }));
        if (isStale()) return;
      }

      try {
        const archivedCancelled = await archiveCancelledEntitiesDueForInbox(logicalToday);
        if (archivedCancelled.projects > 0 || archivedCancelled.tasks > 0) {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          workingRows = await loadProjects();
          if (isStale()) return;
          cachedTasks = await getTasks(localTaskOpts);
          treeMap = await loadProjectTasks(
            workingRows,
            projectTaskOpts({ preloadedTasks: cachedTasks }),
          );
          if (isStale()) return;
        }
      } catch (e) {
        console.warn('归档已取消项失败', e);
      }

      try {
        const derived = await syncDerivedWorkflowStatuses({
          projects: workingRows,
          treeMap,
          standaloneTasks: cachedTasks.filter((t) => !t.project_id),
          todayYmd: logicalToday,
        });
        if (derived.projectsChanged > 0 || derived.tasksChanged > 0) {
          workingRows = await loadProjects();
          if (isStale()) return;
          cachedTasks = await getTasks(localTaskOpts);
          treeMap = await loadProjectTasks(
            workingRows,
            projectTaskOpts({ preloadedTasks: cachedTasks }),
          );
          if (isStale()) return;
        }
      } catch (e) {
        console.warn('同步工作流状态失败', e);
      }

      const rolled = await applyRepeatingTaskRollovers(cachedTasks, logicalToday, dayBoundary);
      const priorityBumped = await applyDeadlineTaskPriorityBumps(cachedTasks, logicalToday);
      const projectPriorityBumped = await applyDueSoonProjectPriorityBump(
        workingRows,
        logicalToday,
      );
      const taskRolled = rolled + priorityBumped;
      if (taskRolled > 0 || projectPriorityBumped > 0) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        if (projectPriorityBumped > 0) {
          workingRows = await getProjects();
          setProjects(workingRows);
        }
        if (taskRolled > 0) {
          cachedTasks = await getTasks(localTaskOpts);
          await loadTasks({ forceLocal: true });
          if (isStale()) return;
        }
      }

      if (taskRolled > 0) {
        await loadProjectTasks(workingRows, projectTaskOpts({ preloadedTasks: cachedTasks }));
        if (isStale()) return;
      }

      // Phase 1：习惯绑定衍生同步挪到 coreReady 后的空闲任务，失败只 warn，不拖首屏
      const idleTasksSnapshot = cachedTasks;
      const idleWorkingRows = workingRows;
      const runHabitBoundIdle = () => {
        void syncAllHabitBoundTaskCompletions({ allTasks: idleTasksSnapshot })
          .then(async (habitSync) => {
            if (isStale()) return;
            if (habitSync.completedTasks.length === 0) return;
            const refreshed = await getTasks(localTaskOpts);
            await loadTasks({ forceLocal: true });
            if (isStale()) return;
            await loadProjectTasks(idleWorkingRows, projectTaskOpts({ preloadedTasks: refreshed }));
          })
          .catch((err) => {
            console.warn('批量同步习惯绑定任务失败', err);
          });
      };
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(() => {
          if (!isStale()) runHabitBoundIdle();
        });
      } else {
        setTimeout(() => {
          if (!isStale()) runHabitBoundIdle();
        }, 0);
      }
      // P3（habits/points/matrix）已在上方 fire-and-forget，此处不再 await
    },
    [
      hideCompletedProjectTasks,
      loadProjects,
      loadProjectTasks,
      loadTasks,
      loadHabits,
      dayBoundary,
      logicalTodayYmd,
      projectTab,
    ],
  );

  const reloadPage = React.useCallback(
    async (forceRefresh = false) => {
      markTabHomeUiLoadStart(TASKS_PAGE_API_KEY, { forceRefresh });
      try {
        await wrapLoad(async () => {
          await reload(forceRefresh);
        }, forceRefresh);
        setInitialTasksLoadPending(false);
        markTabHomeUiLoadEnd(TASKS_PAGE_API_KEY);
        setHasLocalTasksSnapshot(true);
        setCompletionHeatmapReloadToken((n) => n + 1);
      } catch (e) {
        if (!isAbortError(e)) {
          setInitialTasksLoadPending(false);
          markTabHomeUiLoadEnd(TASKS_PAGE_API_KEY);
        }
      }
    },
    [reload, wrapLoad],
  );

  React.useEffect(() => {
    return () => {
      reloadAbortRef.current?.abort();
    };
  }, []);

  const { refreshControl } = usePagePullRefresh(TASKS_PAGE_API_KEY, reloadPage);

  usePageFocusReload(TASKS_PAGE_API_KEY, reloadPage, { observeLocal: false });
  useLocalQuery(LOCAL_TABLES, () => {
    void runSilentPostMutationSync({
      frogs: true,
      tasks: true,
      projectTasks: true,
      projects: true,
    });
    scheduleHabitsReload();
  });

  const reloadPageRef = React.useRef(reloadPage);
  reloadPageRef.current = reloadPage;

  const prevLogicalTodayYmdRef = React.useRef(logicalTodayYmd);
  React.useEffect(() => {
    if (prevLogicalTodayYmdRef.current === logicalTodayYmd) return;
    prevLogicalTodayYmdRef.current = logicalTodayYmd;
    void reloadPageRef.current?.().catch((e) => console.warn('逻辑日切换后刷新任务页失败', e));
  }, [logicalTodayYmd]);

  return {
    markPageDirty,
    initialTasksLoadPending,
    setInitialTasksLoadPending,
    tasksLoadState,
    setTasksLoadState,
    hasLocalTasksSnapshot,
    tasksFullPageSkeletonPending,
    pointsBalance,
    setPointsBalance,
    mainListView,
    setMainListView,
    onMainListViewChange,
    projects,
    setProjects,
    projectsRef,
    projectHabitProgressById,
    setProjectHabitProgressById,
    projectCategories,
    setProjectCategories,
    lifeRoadTitleById,
    standaloneTodos,
    setStandaloneTodos,
    matrixWeekTasks,
    setMatrixWeekTasks,
    completionHeatmapReloadToken,
    setCompletionHeatmapReloadToken,
    projectTaskTreeMap,
    setProjectTaskTreeMap,
    expandedProjectIds,
    setExpandedProjectIds,
    hideCompletedProjectTasks,
    setHideCompletedProjectTasks,
    onHideCompletedProjectTasksChange,
    habitSections,
    setHabitSections,
    habitLoadGenerationRef,
    habitLookupById,
    setHabitLookupById,
    expandedHabitSections,
    setExpandedHabitSections,
    refreshProjectHabitProgress,
    refreshLifeRoadTitles,
    loadProjects,
    loadProjectCategories,
    loadTasks,
    loadHabits,
    refreshHabitSectionsFromLocalCheckIns,
    loadProjectTasks,
    reloadProjectTasksFromLocal,
    scheduleHeatmapReload,
    cancelScheduledHabitsReload,
    scheduleHabitsReload,
    runSilentPostMutationSync,
    schedulePostMutationSync,
    loadProjectsListFromApi,
    reload,
    reloadPage,
    reloadPageRef,
    refreshControl,
    saveExpandedProjectState,
    TASKS_PAGE_API_KEY,
  };
}

export type TasksScreenLoadModel = ReturnType<typeof useTasksScreenLoad>;
