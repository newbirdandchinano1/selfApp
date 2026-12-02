/**
 * 道路聚合门面：Hub/全景加载、项目 SQL 归属、mind-map 组装、本周任务、槽位派生。
 * Hook 经此拉数与派生，不再直连 getDatabase / buildRoadMindMap / week-tasks。
 */
import type { RoadProjectTreeItem } from '@/components/life-road/RoadProjectTaskTreeList';
import type { MonthWeekProjectRef } from '@/components/life-road/MonthWeekProjectsEditor';
import {
  loadLifeDirection,
  loadLifeRoadNodes,
} from '@/hooks/life-road/life-road-entity-writes';
import { getDatabase } from '@/lib/database';
import {
  currentCalendarMonth,
  currentCalendarYear,
} from '@/lib/life-road/life-road-node-model';
import {
  buildRoadMindMap,
  type RoadMindMapModel,
  type RoadMonthSlot,
  type RoadProjectRef,
  type RoadQuarterSlot,
  type RoadYearBranch,
} from '@/lib/life-road/life-road-tree';
import {
  parseLifeWeekGoalId,
  parseLifeWeekKey,
} from '@/lib/life-road/project-road-link';
import {
  loadCurrentMonthWeekTasks,
  type RoadWeekTaskItem,
  type RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import type { LifeDirectionRow } from '@/lib/repositories/life-road/life-direction.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import { isProjectInInboxCategory } from '@/lib/repositories/projects/constants';
import { getProjectCategories } from '@/lib/repositories/projects/project';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import {
  getProjectTaskTreeMap,
  type TaskTreeNode,
} from '@/lib/repositories/tasks/task';
import { fetchProfileLifeRoad } from '@/lib/profile-page-api';
import {
  parseDirectionKeywords,
  truncatePreview,
} from '@/lib/life-road/life-road-screen-rules';

type ProjectWithExtra = RoadProjectRef & { extraData?: string | null };

export type LifeRoadRebuildSlice = {
  direction: LifeDirectionRow | null;
  model: RoadMindMapModel;
  unplannedCount: number;
  unplannedProjects: RoadProjectTreeItem[];
  unplannedCategories: ProjectCategoryRow[];
  unplannedTreeMap: Record<string, TaskTreeNode[]>;
  weekTasks: RoadWeekTaskItem[];
  weekRangeLabel: string;
  weekEmptyReason: RoadWeekTasksEmptyReason;
};

/** Hub 工作台展示派生（无 React） */
export type LifeRoadHubPresentation = {
  monthNode: LifeRoadNodeRow | null;
  monthTitle: string;
  monthNote: string;
  monthProjects: RoadMonthSlot['projects'];
  qPreviewTitle: string;
  qPreviewShort: string;
  currentQuarterTitle: string;
  currentYearTitle: string;
  directionBody: string;
  keywords: string[];
};

const ACTIVE_PROJECT_STATUSES = `(
  'todo', 'doing', 'blocked', 'shelved', 'done',
  'active', 'paused', 'completed'
)`;

/** 拉取 profile 道路 page-api（云端/本地同步入口） */
export async function fetchLifeRoadPageData(opts?: {
  serverFallback?: boolean;
}): Promise<void> {
  await fetchProfileLifeRoad({ serverFallback: opts?.serverFallback ?? true });
}

export function formatLifeRoadSyncStamp(d: Date = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 按 focus 月节点反查所属季（全景定位） */
export function resolveFocusQuarter(
  model: RoadMindMapModel | null,
  focusMonthId: string | null,
): 1 | 2 | 3 | 4 | null {
  if (!model || !focusMonthId) return null;
  for (const yearBranch of model.years) {
    for (const q of yearBranch.quarters) {
      for (const m of q.months) {
        if (m.node?.id !== focusMonthId) continue;
        if (q.quarter === 1 || q.quarter === 2 || q.quarter === 3 || q.quarter === 4) {
          return q.quarter;
        }
      }
    }
  }
  return null;
}

export function resolveCurrentYearBranch(
  model: RoadMindMapModel | null,
): RoadYearBranch | null {
  if (!model) return null;
  return model.years.find((y) => y.isCurrent) ?? model.years[0] ?? null;
}

export function resolveCurrentMonthSlot(
  yearBranch: RoadYearBranch | null,
  monthNow: number,
): RoadMonthSlot | null {
  if (!yearBranch) return null;
  return (
    yearBranch.quarters.flatMap((q) => q.months).find((m) => m.month === monthNow) ?? null
  );
}

export function resolveCurrentQuarterSlot(
  yearBranch: RoadYearBranch | null,
  quarterNow: number,
): RoadQuarterSlot | null {
  if (!yearBranch) return null;
  return yearBranch.quarters.find((q) => q.quarter === quarterNow) ?? null;
}

/** Hub 文案/关键词/本月槽位一次派生 */
export function buildLifeRoadHubPresentation(input: {
  direction: LifeDirectionRow | null;
  currentYearBranch: RoadYearBranch | null;
  currentMonthSlot: RoadMonthSlot | null;
  currentQuarterSlot: RoadQuarterSlot | null;
}): LifeRoadHubPresentation {
  const monthNode = input.currentMonthSlot?.node ?? null;
  const qPreviewTitle = input.currentQuarterSlot?.node?.title?.trim() || '';
  return {
    monthNode,
    monthTitle: monthNode?.title?.trim() || '',
    monthNote: monthNode?.note?.trim() || '',
    monthProjects: input.currentMonthSlot?.projects ?? [],
    qPreviewTitle,
    qPreviewShort: truncatePreview(qPreviewTitle),
    currentQuarterTitle: input.currentQuarterSlot?.node?.title?.trim() || '',
    currentYearTitle: input.currentYearBranch?.node?.title?.trim() || '',
    directionBody: input.direction?.body?.trim() || '',
    keywords: parseDirectionKeywords(input.direction?.extra_data),
  };
}

async function loadProjectsForRoadMap(): Promise<{
  projectsByMonthId: Map<string, ProjectWithExtra[]>;
  unplannedList: RoadProjectTreeItem[];
}> {
  const projectsByMonthId = new Map<string, ProjectWithExtra[]>();
  const unplannedList: RoadProjectTreeItem[] = [];
  const db = await getDatabase();
  if (!db) return { projectsByMonthId, unplannedList };

  const linked = await db.getAllAsync<{
    id: string;
    name: string;
    status: string;
    category_id: string | null;
    life_month_goal_id: string | null;
    extra_data: string | null;
  }>(
    `SELECT id, name, status, category_id, life_month_goal_id, extra_data FROM projects
     WHERE sync_status != 'pending_delete'
       AND status IN ${ACTIVE_PROJECT_STATUSES}`,
  );
  for (const p of linked ?? []) {
    const mid = String(p.life_month_goal_id ?? '').trim();
    if (!mid) {
      if (isProjectInInboxCategory(p.category_id)) continue;
      unplannedList.push({
        id: String(p.id),
        name: String(p.name),
        status: String(p.status),
        category_id: p.category_id,
        life_month_goal_id: null,
      });
      continue;
    }
    const list = projectsByMonthId.get(mid) ?? [];
    list.push({
      id: String(p.id),
      name: String(p.name),
      status: String(p.status),
      weekKey: parseLifeWeekKey(p.extra_data),
      extraData: p.extra_data,
    });
    projectsByMonthId.set(mid, list);
  }
  return { projectsByMonthId, unplannedList };
}

async function loadUnplannedExtras(
  unplannedList: RoadProjectTreeItem[],
): Promise<{
  unplannedCategories: ProjectCategoryRow[];
  unplannedTreeMap: Record<string, TaskTreeNode[]>;
}> {
  try {
    const [cats, treeMap] = await Promise.all([
      getProjectCategories(),
      getProjectTaskTreeMap(unplannedList.map((p) => p.id)),
    ]);
    return {
      unplannedCategories: cats ?? [],
      unplannedTreeMap: treeMap,
    };
  } catch {
    return { unplannedCategories: [], unplannedTreeMap: {} };
  }
}

async function loadWeekSliceForCurrentMonth(
  model: RoadMindMapModel,
): Promise<{
  weekTasks: RoadWeekTaskItem[];
  weekRangeLabel: string;
  weekEmptyReason: RoadWeekTasksEmptyReason;
}> {
  const cy = currentCalendarYear();
  const cm = currentCalendarMonth();
  const yearBranch = model.years.find((y) => y.year === cy) ?? model.years[0];
  const monthSlot = yearBranch?.quarters
    .flatMap((q) => q.months)
    .find((m) => m.month === cm);
  const monthId = monthSlot?.node?.id ?? null;
  const monthProjects = (monthSlot?.projects ?? []) as ProjectWithExtra[];

  try {
    const week = await loadCurrentMonthWeekTasks({
      monthGoalId: monthId,
      projects: monthProjects,
    });
    return {
      weekTasks: week.tasks,
      weekRangeLabel: week.weekRangeLabel,
      weekEmptyReason: week.emptyReason,
    };
  } catch {
    return {
      weekTasks: [],
      weekRangeLabel: '',
      weekEmptyReason: monthId
        ? monthProjects.length
          ? 'no_week_tasks'
          : 'no_projects'
        : 'no_month_goal',
    };
  }
}

/** 从本地库组装道路全景 + 本周任务切片 */
export async function rebuildLifeRoadSlice(): Promise<LifeRoadRebuildSlice> {
  const [dir, nodes] = await Promise.all([
    loadLifeDirection({ serverFallback: true }),
    loadLifeRoadNodes({ serverFallback: true }),
  ]);

  const { projectsByMonthId, unplannedList } = await loadProjectsForRoadMap();
  const { unplannedCategories, unplannedTreeMap } =
    await loadUnplannedExtras(unplannedList);
  const model = buildRoadMindMap(nodes, projectsByMonthId);
  const week = await loadWeekSliceForCurrentMonth(model);

  return {
    direction: dir,
    model,
    unplannedCount: unplannedList.length,
    unplannedProjects: unplannedList,
    unplannedCategories,
    unplannedTreeMap,
    weekTasks: week.weekTasks,
    weekRangeLabel: week.weekRangeLabel,
    weekEmptyReason: week.weekEmptyReason,
  };
}


/** 月节点下挂载的项目列表（编辑页「本月执行」） */
export async function loadMonthLinkedProjects(
  monthId: string | null,
): Promise<MonthWeekProjectRef[]> {
  if (!monthId) return [];
  try {
    const db = await getDatabase();
    if (!db) return [];
    const rows = await db.getAllAsync<{
      id: string;
      name: string;
      status: string;
      extra_data: string | null;
    }>(
      `SELECT id, name, status, extra_data FROM projects
       WHERE life_month_goal_id = ?
         AND sync_status != 'pending_delete'
         AND status IN (
           'todo', 'doing', 'blocked', 'shelved', 'done',
           'active', 'paused', 'completed'
         )
       ORDER BY updated_at DESC`,
      [monthId],
    );
    return (rows ?? []).map((p) => ({
      id: String(p.id),
      name: String(p.name),
      status: String(p.status),
      weekKey: parseLifeWeekKey(p.extra_data),
      weekGoalId: parseLifeWeekGoalId(p.extra_data),
    }));
  } catch {
    return [];
  }
}
