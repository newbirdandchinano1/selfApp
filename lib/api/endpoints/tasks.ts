/**
 * 任务域专用 endpoints：青蛙 / catalog / calendar / bootstrap / habits / heatmap / overview / projects / edit。
 */
import { apiRequest } from '@/lib/api/http';
import { buildQuery, type ApiListPagination } from '@/lib/api/query';
import { PAGE_API_TIMEOUTS_MS } from '@/lib/page-api-timeouts';
import type {
  TasksCalendarDayResponse,
  TasksCalendarGridResponse,
  TasksCalendarResponse,
} from '@/lib/tasks/tasks-calendar-data';

/** 编辑任务页 PATCH：只传变更字段（与后端白名单对齐） */
export type EditTaskPatchBody = {
  title?: string;
  description?: string | null;
  note?: string | null;
  status?: string;
  priority?: number;
  due_date?: string | null;
  completed_at?: string | null;
  extra_data?: string | null;
  mutation_id?: string;
  expected_rev?: number;
  mutationId?: string;
  expectedRev?: number;
};

/** GET/PUT `/api/app/pages/tasks/day-boundary` 响应 */
export type DayBoundarySettingsPayload = {
  configured: { hour: number; minute: number };
  pages: Array<'health' | 'tasks' | 'finance' | 'review'>;
  tasksEffective: { hour: number; minute: number };
  keys: { boundary: string; pages: string };
};

export type DayBoundaryPutBody = {
  hour?: number;
  minute?: number;
  pages?: Array<'health' | 'tasks' | 'finance' | 'review'> | string[];
  /** 只改时刻，不碰 pages */
  boundaryOnly?: boolean;
  mutation_id?: string;
  mutationId?: string;
};

/** GET /api/app/pages/tasks/day-boundary */
export async function apiGetDayBoundarySettings(opts?: {
  signal?: AbortSignal;
}): Promise<DayBoundarySettingsPayload> {
  return apiRequest<DayBoundarySettingsPayload>('/api/app/pages/tasks/day-boundary', {
    method: 'GET',
    signal: opts?.signal,
  });
}

/**
 * PUT /api/app/pages/tasks/day-boundary — 专用日界写（写入 app_settings 并打 Change Log）。
 */
export async function apiPutDayBoundarySettings(
  body: DayBoundaryPutBody,
  opts?: { signal?: AbortSignal },
): Promise<DayBoundarySettingsPayload> {
  return apiRequest<DayBoundarySettingsPayload>('/api/app/pages/tasks/day-boundary', {
    method: 'PUT',
    body,
    signal: opts?.signal,
    maxAttempts: 2,
  });
}

/**
 * PATCH /api/app/pages/tasks/item/:id — 编辑页专用部分更新（非通用 CRUD）。
 * 单次超时 PAGE_API_TIMEOUTS_MS.editTaskSave；写超时不重试。
 */
export async function apiPatchEditTask(
  taskId: string,
  body: EditTaskPatchBody,
  opts?: { signal?: AbortSignal },
): Promise<Record<string, unknown>> {
  const id = encodeURIComponent(String(taskId ?? '').trim());
  return apiRequest<Record<string, unknown>>(`/api/app/pages/tasks/item/${id}`, {
    method: 'PATCH',
    body,
    signal: opts?.signal,
    perAttemptTimeoutMs: PAGE_API_TIMEOUTS_MS.editTaskSave,
    // 写：超时不重试；429/503 最多再试 1 次，避免一直转圈
    maxAttempts: 2,
  });
}

export type FrogCandidateApiItem = {
  kind: 'task' | 'project';
  id: string;
  title: string;
  priority: number;
  dueDate: string | null;
  acceptanceCriteria: string;
  rewardPoints: number;
  projectId: string | null;
  projectName: string | null;
  /** @deprecated 优先用 tags */
  tagNames: string[];
  tags?: { name: string; color: string }[];
  isOverdue?: boolean;
  alreadyAssigned: boolean;
  blockedReason: string | null;
};

export type FrogCandidatesPayload = {
  assignYmd: string;
  logicalToday: string;
  items: FrogCandidateApiItem[];
  meta?: { filtersVersion?: string; count?: number };
};

