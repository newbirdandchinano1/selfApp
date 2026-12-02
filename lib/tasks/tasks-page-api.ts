/**
 * 任务页编排（3.B.1）：endpoint + 落库 + 页 DTO。
 * 类型/常量：`tasks-page-api-types.ts`；筛选排序：`lib/services/standalone-todo-list`。
 */
import {
  apiGetTasksBootstrap,
  type TasksPageFilteredMeta,
} from '@/lib/api-client';
import { withApiTableSyncLock } from '@/lib/api-read';
import { syncApiReadResultToLocal } from '@/lib/api-read-local-sync';
import { isAbortError, throwIfAborted } from '@/lib/cloud-fetch-retry';
import { shouldSkipPageNetwork } from '@/lib/page-api-fetch';
import { getProjectCategories, getProjects } from '@/lib/repositories/projects/project';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import { getTaskCategories, getTasks } from '@/lib/repositories/tasks/task';
import type { TaskCategoryRow, TaskRow } from '@/lib/repositories/tasks/task.types';
import { normalizeTaskPriority } from '@/lib/repositories/tasks/task.types';
import { getCurrentWeekRange } from '@/lib/repositories/insights/weekly-review';
import { isApiUpdatedAtNewer, overlayServerRowsPassthrough } from '@/lib/api-read-local-sync';
import {
  filterMatrixWeekOffline,
  filterStandaloneTodosOffline,
  sortStandaloneTodosLocally,
} from '@/lib/services/standalone-todo-list';
import { fetchTasksCatalog } from '@/lib/tasks/tasks-catalog-api';
import { syncTasksTableFromApi } from '@/lib/tasks/tasks-table-sync';
import { isStandaloneTodoTask } from '@/lib/tasks/standalone-todo-task';
import {
  getLogicalLocalYmd,
  loadTasksDayBoundary,
  logicalYmdToLocalDate,
  type TasksDayBoundary,
} from '@/lib/tasks/tasks-logical-day';
import {
  standaloneTodoPassesDayBoundaryFilter,
  standaloneTodoPassesStandaloneListFilter,
} from '@/lib/tasks/standalone-todo-visibility';
import {
  STANDALONE_TODOS_API_PAGE_LIMIT,
  TASKS_PAGE_FILTERS_VERSION,
  type FetchTasksPageOpts,
  type FetchTasksViewOpts,
  type TasksPageCoreData,
  type TasksPageData,
  type TasksPageTaskView,
  type TasksViewData,
} from '@/lib/tasks-page-api-types';

export {
  STANDALONE_TODOS_API_PAGE_LIMIT,
  TASKS_PAGE_FILTERS_VERSION,
  type FetchTasksPageOpts,
  type FetchTasksViewOpts,
  type TasksPageCoreData,
  type TasksPageData,
  type TasksPageTaskView,
  type TasksViewData,
} from '@/lib/tasks-page-api-types';

/** 兼容旧 `from '@/lib/tasks-page-api'` */
export { sortStandaloneTodosLocally } from '@/lib/services/standalone-todo-list';

const TASKS_PAGE_INCLUDE = 'tasks';

function normalizeTaskRowFromApi(row: Record<string, unknown>): TaskRow {
  return {
    ...(row as TaskRow),
    priority: normalizeTaskPriority(row.priority),
  };
}

function readTasksPageFilteredMeta(
  meta: Record<string, unknown> | undefined,
): TasksPageFilteredMeta | undefined {
  if (!meta || typeof meta !== 'object') return undefined;
  return meta as TasksPageFilteredMeta;
}

function isServerFilteredTasksPage(meta: TasksPageFilteredMeta | undefined): boolean {
  return meta?.serverFiltered === true && meta?.filtersVersion === TASKS_PAGE_FILTERS_VERSION;
}

/** 待办栏单视图 meta 校验（须 taskView=standaloneTodos 且 tasksScope 一致） */

export function isServerFilteredStandaloneTodos(meta: TasksPageFilteredMeta | undefined): boolean {
  return (
    meta?.serverFiltered === true &&
    meta?.filtersVersion === TASKS_PAGE_FILTERS_VERSION &&
    meta?.tasksScope === 'standaloneTodos'
  );
}

