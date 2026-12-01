/**
 * 「本周推进」与编辑页「周目标」挂载对齐的纯逻辑（无 RN / SQLite）。
 */
import { parseLifeWeekKey } from '@/lib/life-road/project-road-link';
import {
  findWeekContainingYmd,
  lifeRoadTodayYmd,
  listWeeksInMonth,
  type LifeRoadWeekSlot,
} from '@/lib/life-road/life-road-weeks';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  formatWeekRangeSlash,
  selectCurrentMonthWeekTasks as selectCore,
  type ProjectWeekContext,
  type RoadWeekTasksResult,
} from '@/lib/life-road/road-week-tasks-core';

/** 解析「今天」落在本月哪一栏周目标（与编辑页 listWeeksInMonth 同规则） */
export function resolveCurrentMonthWeekSlot(
  now: Date = new Date(),
): LifeRoadWeekSlot | null {
  const todayYmd = lifeRoadTodayYmd(now);
  const weeks = listWeeksInMonth(now.getFullYear(), now.getMonth() + 1);
  return findWeekContainingYmd(weeks, todayYmd);
}

/**
 * 是否属于当前周栏挂载（与 MonthWeekProjectsEditor 一致）：
 * - 任务显式挂本周 weekKey；或
 * - 所属项目整挂本周 weekKey（旗下任务随项目）
 */
export function isMountedToWeekGoal(
  task: Pick<TaskRow, 'extra_data'>,
  weekKey: string | null | undefined,
  project: { weekKey?: string | null; extraData?: string | null } | null | undefined,
): boolean {
  const key = weekKey?.trim() || '';
  if (!key) return false;
  const taskPinned = parseLifeWeekKey(task.extra_data);
  if (taskPinned) return taskPinned === key;
  const projectPinned =
    (typeof project?.weekKey === 'string' ? project.weekKey.trim() : '') ||
    parseLifeWeekKey(project?.extraData) ||
    '';
  return projectPinned === key;
}

/** 本周判定：与编辑页周目标挂载同口径（weekKey 精确匹配） */
export function selectCurrentMonthWeekTasks(opts: {
  monthGoalId: string | null | undefined;
  projects: ProjectWeekContext[];
  tasks: TaskRow[];
  now?: Date;
  limit?: number;
}): RoadWeekTasksResult {
  const now = opts.now ?? new Date();
  const slot = resolveCurrentMonthWeekSlot(now);
  const weekKey = slot?.weekKey ?? null;
  const projectById = new Map(opts.projects.map((p) => [p.id, p]));

  const result = selectCore({
    ...opts,
    now,
    // 与周目标栏一致：不截断为 3 条预览，进度与列表同源
    limit: opts.limit ?? 200,
    isTaskInWeek: (task) => {
      const project = task.project_id ? projectById.get(task.project_id) : undefined;
      return isMountedToWeekGoal(task, weekKey, project);
    },
  });

  if (slot) {
    return {
      ...result,
      weekStart: slot.startYmd,
      weekEnd: slot.endYmd,
      weekRangeLabel: formatWeekRangeSlash(slot.startYmd, slot.endYmd),
    };
  }
  return result;
}