export async function apiGetFrogCandidates(params?: {
  assignYmd?: string;
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  signal?: AbortSignal;
}): Promise<FrogCandidatesPayload> {
  const qs = buildQuery({
    assignYmd: params?.assignYmd,
    dayBoundaryHour: params?.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params?.dayBoundaryMinute ?? 0,
  });
  return apiRequest<FrogCandidatesPayload>(`/api/app/pages/tasks/frog-candidates${qs}`, {
    method: 'GET',
    signal: params?.signal,
  });
}

export type FrogAssignPayload = {
  kind: 'task' | 'project';
  id: string;
  assignYmd: string;
  action: 'assign' | 'unassign';
  extra_data: string | null;
  assignedDates: string[];
  updated_at?: string;
  /** 后端 stamp 版本；与 persisted 一并确认落库 */
  server_rev?: number;
  persisted?: boolean;
};

export async function apiPostFrogAssign(body: {
  kind: 'task' | 'project';
  id: string;
  assignYmd: string;
  action?: 'assign' | 'unassign';
  signal?: AbortSignal;
}): Promise<FrogAssignPayload> {
  const data = await apiRequest<FrogAssignPayload>('/api/app/pages/tasks/frog-assign', {
    method: 'POST',
    body: {
      kind: body.kind,
      id: body.id,
      assignYmd: body.assignYmd,
      action: body.action ?? 'assign',
    },
    signal: body.signal,
  });
  // 后端权威：必须显式确认落库；旧后端无字段时仍要求有 updated_at / extra_data
  const rev = Number(data?.server_rev);
  const persistedOk =
    data?.persisted === true ||
    (Number.isFinite(rev) && rev > 0) ||
    (typeof data?.updated_at === 'string' && data.updated_at.trim().length > 0);
  if (!data || !persistedOk) {
    throw new Error('指派接口未确认落库（缺少 persisted/server_rev）');
  }
  return data;
}

/** 与 self_app_back/src/schemas/tasks-catalog.ts（S7）对齐；消费端仍容忍缺键 */
export type TasksCatalogTableVersion = {
  count?: number;
  version?: string | null;
  maxUpdatedAt?: string | null;
};

export type TasksCatalogMeta = {
  serverTime?: string;
  syncMode?: 'full' | 'delta';
  /** false 时 APP 应跳过 catalog 写入并降级逐表 List */
  catalogComplete?: boolean;
  tablesVersion?: Record<string, TasksCatalogTableVersion>;
};

export type TasksCatalogPayload = {
  projects?: Record<string, unknown>[];
  projectCategories?: Record<string, unknown>[];
  taskCategories?: Record<string, unknown>[];
  meta?: TasksCatalogMeta;
};

/** 项目与分类专用聚合接口（不含 tasks） */
export async function apiGetTasksCatalog(params?: {
  updatedSince?: string;
  signal?: AbortSignal;
}): Promise<TasksCatalogPayload> {
  const qs = buildQuery({
    updatedSince: params?.updatedSince,
  });
  return apiRequest<TasksCatalogPayload>(`/api/app/pages/tasks/catalog${qs}`, {
    method: 'GET',
    signal: params?.signal,
    perAttemptTimeoutMs: PAGE_API_TIMEOUTS_MS.core,
    priority: 'high',
  });
}

export async function apiGetTasksCalendar(
  params: {
    start: string;
    end: string;
    dayBoundaryHour?: number;
    dayBoundaryMinute?: number;
    signal?: AbortSignal;
  },
): Promise<TasksCalendarResponse> {
  const qs = buildQuery({
    start: params.start,
    end: params.end,
    dayBoundaryHour: params.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params.dayBoundaryMinute ?? 0,
  });
  return apiRequest(`/api/app/calendar/tasks${qs}`, {
    method: 'GET',
    signal: params.signal,
  });
}

/** 月格轻量接口 `GET /api/app/calendar/tasks/grid`（见 BACKEND_TASKS_CALENDAR_API.md） */
export async function apiGetTasksCalendarGrid(
  params: {
    start: string;
    end: string;
    dayBoundaryHour?: number;
    dayBoundaryMinute?: number;
    signal?: AbortSignal;
  },
): Promise<TasksCalendarGridResponse> {
  const qs = buildQuery({
    start: params.start,
    end: params.end,
    dayBoundaryHour: params.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params.dayBoundaryMinute ?? 0,
  });
  return apiRequest(`/api/app/calendar/tasks/grid${qs}`, {
    method: 'GET',
    signal: params.signal,
  });
}

