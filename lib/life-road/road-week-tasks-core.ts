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

/** 整挂本周的项目壳（可无任务；无任务时可当任务打卡） */
export type RoadWeekMountedProject = {
  projectId: string;
  projectName: string;
  status: string;
  weekGoalId: string | null;
  weekGoalName: string | null;
  acceptanceText: string | null;
};

/** 本周已指派的周目标壳（可尚无挂载项目） */
export type RoadWeekGoalShell = {
  weekGoalId: string;
  weekGoalName: string | null;
  acceptanceText: string | null;
};

/** Hub「本周推进」树：达标 → 周目标 → 项目 → 任务 */
export type RoadWeekTaskTreeProject = {
  projectId: string;
  projectName: string;
  /** 无任务时用于打卡勾选态 */
  status: string;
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

function acceptanceKeyOf(acceptanceText: string | null | undefined): string {
  const text = acceptanceText?.trim() || null;
  return text ? `a:${text}` : 'a:__none__';
}

function goalKeyOf(
  weekGoalId: string | null | undefined,
  weekGoalName: string | null | undefined,
): string {
  const id = weekGoalId?.trim() || null;
  const name = weekGoalName?.trim() || null;
  if (id) return `g:${id}`;
  if (name) return `g:name:${name}`;
  return 'g:__none__';
}

/**
 * 把扁平本周任务挂成树：月达标 → 周目标 → 项目 → 任务。
 * 无达标 / 无周目标的孤儿各自成支，保持可点任务顺序稳定。
 * `mountedProjects`：整挂本周但尚无任务的项目壳，合并进同一棵树。
 * `weekGoals`：已指派周目标但尚未挂项目时，仍保留达标→周目标骨架。
 */
export function groupRoadWeekTasksAsTree(
  tasks: RoadWeekTaskItem[],
  mountedProjects: RoadWeekMountedProject[] = [],
  weekGoals: RoadWeekGoalShell[] = [],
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

  const ensureGoal = (
    acceptanceText: string | null,
    weekGoalId: string | null,
    weekGoalName: string | null,
  ): GoalBucket => {
    const acceptanceKey = acceptanceKeyOf(acceptanceText);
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
    const goalKey = goalKeyOf(weekGoalId, weekGoalName);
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
    return goal;
  };

  for (const task of tasks) {
    const acceptanceText = task.acceptanceText?.trim() || null;
    const weekGoalId = task.weekGoalId?.trim() || null;
    const weekGoalName = task.weekGoalName?.trim() || null;
    const goal = ensureGoal(acceptanceText, weekGoalId, weekGoalName);
    const projectId = task.projectId?.trim() || '__none__';
    let project = goal.projects.get(projectId);
    if (!project) {
      project = {
        projectId,
        projectName: task.projectName?.trim() || '项目',
        status: task.status || 'todo',
        tasks: [],
      };
      goal.projects.set(projectId, project);
      goal.projectOrder.push(projectId);
    }
    project.tasks.push(task);
  }

  // 整挂项目：任务树里还没有时补空壳（有任务的项目已在上面出现）
  const seenProjectIds = new Set<string>();
  for (const acc of accMap.values()) {
    for (const goal of acc.goals.values()) {
      for (const pid of goal.projectOrder) seenProjectIds.add(pid);
    }
  }
  for (const shell of mountedProjects) {
    const projectId = shell.projectId?.trim() || '';
    if (!projectId || seenProjectIds.has(projectId)) continue;
    const acceptanceText = shell.acceptanceText?.trim() || null;
    const weekGoalId = shell.weekGoalId?.trim() || null;
    const weekGoalName = shell.weekGoalName?.trim() || null;
    const goal = ensureGoal(acceptanceText, weekGoalId, weekGoalName);
    goal.projects.set(projectId, {
      projectId,
      projectName: shell.projectName?.trim() || '项目',
      status: shell.status?.trim() || 'todo',
      tasks: [],
    });
    goal.projectOrder.push(projectId);
    seenProjectIds.add(projectId);
  }

  // 已指派周目标：无项目时仍露出达标 → 周目标骨架
  for (const shell of weekGoals) {
    const weekGoalId = shell.weekGoalId?.trim() || '';
    if (!weekGoalId) continue;
    ensureGoal(
      shell.acceptanceText?.trim() || null,
      weekGoalId,
      shell.weekGoalName?.trim() || null,
    );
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
  /** 整挂本周的项目（含尚无任务的空壳） */
  mountedProjects: RoadWeekMountedProject[];
  /** 本周已指派周目标（可尚无挂载项目） */
  weekGoalShells: RoadWeekGoalShell[];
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
      mountedProjects: [],
      weekGoalShells: [],
      emptyReason: 'no_month_goal',
    };
  }

  if (opts.projects.length === 0) {
    return {
      weekStart: week.startYmd,
      weekEnd: week.endYmd,
      weekRangeLabel,
      tasks: [],
      mountedProjects: [],
      weekGoalShells: [],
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
    mountedProjects: [],
    weekGoalShells: [],
    emptyReason: tasks.length === 0 ? 'no_week_tasks' : null,
  };
}
