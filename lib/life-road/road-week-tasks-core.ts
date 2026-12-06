/**
 * 本周推进纯逻辑（无 RN / SQLite 依赖，便于脚本测试）。
 */
import { formatYmd } from '@/lib/date';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';

export type RoadWeekTaskItem = {
  taskId: string;
  title: string;
  status: string;
  projectId: string;
  projectName: string;
  /** 归属周目标条目 id；未挂到具体周目标时为 null */
  weekGoalId: string | null;
  /** 归属周目标名称（上级）；未挂到具体周目标时为 null */
  weekGoalName: string | null;
  /** 周目标指派自的月达标清单文案（上上级）；断链或未指派时为 null */
  acceptanceText: string | null;
};

/** Hub「本周推进」树：达标 → 周目标 → 项目 → 任务 */
export type RoadWeekTaskTreeProject = {
  projectId: string;
  projectName: string;
  tasks: RoadWeekTaskItem[];
};

export type RoadWeekTaskTreeGoal = {
  weekGoalId: string | null;
  weekGoalName: string | null;
  projects: RoadWeekTaskTreeProject[];
};

export type RoadWeekTaskTreeAcceptance = {
  acceptanceKey: string;
  acceptanceText: string | null;
  goals: RoadWeekTaskTreeGoal[];
};

/**
 * 把扁平本周任务挂成树：月达标 → 周目标 → 项目 → 任务。
 * 无达标 / 无周目标的孤儿各自成支，保持可点任务顺序稳定。
 */
export function groupRoadWeekTasksAsTree(
  tasks: RoadWeekTaskItem[],
): RoadWeekTaskTreeAcceptance[] {
  type GoalBucket = {
    weekGoalId: string | null;
    weekGoalName: string | null;
    projectOrder: string[];
    projects: Map<string, RoadWeekTaskTreeProject>;
  };
  type AccBucket = {
    acceptanceKey: string;
    acceptanceText: string | null;
    goalOrder: string[];
    goals: Map<string, GoalBucket>;
  };

  const accOrder: string[] = [];
  const accMap = new Map<string, AccBucket>();

  for (const task of tasks) {
    const acceptanceText = task.acceptanceText?.trim() || null;
    const acceptanceKey = acceptanceText ? `a:${acceptanceText}` : 'a:__none__';
    let acc = accMap.get(acceptanceKey);
    if (!acc) {
      acc = {
        acceptanceKey,
        acceptanceText,
        goalOrder: [],
        goals: new Map(),
      };
      accMap.set(acceptanceKey, acc);
      accOrder.push(acceptanceKey);
    }

    const weekGoalId = task.weekGoalId?.trim() || null;
    const weekGoalName = task.weekGoalName?.trim() || null;
    const goalKey = weekGoalId
      ? `g:${weekGoalId}`
      : weekGoalName
        ? `g:name:${weekGoalName}`
        : 'g:__none__';
    let goal = acc.goals.get(goalKey);
    if (!goal) {
      goal = {
        weekGoalId,
        weekGoalName,
        projectOrder: [],
        projects: new Map(),
      };
      acc.goals.set(goalKey, goal);
      acc.goalOrder.push(goalKey);
    }

    const projectId = task.projectId?.trim() || '__none__';
    let project = goal.projects.get(projectId);
    if (!project) {
      project = {
        projectId,
        projectName: task.projectName?.trim() || '项目',
        tasks: [],
      };
      goal.projects.set(projectId, project);
      goal.projectOrder.push(projectId);
    }
    project.tasks.push(task);
  }

  return accOrder.map((ak) => {
    const acc = accMap.get(ak)!;
    return {
      acceptanceKey: acc.acceptanceKey,
      acceptanceText: acc.acceptanceText,
      goals: acc.goalOrder.map((gk) => {
        const goal = acc.goals.get(gk)!;
        return {
          weekGoalId: goal.weekGoalId,
          weekGoalName: goal.weekGoalName,
          projects: goal.projectOrder.map((pid) => goal.projects.get(pid)!),
        };
      }),
    };
  });
}