/** 选中日详情 `GET /api/app/calendar/tasks/day` */
export async function apiGetTasksCalendarDay(
  params: {
    ymd: string;
    dayBoundaryHour?: number;
    dayBoundaryMinute?: number;
    signal?: AbortSignal;
  },
): Promise<TasksCalendarDayResponse> {
  const qs = buildQuery({
    ymd: params.ymd,
    dayBoundaryHour: params.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params.dayBoundaryMinute ?? 0,
  });
  return apiRequest(`/api/app/calendar/tasks/day${qs}`, {
    method: 'GET',
    signal: params.signal,
  });
}

export type TasksBootstrapPayload = {
  projects?: Record<string, unknown>[];
  projectCategories?: Record<string, unknown>[];
  tasks?: Record<string, unknown>[];
  taskCategories?: Record<string, unknown>[];
  taskItems?: Record<string, unknown>[];
  habits?: Record<string, unknown>[];
  habitContexts?: Record<string, unknown>[];
  habitCheckIns?: Record<string, unknown>[];
  taskExecutionEvents?: Record<string, unknown>[];
  frogCompletionEvents?: Record<string, unknown>[];
  meta?: Record<string, unknown>;
};

export type TasksBootstrapTableSummary = {
  count: number;
  version: string | null;
};

export type TasksBootstrapSummaryMeta = {
  serverTime?: string;
  logicalToday?: string;
  heatmapStart?: string;
  heatmapEnd?: string;
  habitCheckInStart?: string;
  habitCheckInEnd?: string;
  completionHeatmapWeeks?: number;
};

/** 任务页视图筛选 meta（`GET /api/app/pages/tasks?taskView=tasksPage`） */
export type TasksPageFilteredMeta = TasksBootstrapSummaryMeta & {
  tasksScope?: string;
  serverFiltered?: boolean;
  filtersVersion?: string;
  taskViews?: string[];
  weekStart?: string;
  weekEnd?: string;
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  snapshotAt?: string;
};

export type TasksPageFilterParams = {
  taskView?: 'tasksPage' | 'standaloneTodos' | 'matrixWeek' | 'projectTrees';
  taskViews?: string;
  logicalToday?: string;
  weekStart?: string;
  weekEnd?: string;
  projectIds?: string;
  includeCompleted?: boolean;
  includeCancelled?: boolean;
  includeShelved?: boolean;
  page?: number;
  limit?: number;
};

export type TasksBootstrapSummaryPayload = {
  tables: Record<string, TasksBootstrapTableSummary>;
  meta: TasksBootstrapSummaryMeta;
};

export async function apiGetTasksBootstrapSummary(
  params?: {
    dayBoundaryHour?: number;
    dayBoundaryMinute?: number;
    heatmapStart?: string;
    heatmapEnd?: string;
    habitCheckInMonths?: number;
    habitCheckInStart?: string;
    habitCheckInEnd?: string;
    signal?: AbortSignal;
  },
): Promise<TasksBootstrapSummaryPayload> {
  const qs = buildQuery({
    dayBoundaryHour: params?.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params?.dayBoundaryMinute ?? 0,
    heatmapStart: params?.heatmapStart,
    heatmapEnd: params?.heatmapEnd,
    habitCheckInMonths: params?.habitCheckInMonths,
    habitCheckInStart: params?.habitCheckInStart,
    habitCheckInEnd: params?.habitCheckInEnd,
  });
  return apiRequest<TasksBootstrapSummaryPayload>(`/api/app/pages/tasks/summary${qs}`, {
    method: 'GET',
    signal: params?.signal,
  });
}