function isServerFilteredMatrixWeek(meta: TasksPageFilteredMeta | undefined): boolean {
  return (
    meta?.serverFiltered === true &&
    meta?.filtersVersion === TASKS_PAGE_FILTERS_VERSION &&
    meta?.tasksScope === 'matrixWeek'
  );
}

function isServerFilteredTaskView(
  taskView: TasksPageTaskView,
  meta: TasksPageFilteredMeta | undefined,
): boolean {
  if (taskView === 'standaloneTodos') return isServerFilteredStandaloneTodos(meta);
  if (taskView === 'matrixWeek') return isServerFilteredMatrixWeek(meta);
  return isServerFilteredTasksPage(meta);
}

async function syncTasksPageTableRows(
  tableName: string,
  rows: Record<string, unknown>[],
): Promise<void> {
  if (rows.length === 0) return;
  await withApiTableSyncLock(tableName, async () => {
    await syncApiReadResultToLocal(tableName, rows);
  });
}

async function resolveTasksPageDateContext(boundary?: TasksDayBoundary): Promise<{
  boundary: TasksDayBoundary;
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
}> {
  const resolved = boundary ?? (await loadTasksDayBoundary());
  const logicalToday = getLogicalLocalYmd(new Date(), resolved);
  const weekRange = getCurrentWeekRange(logicalYmdToLocalDate(logicalToday));
  return {
    boundary: resolved,
    logicalToday,
    weekStart: weekRange.startYmd,
    weekEnd: weekRange.endYmd,
  };
}

/** 本周列表：传全部项目 id（不再按分类 Tab 切分）；缺省时后端会空结果 */
export function resolveMatrixProjectIds(projects: ProjectRow[]): string | undefined {
  const trimmed = projects.map((p) => p.id.trim()).filter(Boolean);
  return trimmed.length > 0 ? trimmed.join(',') : undefined;
}

/** Phase 4：任务视图翻页受控并发（走全局队列；page=1 先拉拿 totalPages） */
const TASKS_VIEW_PAGE_CONCURRENCY = 3;

function mapTasksBootstrapRows(raw: unknown[]): Record<string, unknown>[] {
  return raw.map((row) =>
    normalizeTaskRowFromApi(typeof row === 'object' && row != null ? (row as Record<string, unknown>) : {}),
  );
}

async function pullTasksViewFromApi(opts: {
  taskView: TasksPageTaskView;
  boundary: TasksDayBoundary;
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
  projectIds?: string;
  signal?: AbortSignal;
}): Promise<{ tasks: TaskRow[]; meta: TasksPageFilteredMeta | undefined }> {
  const { taskView, boundary, logicalToday, weekStart, weekEnd, projectIds, signal } = opts;

  const fetchPage = (page: number) =>
    apiGetTasksBootstrap({
      include: TASKS_PAGE_INCLUDE,
      taskView,
      logicalToday,
      weekStart,
      weekEnd,
      projectIds,
      dayBoundaryHour: boundary.hour,
      dayBoundaryMinute: boundary.minute,
      page,
      limit: STANDALONE_TODOS_API_PAGE_LIMIT,
      includeShelved: taskView === 'standaloneTodos' ? true : undefined,
      signal,
    });

  throwIfAborted(signal);
  const firstPayload = await fetchPage(1);
  const firstMeta = readTasksPageFilteredMeta(firstPayload.meta);
  const totalPages =
    typeof firstMeta?.totalPages === 'number' && firstMeta.totalPages > 0
      ? Math.floor(firstMeta.totalPages)
      : 1;

  const pageTasks: Record<string, unknown>[][] = new Array(Math.max(1, totalPages));
  pageTasks[0] = mapTasksBootstrapRows(Array.isArray(firstPayload.tasks) ? firstPayload.tasks : []);

  if (totalPages > 1) {
    let nextPage = 2;
    const workers = Array.from(
      { length: Math.min(TASKS_VIEW_PAGE_CONCURRENCY, totalPages - 1) },
      async () => {
        for (;;) {
          const page = nextPage;
          nextPage += 1;
          if (page > totalPages) return;
          throwIfAborted(signal);
          const payload = await fetchPage(page);
          pageTasks[page - 1] = mapTasksBootstrapRows(
            Array.isArray(payload.tasks) ? payload.tasks : [],
          );
        }
      },
    );
    await Promise.all(workers);
  }

  const allTasks: Record<string, unknown>[] = [];
  for (let i = 0; i < pageTasks.length; i++) {
    const chunk = pageTasks[i];
    if (chunk?.length) allTasks.push(...chunk);
  }

  if (allTasks.length > 0) {
    await syncTasksPageTableRows('tasks', allTasks);
  }
  return {
    tasks: allTasks as TaskRow[],
    meta: firstMeta,
  };
}

