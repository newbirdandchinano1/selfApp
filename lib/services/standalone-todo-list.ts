/**
 * 独立待办列表：本地筛选与排序纯规则（3.B.1）。
 * page-api 负责 endpoint + 落库 + 页 DTO；本模块只做业务筛选/排序。
 * 边界：IMPORT_RULES.md
 */
import { parseRewardPointsFromExtraData } from '@/lib/reward-points';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  getStandaloneTodoDueMs,
  isMatrixTaskInCurrentWeek,
  isStandaloneTodoOverdue,
  isStandaloneTodoRepeatWaiting,
  isStandaloneTodoTomorrowPreview,
  standaloneTodoPassesStandaloneListFilter,
} from '@/lib/tasks/standalone-todo-visibility';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';

/**
 * 独立待办列表排序（结构性置底/置顶优先，再按业务键级联；业务层对齐 sortProjectsForList）：
 * 1. 活跃（组内过期置顶）
 * 2. 未到执行日的重复待办（waiting）
 * 3. 搁置
 * 4. 已完成 / 取消
 * 5. 明天预览 → 今日已完成之下
 * 6. 紧急程度 priority 降序（主业务权重）
 * 7. 有有效截止的在前；同有截止则越早越前；无截止 → 靠后
 *    （due_date → schedule.range.end → schedule.date）
 * 8. 积分奖励降序（无积分 / 0 → 靠后）
 * 9. updated_at 降序 → id 升序作最后平局
 */
export function sortStandaloneTodosLocally(
  rows: TaskRow[],
  logicalTodayYmd?: string,
): TaskRow[] {
  const isDoneRow = (t: TaskRow) => t.status === 'done' || t.status === 'cancelled';

  const safeTime = (value: string | null | undefined) => {
    if (!value) return 0;
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? 0 : ms;
  };

  /** 越小越靠前：活跃 → waiting → 搁置 → 已完成 → 明天预览 */
  const structureRank = (t: TaskRow): number => {
    if (logicalTodayYmd && isStandaloneTodoTomorrowPreview(t, logicalTodayYmd)) return 4;
    if (isDoneRow(t)) return 3;
    if (t.status === 'shelved') return 2;
    if (logicalTodayYmd && isStandaloneTodoRepeatWaiting(t, logicalTodayYmd)) return 1;
    return 0;
  };

  const isOverdue = (t: TaskRow) =>
    !!logicalTodayYmd && isStandaloneTodoOverdue(t, logicalTodayYmd);

  return rows.slice().sort((a, b) => {
    const rankA = structureRank(a);
    const rankB = structureRank(b);
    if (rankA !== rankB) return rankA - rankB;

    const oa = isOverdue(a);
    const ob = isOverdue(b);
    if (oa !== ob) return oa ? -1 : 1;

    // 业务层：对齐项目列表（优先级 → 截止 → 积分 → 更新时间）
    const priorityA = a.priority ?? 0;
    const priorityB = b.priority ?? 0;
    if (priorityA !== priorityB) return priorityB - priorityA;

    const dueA = getStandaloneTodoDueMs(a);
    const dueB = getStandaloneTodoDueMs(b);
    const hasDueA = dueA != null;
    const hasDueB = dueB != null;
    if (hasDueA !== hasDueB) return hasDueA ? -1 : 1;
    if (hasDueA && hasDueB && dueA !== dueB) return dueA - dueB;

    const rewardA = parseRewardPointsFromExtraData(a.extra_data);
    const rewardB = parseRewardPointsFromExtraData(b.extra_data);
    if (rewardA !== rewardB) return rewardB - rewardA;

    const byUpdated = safeTime(b.updated_at) - safeTime(a.updated_at);
    if (byUpdated !== 0) return byUpdated;

    return a.id.localeCompare(b.id);
  });
}

/** 离线：独立待办栏筛选 + 排序 */
export function filterStandaloneTodosOffline(
  rows: TaskRow[],
  boundary: TasksDayBoundary,
  logicalToday: string,
): TaskRow[] {
  return sortStandaloneTodosLocally(
    rows.filter((t) => standaloneTodoPassesStandaloneListFilter(t, boundary, logicalToday)),
    logicalToday,
  );
}

/** 本周列表：挂项目/父任务，且计划时间范围落在本周 */
export function filterMatrixWeekOffline(
  rows: TaskRow[],
  weekStart: string,
  weekEnd: string,
  logicalToday: string,
  projects?: ProjectRow[],
): TaskRow[] {
  const projectById = new Map((projects ?? []).map((p) => [p.id, p]));
  return rows.filter((t) => {
    if (!t.project_id && !t.parent_task_id) return false;
    const projectExtraData = t.project_id ? projectById.get(t.project_id)?.extra_data ?? null : null;
    return isMatrixTaskInCurrentWeek(t, weekStart, weekEnd, logicalToday, { projectExtraData });
  });
}