export async function apiGetTasksBootstrap(
  params?: {
    dayBoundaryHour?: number;
    dayBoundaryMinute?: number;
    heatmapStart?: string;
    heatmapEnd?: string;
    habitCheckInMonths?: number;
    habitCheckInStart?: string;
    habitCheckInEnd?: string;
    include?: string;
    signal?: AbortSignal;
  } & TasksPageFilterParams,
): Promise<TasksBootstrapPayload> {
  const qs = buildQuery({
    dayBoundaryHour: params?.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params?.dayBoundaryMinute ?? 0,
    heatmapStart: params?.heatmapStart,
    heatmapEnd: params?.heatmapEnd,
    habitCheckInMonths: params?.habitCheckInMonths,
    habitCheckInStart: params?.habitCheckInStart,
    habitCheckInEnd: params?.habitCheckInEnd,
    include: params?.include,
    taskView: params?.taskView,
    taskViews: params?.taskViews,
    logicalToday: params?.logicalToday,
    weekStart: params?.weekStart,
    weekEnd: params?.weekEnd,
    projectIds: params?.projectIds,
    includeCompleted: params?.includeCompleted,
    includeCancelled: params?.includeCancelled,
    includeShelved: params?.includeShelved,
    page: params?.page,
    limit: params?.limit,
  });
  // Phase 1：taskView / core 走 high；无 taskView 大包为后台 sync
  return apiRequest<TasksBootstrapPayload>(`/api/app/pages/tasks${qs}`, {
    method: 'GET',
    signal: params?.signal,
    perAttemptTimeoutMs: params?.taskView
      ? PAGE_API_TIMEOUTS_MS.core
      : PAGE_API_TIMEOUTS_MS.backgroundSync,
    priority: params?.taskView ? 'high' : 'low',
  });
}

export type HabitsGridItem = {
  id: string;
  name: string;
  icon: string;
  kind: 'build' | 'break' | 'task' | string;
  todayCount: number;
  dailyGoal: number | null;
  displayCompleted: boolean;
  hiddenOnViewDay: boolean;
  periodProgress: number | null;
  periodGoal: number | null;
  note?: string | null;
  extra_data?: string | Record<string, unknown> | null;
  extraData?: string | Record<string, unknown> | null;
  context?: string | null;
  rewardPoints?: number;
};

export type HabitsGridSection = {
  id: string;
  title: string;
  items: HabitsGridItem[];
};

export type HabitsGridMeta = {
  serverFiltered?: boolean;
  filtersVersion?: string;
  serverTime?: string;
};

export type HabitsGridPayload = {
  logicalToday: string;
  sections: HabitsGridSection[];
  meta?: HabitsGridMeta;
};

export async function apiGetTasksHabitsGrid(params?: {
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  logicalToday?: string;
  habitCheckInMonths?: number;
  signal?: AbortSignal;
}): Promise<HabitsGridPayload> {
  const qs = buildQuery({
    dayBoundaryHour: params?.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params?.dayBoundaryMinute ?? 0,
    logicalToday: params?.logicalToday,
    habitCheckInMonths: params?.habitCheckInMonths,
  });
  return apiRequest<HabitsGridPayload>(`/api/app/pages/tasks/habits-grid${qs}`, {
    method: 'GET',
    signal: params?.signal,
    perAttemptTimeoutMs: PAGE_API_TIMEOUTS_MS.habits,
    priority: 'low',
  });
}

export type CompletionHeatmapDayCounts = {
  frogs: number;
  todos: number;
  total: number;
};

export type CompletionHeatmapMeta = {
  logicalToday?: string;
  heatmapStart?: string;
  heatmapEnd?: string;
  completionHeatmapWeeks?: number;
  serverTime?: string;
};

export type CompletionHeatmapDayDetailFrog = {
  task_id: string | null;
  task_title: string | null;
  /** 后端可选：项目青蛙 / 任务青蛙；缺省时由客户端根据 id 前缀与本地项目表推断 */
  subject?: 'task' | 'project';
};

export type CompletionHeatmapDayDetailTodo = {
  id: string;
  task_id: string | null;
  title: string | null;
};

export type CompletionHeatmapDayDetail = {
  ymd: string;
  frogs: CompletionHeatmapDayDetailFrog[];
  todos: CompletionHeatmapDayDetailTodo[];
};

export type CompletionHeatmapPayload = {
  meta: CompletionHeatmapMeta;
  countsByDay: Record<string, CompletionHeatmapDayCounts>;
  dayDetail?: CompletionHeatmapDayDetail;
};