function buildTasksViewData(
  ctx: { logicalToday: string; weekStart: string; weekEnd: string },
  meta: TasksPageFilteredMeta | undefined,
  tasks: TaskRow[],
  taskView: TasksPageTaskView,
): TasksViewData {
  const serverFiltered = isServerFilteredTaskView(taskView, meta);
  if (!serverFiltered) {
    console.warn(
      `[tasks-page-api] ${taskView} 响应 meta 未通过校验（tasksScope=${meta?.tasksScope ?? 'unknown'}）`,
    );
  }
  const orderedTasks =
    taskView === 'standaloneTodos' ? sortStandaloneTodosLocally(tasks, ctx.logicalToday) : tasks;
  return {
    logicalToday: ctx.logicalToday,
    weekStart: ctx.weekStart,
    weekEnd: ctx.weekEnd,
    tasks: orderedTasks,
    serverFiltered,
    filtersVersion: typeof meta?.filtersVersion === 'string' ? meta.filtersVersion : null,
  };
}

type ReadTasksViewFromLocalOpts = {
  taskView: TasksPageTaskView;
  boundary: TasksDayBoundary;
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
  projects?: ProjectRow[];
};

/** 待办栏列表：信任 API 的他端完成口径，再按本地日程窗过滤（含过期未完成滞留） */

export async function resolveStandaloneTodosList(
  apiTasks: TaskRow[],
  serverFiltered: boolean,
  localReadOpts: ReadTasksViewFromLocalOpts,
): Promise<TaskRow[]> {
  const { boundary, logicalToday } = localReadOpts;
  if (serverFiltered) {
    const fromApi = apiTasks.filter((t) => isStandaloneTodoTask(t));
    const withPending = (await overlayServerRowsPassthrough(
      'tasks',
      fromApi as Record<string, unknown>[],
    )) as TaskRow[];
    // 本机刚勾选完成时：上传已把 sync_status 清成 synced，但筛选视图仍可能短暂返回旧 todo。
    // pending overlay 盖不住这种窗口；用 updated_at LWW 让本地新完成态盖过滞后 API 行。
    const localStandalone = (await getTasks()).filter((t) => isStandaloneTodoTask(t));
    const localById = new Map(localStandalone.map((t) => [String(t.id), t]));
    const withLocalLww = withPending.map((row) => {
      const local = localById.get(String(row.id));
      if (!local) return row;
      if (
        !isApiUpdatedAtNewer(
          String(row.updated_at ?? '').trim(),
          String(local.updated_at ?? '').trim(),
        )
      ) {
        return local;
      }
      return row;
    });
    const visibleFromApi = withLocalLww.filter((t) =>
      standaloneTodoPassesStandaloneListFilter(t, boundary, logicalToday),
    );
    const apiIds = new Set(withLocalLww.map((t) => String(t.id)));
    const extras: TaskRow[] = [];
    for (const t of localStandalone) {
      if (apiIds.has(String(t.id))) continue;
      const syncStatus = String(t.sync_status ?? 'synced');
      // 服务端筛选列表已权威：缺席的「已同步未完成」待办视为他端已完成/移出，禁止再拼回未完成。
      // 仅保留尚未上传的本地新建、以及本地已完成且仍落在今日日界内的行。
      // 过期/重复未完成不可凭本地旧库拼回，否则云端已完成后仍会残留在待办栏。
      if (t.status === 'done' || t.status === 'cancelled') {
        if (standaloneTodoPassesDayBoundaryFilter(t, boundary, logicalToday)) extras.push(t);
      } else if (syncStatus === 'pending_create') {
        if (standaloneTodoPassesStandaloneListFilter(t, boundary, logicalToday)) {
          extras.push(t);
        }
      }
    }
    return sortStandaloneTodosLocally([...visibleFromApi, ...extras], logicalToday);
  }
  return filterStandaloneTodosOffline(await getTasks(), boundary, logicalToday);
}

