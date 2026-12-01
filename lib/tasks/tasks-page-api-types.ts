/**
 * 任务页 page-api 类型与常量（3.B.1）。
 * 编排实现见 `tasks-page-api.ts`。
 */
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskCategoryRow, TaskRow } from '@/lib/repositories/tasks/task.types';
import type { PageApiFetchOpts } from '@/lib/page-api-types';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';

export const TASKS_PAGE_FILTERS_VERSION = 'tasks-page-v1';

/** 待办栏 / 四象限单视图请求分页上限（与后端契约一致） */
export const STANDALONE_TODOS_API_PAGE_LIMIT = 200;

export type TasksPageTaskView = 'standaloneTodos' | 'matrixWeek';

export type TasksViewData = {
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
  tasks: TaskRow[];
  serverFiltered: boolean;
  filtersVersion: string | null;
};

export type TasksPageData = {
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
  standaloneTodos: TaskRow[];
  matrixWeekTasks: TaskRow[];
  standaloneServerFiltered: boolean;
  matrixServerFiltered: boolean;
  filtersVersion: string | null;
  projects: ProjectRow[];
  projectCategories: ProjectCategoryRow[];
  taskCategories: TaskCategoryRow[];
};

/** 阶段 D2 第一批：catalog + standaloneTodos（不含 matrixWeek） */
export type TasksPageCoreData = {
  logicalToday: string;
  weekStart: string;
  weekEnd: string;
  standaloneTodos: TaskRow[];
  standaloneServerFiltered: boolean;
  filtersVersion: string | null;
  projects: ProjectRow[];
  projectCategories: ProjectCategoryRow[];
  taskCategories: TaskCategoryRow[];
};

/** 任务页整页 / core 拉数选项 */
export type FetchTasksPageOpts = PageApiFetchOpts & {
  boundary?: TasksDayBoundary;
  matrixProjectIds?: string;
};

/** 单视图（待办栏 / 四象限）拉数选项 */
export type FetchTasksViewOpts = PageApiFetchOpts & {
  boundary?: TasksDayBoundary;
  projectIds?: string;
  projects?: ProjectRow[];
};