export async function apiGetTasksCompletionHeatmap(params?: {
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  heatmapStart?: string;
  heatmapEnd?: string;
  day?: string;
  includeDayDetail?: boolean;
  signal?: AbortSignal;
}): Promise<CompletionHeatmapPayload> {
  const qs = buildQuery({
    dayBoundaryHour: params?.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params?.dayBoundaryMinute ?? 0,
    heatmapStart: params?.heatmapStart,
    heatmapEnd: params?.heatmapEnd,
    day: params?.day,
    includeDayDetail: params?.includeDayDetail === true ? true : undefined,
  });
  return apiRequest<CompletionHeatmapPayload>(`/api/app/pages/tasks/completion-heatmap${qs}`, {
    method: 'GET',
    signal: params?.signal,
    perAttemptTimeoutMs: PAGE_API_TIMEOUTS_MS.heatmap,
    priority: 'low',
  });
}

export type TasksOverviewMeta = {
  serverTime?: string;
  logicalToday?: string;
  heatmapStart?: string;
  heatmapEnd?: string;
  firstCompletedDay?: string | null;
  filtersVersion?: string;
};

export type TasksOverviewInsightCounts = {
  open: number;
  doneOrCancelled: number;
  totalActive: number;
  /** 设置了重复规则的独立待办数（含各状态） */
  recurring: number;
  completedEvents: number;
  reopenedEvents: number;
};

export type TasksOverviewStatKey =
  | 'open'
  | 'doneOrCancelled'
  | 'totalActive'
  | 'recurring'
  | 'completedEvents'
  | 'reopenedEvents';

export type TasksOverviewEvent = {
  id: string;
  task_id: string | null;
  action: string;
  created_at: string;
  task_title: string | null;
};

