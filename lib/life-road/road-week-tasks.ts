/**
 * 道路首页「本周推进」：与编辑节点页「周目标」挂载对齐。
 * 口径：本月周栏 weekKey 精确匹配（任务 life_week_key，或整挂项目的 life_week_key）。
 * 不再用日程 / due_date 推断，避免与周目标列表不一致。
 */
import { getTasks } from '@/lib/repositories/tasks/task';
import type { LifeRoadWeekSlot } from '@/lib/life-road/life-road-weeks';
import { selectCurrentMonthWeekTasks } from '@/lib/life-road/road-week-tasks-mounted';
import type {
  ProjectWeekContext,
  RoadWeekTasksResult,
} from '@/lib/life-road/road-week-tasks-core';

export {
  formatWeekRangeSlash,
  groupRoadWeekTasksAsTree,
  selectCurrentMonthWeekTasks as selectCurrentMonthWeekTasksWithPredicate,
  weekRangeFromAnchor,
  type ProjectWeekContext,
  type RoadWeekGoalShell,
  type RoadWeekMountedProject,
  type RoadWeekTaskItem,
  type RoadWeekTaskTreeAcceptance,
  type RoadWeekTaskTreeGoal,
  type RoadWeekTaskTreeProject,
  type RoadWeekTasksEmptyReason,
  type RoadWeekTasksResult,
  type WeekTaskPredicate,
} from '@/lib/life-road/road-week-tasks-core';

export {
  collectMountedProjectsForWeek,
  collectWeekGoalShellsForWeek,
  isMountedToWeekGoal,
  resolveCurrentMonthWeekSlot,
  resolveMonthWeekSlotForYmd,
  resolveMountedWeekGoalId,
  resolveWeekTaskLineage,
  selectCurrentMonthWeekTasks,
} from '@/lib/life-road/road-week-tasks-mounted';

export async function loadCurrentMonthWeekTasks(opts: {
  monthGoalId: string | null | undefined;
  projects: ProjectWeekContext[];
  now?: Date;
  limit?: number;
  weekSlot?: LifeRoadWeekSlot | null;
  /** 月节点 extra_data：解析周目标名 / 月达标溯源 */
  monthExtraData?: string | null;
}): Promise<RoadWeekTasksResult> {
  if (!opts.monthGoalId?.trim() || opts.projects.length === 0) {
    return selectCurrentMonthWeekTasks({
      monthGoalId: opts.monthGoalId,
      projects: opts.projects,
      tasks: [],
      now: opts.now,
      limit: opts.limit,
      weekSlot: opts.weekSlot,
      monthExtraData: opts.monthExtraData,
    });
  }
  const tasks = await getTasks();
  return selectCurrentMonthWeekTasks({
    monthGoalId: opts.monthGoalId,
    projects: opts.projects,
    tasks,
    now: opts.now,
    limit: opts.limit,
    weekSlot: opts.weekSlot,
    monthExtraData: opts.monthExtraData,
  });
}