export type RoadWeekTasksEmptyReason =
  | 'no_month_goal'
  | 'no_projects'
  | 'no_week_tasks'
  | null;

export type RoadWeekTasksResult = {
  weekStart: string;
  weekEnd: string;
  weekRangeLabel: string;
  tasks: RoadWeekTaskItem[];
  emptyReason: RoadWeekTasksEmptyReason;
};

export type ProjectWeekContext = {
  id: string;
  name: string;
  status: string;
  weekKey?: string | null;
  /** 挂到的周目标条目 id；可空 */
  weekGoalId?: string | null;
  extraData?: string | null;
};

export function formatWeekRangeSlash(startYmd: string, endYmd: string): string {
  const fmt = (ymd: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
    if (!m) return ymd;
    return `${Number(m[2])}/${Number(m[3])}`;
  };
  return `${fmt(startYmd)}–${fmt(endYmd)}`;
}

/** 本周一至周日（本地日历） */
export function weekRangeFromAnchor(anchor: Date = new Date()): {
  startYmd: string;
  endYmd: string;
} {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const dow = d.getDay();
  const offsetMon = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(d);
  monday.setDate(d.getDate() + offsetMon);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { startYmd: formatYmd(monday), endYmd: formatYmd(sunday) };
}

export type WeekTaskPredicate = (
  task: TaskRow,
  weekStartYmd: string,
  weekEndYmd: string,
  logicalTodayYmd: string,
  projectExtraData: string | null,
) => boolean;

/** 纯函数：从已加载任务中筛出当前月项目的本周任务 */
export function selectCurrentMonthWeekTasks(opts: {
  monthGoalId: string | null | undefined;
  projects: ProjectWeekContext[];
  tasks: TaskRow[];
  now?: Date;
  limit?: number;
  isTaskInWeek: WeekTaskPredicate;
}): RoadWeekTasksResult {
  const now = opts.now ?? new Date();
  const week = weekRangeFromAnchor(now);
  const weekRangeLabel = formatWeekRangeSlash(week.startYmd, week.endYmd);
  const limit = opts.limit ?? 3;
  const todayYmd = formatYmd(now);

  if (!opts.monthGoalId?.trim()) {
    return {
      weekStart: week.startYmd,
      weekEnd: week.endYmd,
      weekRangeLabel,
      tasks: [],
      emptyReason: 'no_month_goal',
    };
  }

  if (opts.projects.length === 0) {
    return {
      weekStart: week.startYmd,
      weekEnd: week.endYmd,
      weekRangeLabel,
      tasks: [],
      emptyReason: 'no_projects',
    };
  }

  const projectById = new Map(opts.projects.map((p) => [p.id, p] as const));
  const projectIds = new Set(opts.projects.map((p) => p.id));

  const matched: RoadWeekTaskItem[] = [];
  for (const t of opts.tasks) {
    const projectId = t.project_id?.trim() || '';
    if (!projectId || !projectIds.has(projectId)) continue;
    if (t.status === 'cancelled') continue;

    const project = projectById.get(projectId);
    if (
      !opts.isTaskInWeek(
        t,
        week.startYmd,
        week.endYmd,
        todayYmd,
        project?.extraData ?? null,
      )
    ) {
      continue;
    }

    matched.push({
      taskId: t.id,
      title: t.title?.trim() || '未命名任务',
      status: t.status,
      projectId,
      projectName: project?.name?.trim() || '项目',
      weekGoalId: null,
      weekGoalName: null,
      acceptanceText: null,
    });
  }

  matched.sort((a, b) => {
    const doneA = a.status === 'done' ? 1 : 0;
    const doneB = b.status === 'done' ? 1 : 0;
    if (doneA !== doneB) return doneA - doneB;
    return a.title.localeCompare(b.title, 'zh');
  });

  const tasks = matched.slice(0, limit);
  return {
    weekStart: week.startYmd,
    weekEnd: week.endYmd,
    weekRangeLabel,
    tasks,
    emptyReason: tasks.length === 0 ? 'no_week_tasks' : null,
  };
}