async function finalizeTasksViewFromApi(
  ctx: { logicalToday: string; weekStart: string; weekEnd: string },
  taskView: TasksPageTaskView,
  apiResult: { tasks: TaskRow[]; meta: TasksPageFilteredMeta | undefined },
  localReadOpts: ReadTasksViewFromLocalOpts,
  serverFallback?: boolean,
): Promise<TasksViewData> {
  const viewData = buildTasksViewData(ctx, apiResult.meta, apiResult.tasks, taskView);
  if (serverFallback !== false && taskView === 'standaloneTodos') {
    const tasks = await resolveStandaloneTodosList(
      apiResult.tasks,
      viewData.serverFiltered,
      localReadOpts,
    );
    return {
      ...ctx,
      tasks,
      serverFiltered: viewData.serverFiltered,
      filtersVersion: viewData.filtersVersion,
    };
  }
  if (taskView === 'matrixWeek') {
    // 接口成功返回后信任服务端筛选；本地只做「项目任务」形态校验，避免二次日程窗把结果滤空
    const tasks = viewData.tasks.filter((t) => !!t.project_id || !!t.parent_task_id);
    return {
      ...viewData,
      tasks,
    };
  }
  return viewData;
}

async function readTasksViewFromLocal(opts: {
  taskView: TasksPageTaskView;
  boundary: TasksDayBoundary;
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
  projects?: ProjectRow[];
}): Promise<TaskRow[]> {
  const rows = await getTasks();
  if (opts.taskView === 'standaloneTodos') {
    return filterStandaloneTodosOffline(rows, opts.boundary, opts.logicalToday);
  }
  return filterMatrixWeekOffline(
    rows,
    opts.weekStart,
    opts.weekEnd,
    opts.logicalToday,
    opts.projects,
  );
}

