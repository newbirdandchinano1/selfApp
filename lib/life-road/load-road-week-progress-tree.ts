/**
 * 道路「本周推进」完整项目树加载（Shared）。
 * 口径对齐 Hub / 我的页道路卡：达标 → 周目标 → 项目 → 任务；不截断预览。
 */
import { getDatabase } from '@/lib/database';
import { addDaysToYmd } from '@/lib/date';
import {
  groupRoadWeekTasksAsTree,
  loadCurrentMonthWeekTasks,
  resolveMonthWeekSlotForYmd,
  type ProjectWeekContext,
  type RoadWeekTaskTreeAcceptance,
  type RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import {
  parseLifeWeekGoalId,
  parseLifeWeekKey,
} from '@/lib/life-road/project-road-link';
import { getLifeRoadNodesLocal } from '@/lib/repositories/life-road';

const ACTIVE_PROJECT_STATUSES = `(
  'todo', 'doing', 'blocked', 'shelved', 'done',
  'active', 'paused', 'completed'
)`;

export type RoadWeekProgressTree = {
  weekRangeLabel: string | null;
  weekDone: number;
  weekTotal: number;
  weekEmptyReason: RoadWeekTasksEmptyReason;
  weekTree: RoadWeekTaskTreeAcceptance[];
};

export const EMPTY_ROAD_WEEK_PROGRESS_TREE: RoadWeekProgressTree = {
  weekRangeLabel: null,
  weekDone: 0,
  weekTotal: 0,
  weekEmptyReason: null,
  weekTree: [],
};

function isTaskDone(status: string): boolean {
  return status === 'done' || status === 'completed';
}

async function listLinkedProjectsForMonth(monthGoalId: string): Promise<ProjectWeekContext[]> {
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
     WHERE life_month_goal_id = ?
       AND sync_status != 'pending_delete'
       AND status IN ${ACTIVE_PROJECT_STATUSES}`,
    [monthGoalId],
  );
  const out: ProjectWeekContext[] = [];
  for (const p of rows ?? []) {
    const extra = p.extra_data;
    out.push({
      id: String(p.id),
      name: String(p.name),
      status: String(p.status),
      weekKey: parseLifeWeekKey(extra),
      weekGoalId: parseLifeWeekGoalId(extra),
      extraData: extra,
    });
  }
  return out;
}

/**
 * 按锚定日所在月周栏拉完整推进树。
 * `anchorYmd`：周复盘建议用周期末日（start+6），与 period-facts 道路锚定一致。
 */
export async function loadRoadWeekProgressTreeForYmd(
  anchorYmd: string,
): Promise<RoadWeekProgressTree> {
  const day = anchorYmd.trim();
  const slot = resolveMonthWeekSlotForYmd(day);
  if (!slot) {
    return {
      ...EMPTY_ROAD_WEEK_PROGRESS_TREE,
      weekEmptyReason: 'no_week_tasks',
    };
  }

  const year = Number(slot.weekKey.slice(0, 4));
  const month = Number(slot.weekKey.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    return {
      ...EMPTY_ROAD_WEEK_PROGRESS_TREE,
      weekEmptyReason: 'no_week_tasks',
    };
  }

  try {
    const nodes = await getLifeRoadNodesLocal();
    const monthNode =
      nodes.find(
        (n) =>
          n.kind === 'month' &&
          n.calendar_year === year &&
          n.month === month &&
          n.status !== 'dropped',
      ) ?? null;
    const monthId = monthNode?.id?.trim() || null;
    if (!monthId) {
      return {
        ...EMPTY_ROAD_WEEK_PROGRESS_TREE,
        weekEmptyReason: 'no_month_goal',
      };
    }

    const monthProjects = await listLinkedProjectsForMonth(monthId);
    const week = await loadCurrentMonthWeekTasks({
      monthGoalId: monthId,
      projects: monthProjects,
      weekSlot: slot,
      monthExtraData: monthNode?.extra_data ?? null,
      limit: 500,
    });

    const taskProjectIds = new Set(week.tasks.map((t) => t.projectId));
    const emptyShells = week.mountedProjects.filter((p) => !taskProjectIds.has(p.projectId));
    const weekDone =
      week.tasks.filter((t) => isTaskDone(t.status)).length +
      emptyShells.filter((p) => isTaskDone(p.status)).length;
    const weekTotal = week.tasks.length + emptyShells.length;
    const weekTree = groupRoadWeekTasksAsTree(
      week.tasks,
      week.mountedProjects,
      week.weekGoalShells,
    );

    return {
      weekRangeLabel: week.weekRangeLabel || null,
      weekDone,
      weekTotal,
      weekEmptyReason: week.emptyReason,
      weekTree,
    };
  } catch {
    return {
      ...EMPTY_ROAD_WEEK_PROGRESS_TREE,
      weekEmptyReason: 'no_week_tasks',
    };
  }
}

/** 周复盘 period 起日 → 末日锚定 */
export function weeklyReviewAnchorYmd(weekStartYmd: string): string {
  return addDaysToYmd(weekStartYmd.trim(), 6);
}