export type TasksOverviewPaged<T> = {
  list: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type TasksOverviewStatDetail = {
  statKey: string;
  mode: 'tasks' | 'events';
  tasks?: TasksOverviewPaged<Record<string, unknown>>;
  events?: TasksOverviewPaged<TasksOverviewEvent>;
};

export type TasksOverviewDayDetail = {
  ymd: string;
  netCompletedCount: number;
  events: TasksOverviewEvent[];
};

export type TasksOverviewPayload = {
  meta: TasksOverviewMeta;
  insightCounts: TasksOverviewInsightCounts;
  countsByDay: Record<string, number>;
  recentEvents: TasksOverviewPaged<TasksOverviewEvent>;
  statDetail?: TasksOverviewStatDetail;
  dayDetail?: TasksOverviewDayDetail;
};

export async function apiGetTasksOverview(params?: {
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  logicalToday?: string;
  heatmapStart?: string;
  heatmapEnd?: string;
  eventsPage?: number;
  eventsLimit?: number;
  statKey?: string;
  statPage?: number;
  statLimit?: number;
  day?: string;
  includeDayDetail?: boolean;
  signal?: AbortSignal;
}): Promise<TasksOverviewPayload> {
  const qs = buildQuery({
    dayBoundaryHour: params?.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params?.dayBoundaryMinute ?? 0,
    logicalToday: params?.logicalToday,
    heatmapStart: params?.heatmapStart,
    heatmapEnd: params?.heatmapEnd,
    eventsPage: params?.eventsPage,
    eventsLimit: params?.eventsLimit,
    statKey: params?.statKey,
    statPage: params?.statPage,
    statLimit: params?.statLimit,
    day: params?.day,
    includeDayDetail: params?.includeDayDetail === true ? true : undefined,
  });
  return apiRequest<TasksOverviewPayload>(`/api/app/pages/tasks/tasks-overview${qs}`, {
    method: 'GET',
    signal: params?.signal,
  });
}

/** 分页列表 meta（`GET /api/app/pages/projects`、`GET /api/app/pages/tasks/list`） */
export type PageListMeta = {
  serverTime?: string;
  categoryId?: string;
  categoryIds?: string[];
  uncategorized?: boolean;
  /** 后端回显：本次响应是否包含 status=done 的任务 */
  includeCompleted?: boolean;
  /** 后端回显：本次响应是否包含 status=cancelled 的任务 */
  includeCancelled?: boolean;
  /** true 表示每个项目的 tasks 树已给全，未按 LIMIT 截断 */
  tasksComplete?: boolean;
  projectId?: string;
};

export type PageListResponse<T> = {
  list: T[];
  pagination: ApiListPagination;
  meta?: PageListMeta;
};

export type ApiTaskTreeNode = Record<string, unknown> & {
  id: string;
  children?: ApiTaskTreeNode[];
};

export type ApiProjectListItem = Record<string, unknown> & {
  id: string;
  tasks?: ApiTaskTreeNode[];
  /** 该项目在服务端的任务总数（含子孙）；APP 用来发现树被截断 */
  taskCount?: number;
};

/** 阶段 C：轻量核心快照（standalone + 当前页项目树 + 分类），不含 heatmap/habits/事件 */
export type TasksBootstrapV2Payload = {
  standaloneTodos?: Record<string, unknown>[];
  projects?: ApiProjectListItem[];
  projectCategories?: Record<string, unknown>[];
  taskCategories?: Record<string, unknown>[];
  meta?: {
    apiVersion?: string;
    serverTime?: string;
    snapshotAt?: string;
    logicalToday?: string;
    dayBoundary?: { hour?: number; minute?: number };
    tablesVersion?: Record<string, TasksCatalogTableVersion>;
    projectsPagination?: ApiListPagination;
    standaloneTodos?: {
      total?: number;
      page?: number;
      limit?: number;
      totalPages?: number;
    };
    cache?: string;
    excluded?: string[];
  };
};

export type TasksBootstrapV2Params = {
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  logicalToday?: string;
  categoryId?: string;
  categoryIds?: string;
  uncategorized?: boolean;
  projectId?: string;
  includeCompleted?: boolean;
  includeCancelled?: boolean;
  includeShelved?: boolean;
  page?: number;
  limit?: number;
  signal?: AbortSignal;
};

export async function apiGetTasksBootstrapV2(
  params?: TasksBootstrapV2Params,
): Promise<TasksBootstrapV2Payload> {
  const qs = buildQuery({
    dayBoundaryHour: params?.dayBoundaryHour ?? 0,
    dayBoundaryMinute: params?.dayBoundaryMinute ?? 0,
    logicalToday: params?.logicalToday,
    categoryId: params?.categoryId,
    categoryIds: params?.categoryIds,
    uncategorized: params?.uncategorized === true ? true : undefined,
    projectId: params?.projectId,
    includeCompleted: params?.includeCompleted === false ? false : undefined,
    includeCancelled: params?.includeCancelled === false ? false : undefined,
    includeShelved: params?.includeShelved === false ? false : undefined,
    page: params?.page,
    limit: params?.limit,
  });
  return apiRequest<TasksBootstrapV2Payload>(`/api/app/pages/tasks/bootstrap-v2${qs}`, {
    method: 'GET',
    signal: params?.signal,
    perAttemptTimeoutMs: PAGE_API_TIMEOUTS_MS.core,
    priority: 'high',
  });
}

export type ProjectsListQueryParams = {
  categoryId?: string;
  categoryIds?: string;
  uncategorized?: boolean;
  includeCompleted?: boolean;
  includeCancelled?: boolean;
  includeShelved?: boolean;
  page?: number;
  limit?: number;
  updatedSince?: string;
  /** 只返回这一个项目及其完整任务树 */
  projectId?: string;
  signal?: AbortSignal;
};

/** 项目列表（含服务端组装的任务树） */
export async function apiGetProjectsList(
  params?: ProjectsListQueryParams,
): Promise<PageListResponse<ApiProjectListItem>> {
  const qs = buildQuery({
    categoryId: params?.categoryId,
    categoryIds: params?.categoryIds,
    uncategorized: params?.uncategorized === true ? true : undefined,
    includeCompleted: params?.includeCompleted === false ? false : undefined,
    includeCancelled: params?.includeCancelled === false ? false : undefined,
    includeShelved: params?.includeShelved === false ? false : undefined,
    page: params?.page,
    limit: params?.limit,
    updatedSince: params?.updatedSince,
    projectId: params?.projectId,
  });
  const data = await apiRequest<PageListResponse<ApiProjectListItem>>(`/api/app/pages/projects${qs}`, {
    method: 'GET',
    signal: params?.signal,
    perAttemptTimeoutMs: PAGE_API_TIMEOUTS_MS.projects,
    priority: 'high',
  });
  const result = {
    list: Array.isArray(data?.list) ? data.list : [],
    pagination: data?.pagination ?? {
      page: params?.page ?? 1,
      limit: params?.limit ?? 50,
      total: 0,
      totalPages: 0,
    },
    meta: data?.meta,
  };
  return result;
}
