/**
 * tasks-overview 页数据门面（1.G.5.tasks-overview.2）。
 * Screen 经此读取概况任务列表与总览 API，不再直连 repository / tasks-overview-api；
 * 第 2 步 Hook 可继续在此层收口业务规则。
 */
import { getTasksForOverviewList } from '@/lib/repositories/tasks/task';
import {
  fetchTasksOverview,
  type FetchTasksOverviewOpts,
  type TasksOverviewData,
  type TasksOverviewInsightCounts,
  type TasksOverviewStatKey,
} from '@/lib/tasks/tasks-overview-api';

export async function loadOverviewTasksForInsights(filter: Parameters<typeof getTasksForOverviewList>[0]) {
  return getTasksForOverviewList(filter);
}

export async function loadTasksOverview(opts: FetchTasksOverviewOpts): Promise<TasksOverviewData> {
  return fetchTasksOverview(opts);
}

export type { FetchTasksOverviewOpts, TasksOverviewData, TasksOverviewInsightCounts, TasksOverviewStatKey };