async function pullTasksView(opts: {
  taskView: TasksPageTaskView;
  boundary?: TasksDayBoundary;
  projectIds?: string;
  projects?: ProjectRow[];
  serverFallback?: boolean;
  forceLocal?: boolean;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<TasksViewData> {
  const { boundary, logicalToday, weekStart, weekEnd } = await resolveTasksPageDateContext(opts.boundary);
  const ctx = { logicalToday, weekStart, weekEnd };
  if (
	    !shouldSkipPageNetwork({
	      forceLocal: opts?.forceLocal,
	      forceRefresh: opts?.forceRefresh,
	    })
	  ) {
	    try {
	      const result = await pullTasksViewFromApi({
	        taskView: opts.taskView,
	        boundary,
	        logicalToday,
	        weekStart,
	        weekEnd,
	        projectIds: opts.projectIds,
	        signal: opts.signal,
	      });
      return finalizeTasksViewFromApi(
        ctx,
        opts.taskView,
        result,
        {
          taskView: opts.taskView,
          boundary,
          logicalToday,
          weekStart,
          weekEnd,
          projects: opts.projects,
        },
        opts.serverFallback,
      );
    } catch (e) {
      if (isAbortError(e) || !opts?.serverFallback) throw e;
      console.warn(`[tasks-page-api] ${opts.taskView} 接口失败，回退本地 SQLite`, e);
    }
  }
  const tasks = await readTasksViewFromLocal({
    taskView: opts.taskView,
    boundary,
    logicalToday,
    weekStart,
    weekEnd,
    projects: opts.projects,
  });
  return {
    ...ctx,
    tasks,
    serverFiltered: false,
    filtersVersion: null,
  };
}

/** 待办区：`GET /api/pages/tasks?taskView=standaloneTodos` */
export async function fetchStandaloneTodos(opts?: FetchTasksViewOpts): Promise<TasksViewData> {
  return pullTasksView({ ...opts, taskView: 'standaloneTodos' });
}

/** 本周四象限：`GET /api/pages/tasks?taskView=matrixWeek` */
export async function fetchMatrixWeekTasks(opts?: FetchTasksViewOpts): Promise<TasksViewData> {
  return pullTasksView({ ...opts, taskView: 'matrixWeek' });
}

async function pullTasksPageFromApi(opts: {
  boundary: TasksDayBoundary;
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
  matrixProjectIds?: string;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}): Promise<{
  catalog: {
    projects: ProjectRow[];
    projectCategories: ProjectCategoryRow[];
    taskCategories: TaskCategoryRow[];
  };
  standalone: TasksViewData;
  matrix: TasksViewData;
}> {
  const { boundary, logicalToday, weekStart, weekEnd, matrixProjectIds, forceRefresh, signal } =
    opts;
  // 全表 sync 不再阻塞首屏；仅下拉/强制刷新时先 sync，其余由页面后台调度
  if (forceRefresh) {
    try {
      await syncTasksTableFromApi({ forceRefresh: true, signal });
    } catch (e) {
      console.warn('[tasks-page-api] tasks 表强制同步失败，继续拉筛选视图', e);
    }
  }
  const catalogPromise = fetchTasksCatalog({ forceRefresh, signal, serverFallback: false });
  const standalonePromise = pullTasksViewFromApi({
    taskView: 'standaloneTodos',
    boundary,
    logicalToday,
    weekStart,
    weekEnd,
    signal,
  });
  const catalog = await catalogPromise;
  const resolvedMatrixProjectIds =
    matrixProjectIds ?? resolveMatrixProjectIds(catalog.projects);
  const [standaloneResult, matrixResult] = await Promise.all([
    standalonePromise,
    pullTasksViewFromApi({
      taskView: 'matrixWeek',
      boundary,
      logicalToday,
      weekStart,
      weekEnd,
      projectIds: resolvedMatrixProjectIds,
      signal,
    }),
  ]);
  const pageCtx = { logicalToday, weekStart, weekEnd };
  const [standalone, matrix] = await Promise.all([
    finalizeTasksViewFromApi(
      pageCtx,
      'standaloneTodos',
      standaloneResult,
      {
        taskView: 'standaloneTodos',
        boundary,
        logicalToday,
        weekStart,
        weekEnd,
      },
      true,
    ),
    finalizeTasksViewFromApi(
      pageCtx,
      'matrixWeek',
      matrixResult,
      {
        taskView: 'matrixWeek',
        boundary,
        logicalToday,
        weekStart,
        weekEnd,
        projects: catalog.projects,
      },
      true,
    ),
  ]);
  return {
    catalog,
    standalone,
    matrix,
  };
}

async function readTasksPageFromLocal(
  boundary: TasksDayBoundary,
): Promise<TasksPageData> {
  const { logicalToday, weekStart, weekEnd } = await resolveTasksPageDateContext(boundary);
  const [projects, projectCategories, taskCategories] = await Promise.all([
    getProjects(),
    getProjectCategories(),
    getTaskCategories(),
  ]);
  const standaloneTodos = await readTasksViewFromLocal({
    taskView: 'standaloneTodos',
    boundary,
    logicalToday,
    weekStart,
    weekEnd,
  });
  const matrixWeekTasks = await readTasksViewFromLocal({
    taskView: 'matrixWeek',
    boundary,
    logicalToday,
    weekStart,
    weekEnd,
    projects,
  });
  return {
    logicalToday,
    weekStart,
    weekEnd,
    standaloneTodos,
    matrixWeekTasks,
    standaloneServerFiltered: false,
    matrixServerFiltered: false,
    filtersVersion: null,
    projects,
    projectCategories,
    taskCategories,
  };
}

/**
 * 阶段 D2 第一批：sync + catalog + standaloneTodos。
 * matrixWeek 须在拿到项目 id 后由调用方第二批拉取。
 */

export async function fetchTasksPageCoreData(opts?: FetchTasksPageOpts): Promise<TasksPageCoreData> {
  const { boundary, logicalToday, weekStart, weekEnd } = await resolveTasksPageDateContext(
    opts?.boundary,
  );
  const pageCtx = { logicalToday, weekStart, weekEnd };
  if (
    !shouldSkipPageNetwork({
      forceLocal: opts?.forceLocal,
      forceRefresh: opts?.forceRefresh,
    })
  ) {
    try {
      throwIfAborted(opts?.signal);
      // 全表 sync 不阻塞 core；强制刷新时才前置 sync
      if (opts?.forceRefresh) {
        try {
          await syncTasksTableFromApi({
            forceRefresh: true,
            signal: opts?.signal,
          });
        } catch (e) {
          console.warn('[tasks-page-api] tasks 表强制同步失败，继续拉 core', e);
        }
      }
      const catalogPromise = fetchTasksCatalog({
        forceRefresh: opts?.forceRefresh,
        signal: opts?.signal,
        serverFallback: false,
      });
      const standalonePromise = pullTasksViewFromApi({
        taskView: 'standaloneTodos',
        boundary,
        logicalToday,
        weekStart,
        weekEnd,
        signal: opts?.signal,
      });
      const [catalog, standaloneResult] = await Promise.all([catalogPromise, standalonePromise]);
      const standalone = await finalizeTasksViewFromApi(
        pageCtx,
        'standaloneTodos',
        standaloneResult,
        {
          taskView: 'standaloneTodos',
          boundary,
          logicalToday,
          weekStart,
          weekEnd,
        },
        true,
      );
      return {
        ...pageCtx,
        standaloneTodos: standalone.tasks,
        standaloneServerFiltered: standalone.serverFiltered,
        filtersVersion: standalone.filtersVersion,
        projects: catalog.projects,
        projectCategories: catalog.projectCategories,
        taskCategories: catalog.taskCategories,
      };
    } catch (e) {
      if (isAbortError(e) || !opts?.serverFallback) throw e;
      console.warn('[tasks-page-api] core 接口失败，回退本地 SQLite', e);
    }
  }
  const local = await readTasksPageFromLocal(boundary);
  return {
    logicalToday: local.logicalToday,
    weekStart: local.weekStart,
    weekEnd: local.weekEnd,
    standaloneTodos: local.standaloneTodos,
    standaloneServerFiltered: local.standaloneServerFiltered,
    filtersVersion: local.filtersVersion,
    projects: local.projects,
    projectCategories: local.projectCategories,
    taskCategories: local.taskCategories,
  };
}

/**
 * 任务页读数：catalog + standaloneTodos + matrixWeek 并行拉取，失败且允许时回退 SQLite。
 */

export async function fetchTasksPageData(opts?: FetchTasksPageOpts): Promise<TasksPageData> {
  const { boundary, logicalToday, weekStart, weekEnd } = await resolveTasksPageDateContext(opts?.boundary);
  if (
    !shouldSkipPageNetwork({
      forceLocal: opts?.forceLocal,
      forceRefresh: opts?.forceRefresh,
    })
  ) {
    try {
      const pulled = await pullTasksPageFromApi({
        boundary,
        logicalToday,
        weekStart,
        weekEnd,
        matrixProjectIds: opts?.matrixProjectIds,
        forceRefresh: opts?.forceRefresh,
        signal: opts?.signal,
      });
      return {
        logicalToday,
        weekStart,
        weekEnd,
        standaloneTodos: pulled.standalone.tasks,
        matrixWeekTasks: pulled.matrix.tasks,
        standaloneServerFiltered: pulled.standalone.serverFiltered,
        matrixServerFiltered: pulled.matrix.serverFiltered,
        filtersVersion: pulled.standalone.filtersVersion ?? pulled.matrix.filtersVersion,
        projects: pulled.catalog.projects,
        projectCategories: pulled.catalog.projectCategories,
        taskCategories: pulled.catalog.taskCategories,
      };
    } catch (e) {
      if (isAbortError(e) || !opts?.serverFallback) throw e;
      console.warn('[tasks-page-api] 任务页接口失败，回退本地 SQLite', e);
    }
  }
  return readTasksPageFromLocal(boundary);
}
