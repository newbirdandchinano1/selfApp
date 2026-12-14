/**
 * 「本周推进」与编辑页「周目标」挂载对齐的纯逻辑（无 RN / SQLite）。
 */
import {
  findAcceptanceById,
  parseAcceptanceCriteria,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import {
  parseLifeWeekGoalId,
  parseLifeWeekKey,
} from '@/lib/life-road/project-road-link';
import {
  findWeekContainingYmd,
  lifeRoadTodayYmd,
  listWeeksInMonth,
  parseWeekGoals,
  weekGoalsOf,
  type LifeRoadWeekGoalsMap,
  type LifeRoadWeekSlot,
} from '@/lib/life-road/life-road-weeks';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  formatWeekRangeSlash,
  selectCurrentMonthWeekTasks as selectCore,
  type ProjectWeekContext,
  type RoadWeekGoalShell,
  type RoadWeekMountedProject,
  type RoadWeekTaskItem,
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

/** 解析任意日所在月周栏 */
export function resolveMonthWeekSlotForYmd(
  ymd: string,
  fallbackNow: Date = new Date(),
): LifeRoadWeekSlot | null {
  const key = ymd.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return resolveCurrentMonthWeekSlot(fallbackNow);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const weeks = listWeeksInMonth(year, month);
  return findWeekContainingYmd(weeks, key) ?? resolveCurrentMonthWeekSlot(fallbackNow);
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

/** 从任务 / 项目解析周目标 id（任务优先） */
export function resolveMountedWeekGoalId(
  taskExtra: string | null | undefined,
  project: Pick<ProjectWeekContext, 'weekGoalId' | 'extraData'> | null | undefined,
): string | null {
  return (
    parseLifeWeekGoalId(taskExtra) ||
    (typeof project?.weekGoalId === 'string' ? project.weekGoalId.trim() : '') ||
    parseLifeWeekGoalId(project?.extraData) ||
    null
  );
}

/** 周目标名 + 月达标文案（上上级） */
export function resolveWeekTaskLineage(opts: {
  weekKey: string;
  weekGoalId: string | null;
  weekGoals: LifeRoadWeekGoalsMap;
  acceptance: LifeRoadAcceptanceItem[];
}): Pick<RoadWeekTaskItem, 'weekGoalId' | 'weekGoalName' | 'acceptanceText'> {
  const goalId = opts.weekGoalId?.trim() || '';
  if (!goalId) return { weekGoalId: null, weekGoalName: null, acceptanceText: null };
  const goals = weekGoalsOf(opts.weekGoals, opts.weekKey);
  let goal = goals.find((g) => g.id === goalId) ?? null;
  if (!goal) {
    // 旧数据偶发 weekKey 漂移：在整月 week_goals 里兜底找 id
    for (const list of Object.values(opts.weekGoals)) {
      const hit = (list ?? []).find((g) => g.id === goalId);
      if (hit) {
        goal = hit;
        break;
      }
    }
  }
  const weekGoalName = goal?.text?.trim() || null;
  const linkId = goal?.link_item_id?.trim() || '';
  const acceptanceText = linkId
    ? findAcceptanceById(opts.acceptance, linkId)?.text?.trim() || null
    : null;
  return { weekGoalId: goalId, weekGoalName, acceptanceText };
}

function enrichTasksWithLineage(
  tasks: RoadWeekTaskItem[],
  opts: {
    weekKey: string;
    sourceTasks: TaskRow[];
    projectById: Map<string, ProjectWeekContext>;
    weekGoals: LifeRoadWeekGoalsMap;
    acceptance: LifeRoadAcceptanceItem[];
  },
): RoadWeekTaskItem[] {
  if (tasks.length === 0) return tasks;
  const sourceById = new Map(opts.sourceTasks.map((t) => [t.id, t]));
  return tasks.map((item) => {
    const source = sourceById.get(item.taskId);
    const project = opts.projectById.get(item.projectId);
    const weekGoalId = resolveMountedWeekGoalId(source?.extra_data, project);
    const lineage = resolveWeekTaskLineage({
      weekKey: opts.weekKey,
      weekGoalId,
      weekGoals: opts.weekGoals,
      acceptance: opts.acceptance,
    });
    return { ...item, ...lineage };
  });
}

/** 整挂本周的项目壳（含尚无任务）；与编辑页 projectsByWeek 同口径 */
export function collectMountedProjectsForWeek(opts: {
  weekKey: string | null | undefined;
  projects: ProjectWeekContext[];
  weekGoals: LifeRoadWeekGoalsMap;
  acceptance: LifeRoadAcceptanceItem[];
}): RoadWeekMountedProject[] {
  const key = opts.weekKey?.trim() || '';
  if (!key) return [];
  const out: RoadWeekMountedProject[] = [];
  for (const project of opts.projects) {
    const pinned =
      (typeof project.weekKey === 'string' ? project.weekKey.trim() : '') ||
      parseLifeWeekKey(project.extraData) ||
      '';
    if (pinned !== key) continue;
    const weekGoalId =
      (typeof project.weekGoalId === 'string' ? project.weekGoalId.trim() : '') ||
      parseLifeWeekGoalId(project.extraData) ||
      null;
    const lineage = resolveWeekTaskLineage({
      weekKey: key,
      weekGoalId,
      weekGoals: opts.weekGoals,
      acceptance: opts.acceptance,
    });
    out.push({
      projectId: project.id,
      projectName: project.name?.trim() || '项目',
      status: project.status?.trim() || 'todo',
      weekGoalId: lineage.weekGoalId,
      weekGoalName: lineage.weekGoalName,
      acceptanceText: lineage.acceptanceText,
    });
  }
  out.sort((a, b) => a.projectName.localeCompare(b.projectName, 'zh'));
  return out;
}

/** 本周已指派周目标壳（可无挂载项目） */
export function collectWeekGoalShellsForWeek(opts: {
  weekKey: string | null | undefined;
  weekGoals: LifeRoadWeekGoalsMap;
  acceptance: LifeRoadAcceptanceItem[];
}): RoadWeekGoalShell[] {
  const key = opts.weekKey?.trim() || '';
  if (!key) return [];
  const out: RoadWeekGoalShell[] = [];
  for (const goal of weekGoalsOf(opts.weekGoals, key)) {
    const goalId = goal.id?.trim() || '';
    if (!goalId) continue;
    const lineage = resolveWeekTaskLineage({
      weekKey: key,
      weekGoalId: goalId,
      weekGoals: opts.weekGoals,
      acceptance: opts.acceptance,
    });
    out.push({
      weekGoalId: lineage.weekGoalId ?? goalId,
      weekGoalName: lineage.weekGoalName ?? (goal.text?.trim() || null),
      acceptanceText: lineage.acceptanceText,
    });
  }
  return out;
}

/** 本周判定：与编辑页周目标挂载同口径（weekKey 精确匹配） */
export function selectCurrentMonthWeekTasks(opts: {
  monthGoalId: string | null | undefined;
  projects: ProjectWeekContext[];
  tasks: TaskRow[];
  now?: Date;
  limit?: number;
  /** 指定周栏；缺省则取「今天」所在本月周栏 */
  weekSlot?: LifeRoadWeekSlot | null;
  /** 月节点 extra_data：用于解析 week_goals / acceptance_criteria 溯源 */
  monthExtraData?: string | null;
}): RoadWeekTasksResult {
  const now = opts.now ?? new Date();
  const slot =
    opts.weekSlot !== undefined ? opts.weekSlot : resolveCurrentMonthWeekSlot(now);
  const weekKey = slot?.weekKey ?? null;
  const projectById = new Map(opts.projects.map((p) => [p.id, p]));
  const weekGoals = parseWeekGoals(opts.monthExtraData);
  const acceptance = parseAcceptanceCriteria(opts.monthExtraData);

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

  const enrichedTasks =
    weekKey != null
      ? enrichTasksWithLineage(result.tasks, {
          weekKey,
          sourceTasks: opts.tasks,
          projectById,
          weekGoals,
          acceptance,
        })
      : result.tasks;

  const mountedProjects = collectMountedProjectsForWeek({
    weekKey,
    projects: opts.projects,
    weekGoals,
    acceptance,
  });
  const weekGoalShells = collectWeekGoalShellsForWeek({
    weekKey,
    weekGoals,
    acceptance,
  });

  // 已有周目标壳时不算空（即使尚未挂项目）；仅无月目标仍保留 no_month_goal
  const hasWeekContent =
    enrichedTasks.length > 0 ||
    mountedProjects.length > 0 ||
    weekGoalShells.length > 0;
  const emptyReason =
    result.emptyReason === 'no_month_goal'
      ? result.emptyReason
      : hasWeekContent
        ? null
        : opts.projects.length === 0
          ? 'no_projects'
          : 'no_week_tasks';

  if (slot) {
    return {
      ...result,
      tasks: enrichedTasks,
      mountedProjects,
      weekGoalShells,
      emptyReason,
      weekStart: slot.startYmd,
      weekEnd: slot.endYmd,
      weekRangeLabel: formatWeekRangeSlash(slot.startYmd, slot.endYmd),
    };
  }
  return {
    ...result,
    tasks: enrichedTasks,
    mountedProjects,
    weekGoalShells,
    emptyReason,
  };
}
