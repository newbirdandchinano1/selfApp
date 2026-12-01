/**
 * 道路首页「本周推进」：与编辑节点页「周目标」挂载对齐。
 * 口径：本月周栏 weekKey 精确匹配（任务 life_week_key，或整挂项目的 life_week_key）。
 * 不再用日程 / due_date 推断，避免与周目标列表不一致。
 */
import { getTasks } from '@/lib/repositories/tasks/task';
import {
  selectCurrentMonthWeekTasks,
  type ProjectWeekContext,
  type RoadWeekTasksResult,
} from '@/lib/life-road/road-week-tasks-mounted';

export {
  formatWeekRangeSlash,
  selectCurrentMonthWeekTasks as selectCurrentMonthWeekTasksWithPredicate,
  weekRangeFromAnchor,
  type ProjectWeekContext,
  type RoadWeekTaskItem,
  type RoadWeekTasksEmptyReason,
  type RoadWeekTasksResult,
  type WeekTaskPredicate,
} from '@/lib/life-road/road-week-tasks-core';

export {
  isMountedToWeekGoal,
  resolveCurrentMonthWeekSlot,
  selectCurrentMonthWeekTasks,
} from '@/lib/life-road/road-week-tasks-mounted';

export async function loadCurrentMonthWeekTasks(opts: {
  monthGoalId: string | null | undefined;
  projects: ProjectWeekContext[];
  now?: Date;
  limit?: number;
}): Promise<RoadWeekTasksResult> {
  if (!opts.monthGoalId?.trim() || opts.projects.length === 0) {
    return selectCurrentMonthWeekTasks({
      monthGoalId: opts.monthGoalId,
      projects: opts.projects,
      tasks: [],
      now: opts.now,
      limit: opts.limit,
    });
  }
  const tasks = await getTasks();
  return selectCurrentMonthWeekTasks({
    monthGoalId: opts.monthGoalId,
    projects: opts.projects,
    tasks,
    now: opts.now,
    limit: opts.limit,
  });
}
