/**
 * 我的页道路卡「本周推进」预览：与道路 Hub 同口径（Shared road-week-tasks）。
 * 纯 Data 组装，禁止 React。
 */
import { getDatabase } from '@/lib/database';
import {
  currentCalendarMonth,
  currentCalendarYear,
} from '@/lib/life-road/life-road-node-model';
import type { RoadMindMapModel, RoadProjectRef } from '@/lib/life-road/life-road-tree';
import {
  parseLifeWeekGoalId,
  parseLifeWeekKey,
} from '@/lib/life-road/project-road-link';
import {
  groupRoadWeekTasksAsTree,
  loadCurrentMonthWeekTasks,
  resolveCurrentMonthWeekSlot,
  type ProjectWeekContext,
  type RoadWeekTaskTreeAcceptance,
  type RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';

/** 与 Hub 周卡预览上限一致 */
export const PROFILE_ROAD_WEEK_PREVIEW_LIMIT = 5;

const ACTIVE_PROJECT_STATUSES = `(
  'todo', 'doing', 'blocked', 'shelved', 'done',
  'active', 'paused', 'completed'
)`;

export type ProfileRoadWeekPreview = {
  weekRangeLabel: string | null;
  weekDone: number;
  weekTotal: number;
  weekEmptyReason: RoadWeekTasksEmptyReason;
  weekTree: RoadWeekTaskTreeAcceptance[];
  /** 任务数超过预览上限 */
  hasMore: boolean;
};

export const EMPTY_ROAD_WEEK_PREVIEW: ProfileRoadWeekPreview = {
  weekRangeLabel: null,
  weekDone: 0,
  weekTotal: 0,
  weekEmptyReason: null,
  weekTree: [],
  hasMore: false,
};

type LinkedProjectRow = ProjectWeekContext & {
  life_month_goal_id: string;
};

function isTaskDone(status: string): boolean {
  return status === 'done' || status === 'completed';
}

/** 挂月目标的活跃项目（含 extra_data，供周挂载解析） */
export async function listLinkedProjectsForRoadHub(): Promise<LinkedProjectRow[]> {
  const db = await getDatabase();
  if (!db) return [];
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    status: string;
    life_month_goal_id: string | null;
    extra_data: string | null;
  }>(
    `SELECT id, name, status, life_month_goal_id, extra_data FROM projects
     WHERE life_month_goal_id IS NOT NULL
       AND life_month_goal_id != ''
       AND sync_status != 'pending_delete'
       AND status IN ${ACTIVE_PROJECT_STATUSES}`,
  );
  const out: LinkedProjectRow[] = [];
  for (const p of rows ?? []) {
    const mid = String(p.life_month_goal_id ?? '').trim();
    if (!mid) continue;
    const extra = p.extra_data;
    out.push({
      id: String(p.id),
      name: String(p.name),
      status: String(p.status),
      life_month_goal_id: mid,
      weekKey: parseLifeWeekKey(extra),
      weekGoalId: parseLifeWeekGoalId(extra),
      extraData: extra,
    });
  }
  return out;
}

export function projectsByMonthIdFromLinked(
  linked: LinkedProjectRow[],
): Map<string, RoadProjectRef[]> {
  const map = new Map<string, RoadProjectRef[]>();
  for (const p of linked) {
    const list = map.get(p.life_month_goal_id) ?? [];
    list.push({
      id: p.id,
      name: p.name,
      status: p.status,
      weekKey: p.weekKey,
    });
    map.set(p.life_month_goal_id, list);
  }
  return map;
}

function findMonthSlot(
  model: RoadMindMapModel,
  year: number,
  month: number,
) {
  const yearBranch =
    model.years.find((y) => y.year === year) ??
    (year === currentCalendarYear() ? model.years[0] : undefined);
  return (
    yearBranch?.quarters.flatMap((q) => q.months).find((m) => m.month === month) ??
    null
  );
}

/** 从 mind-map + 挂载项目组装本周推进预览树 */
export async function loadProfileRoadWeekPreview(
  model: RoadMindMapModel,
  linked: LinkedProjectRow[],
): Promise<ProfileRoadWeekPreview> {
  const slot = resolveCurrentMonthWeekSlot();
  if (!slot) {
    return {
      ...EMPTY_ROAD_WEEK_PREVIEW,
      weekEmptyReason: 'no_week_tasks',
    };
  }

  const parts = /^(\d{4})-(\d{2})/.exec(slot.weekKey);
  const year = parts ? Number(parts[1]) : currentCalendarYear();
  const month = parts ? Number(parts[2]) : currentCalendarMonth();
  const monthSlot = findMonthSlot(model, year, month);
  const monthId = monthSlot?.node?.id ?? null;
  const monthProjects: ProjectWeekContext[] = linked
    .filter((p) => monthId && p.life_month_goal_id === monthId)
    .map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      weekKey: p.weekKey,
      weekGoalId: p.weekGoalId,
      extraData: p.extraData,
    }));

  try {
    const week = await loadCurrentMonthWeekTasks({
      monthGoalId: monthId,
      projects: monthProjects,
      weekSlot: slot,
      monthExtraData: monthSlot?.node?.extra_data ?? null,
    });

    const taskProjectIds = new Set(week.tasks.map((t) => t.projectId));
    const emptyShells = week.mountedProjects.filter(
      (p) => !taskProjectIds.has(p.projectId),
    );
    const weekDone =
      week.tasks.filter((t) => isTaskDone(t.status)).length +
      emptyShells.filter((p) => isTaskDone(p.status)).length;
    const weekTotal = week.tasks.length + emptyShells.length;
    const previewTasks = week.tasks.slice(0, PROFILE_ROAD_WEEK_PREVIEW_LIMIT);
    const hasMore = week.tasks.length > previewTasks.length;
    const weekTree = groupRoadWeekTasksAsTree(
      previewTasks,
      week.mountedProjects,
      week.weekGoalShells,
    );

    return {
      weekRangeLabel: week.weekRangeLabel || null,
      weekDone,
      weekTotal,
      weekEmptyReason: week.emptyReason,
      weekTree,
      hasMore,
    };
  } catch {
    return {
      ...EMPTY_ROAD_WEEK_PREVIEW,
      weekEmptyReason: monthId
        ? monthProjects.length
          ? 'no_week_tasks'
          : 'no_projects'
        : 'no_month_goal',
    };
  }
}
