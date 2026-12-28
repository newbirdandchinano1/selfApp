/**
 * 心愿兑换条件：资格评估（3.C.6）。
 * 解析/文案见 wish-board-redeem-conditions-parse。
 */
import {
  computeNetWorthTotal,
  formatSignedMoneyTrunc2,
  isNetWorthAtLeast,
} from '@/lib/finance/finance-net-worth';
import { getHabitById } from '@/lib/repositories/habits/habit';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import { getProjectById } from '@/lib/repositories/projects/project';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import { getTaskById } from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  findAcceptanceById,
  flattenAcceptanceItems,
  parseAcceptanceCriteria,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import {
  AVAILABLE_FROM_CHECK_ID,
  NET_WORTH_CHECK_ID,
  formatAvailableFromPendingMessage,
  isAvailableFromDeferred,
  isAvailableFromMet,
  isHabitEligibleForWishRedeem,
  isHabitWishRedeemConditionMet,
  isLifeRoadAcceptanceRedeemConditionMet,
  isLifeRoadNodeRedeemConditionMet,
  isProjectRedeemConditionMet,
  isTaskRedeemConditionMet,
  isVoidedMissingWishBind,
  parseAvailableFromDate,
  parseWishBoardRedeemConditions,
  wishHabitKindForRedeem,
  type WishBoardRedeemConditionCheck,
  type WishBoardRedeemConditionKind,
  type WishBoardRedeemConditions,
} from './wish-board-redeem-conditions-parse';

export type WishBoardRedeemEligibility = {
  ok: boolean;
  pointsOk: boolean;
  conditionsOk: boolean;
  costPoints: number;
  balance: number;
  conditions: WishBoardRedeemConditions;
  checks: WishBoardRedeemConditionCheck[];
  /** 未满足的条件；空表示条件侧通过 */
  pending: WishBoardRedeemConditionCheck[];
  /** 面向用户的简短原因（仅 ok=false 时有意义） */
  message: string | null;
};

/** 子项进度：排除已取消任务（cancelled 不计入总数，done 计入完成数） */
function computeSubTaskProgress(
  allTasks: TaskRow[] | undefined,
  match: (task: TaskRow) => boolean,
): { done: number; total: number } | null {
  if (!allTasks) return null;
  let total = 0;
  let done = 0;
  for (const task of allTasks) {
    if (!match(task)) continue;
    if (task.status === 'cancelled') continue;
    total += 1;
    if (task.status === 'done') done += 1;
  }
  return total > 0 ? { done, total } : null;
}

function kindLabel(kind: WishBoardRedeemConditionKind): string {
  if (kind === 'project') return '项目';
  if (kind === 'todo') return '待办';
  if (kind === 'habit') return '小习惯';
  if (kind === 'life_road_node') return '道路节点';
  if (kind === 'life_road_acceptance') return '道路验收';
  if (kind === 'net_worth') return '净资产';
  if (kind === 'available_from') return '开放时间';
  return '任务';
}

export function findLifeRoadAcceptanceAcrossNodes(
  nodes: Iterable<LifeRoadNodeRow>,
  acceptanceId: string,
): { item: LifeRoadAcceptanceItem; node: LifeRoadNodeRow } | null {
  for (const node of nodes) {
    const items = parseAcceptanceCriteria(node.extra_data);
    const item = findAcceptanceById(items, acceptanceId);
    if (item) return { item, node };
  }
  return null;
}

function singlePendingMessage(pending: WishBoardRedeemConditionCheck[]): string | null {
  if (pending.length !== 1) return null;
  const only = pending[0]!;
  if (only.kind === 'net_worth') return `净资产不足（${only.title}）`;
  if (only.kind === 'available_from') {
    return formatAvailableFromPendingMessage(only.title);
  }
  if (only.kind === 'habit') {
    if (only.ineligible) return `小习惯「${only.title}」未设周期目标`;
    if (only.habit_kind === 'break') return `戒除习惯「${only.title}」连续挑战尚未完成`;
    return `养成习惯「${only.title}」周期目标尚未达成`;
  }
  return null;
}

function buildEligibilityMessage(input: {
  pointsOk: boolean;
  costPoints: number;
  balance: number;
  pending: WishBoardRedeemConditionCheck[];
}): string | null {
  const single = singlePendingMessage(input.pending);
  if (!input.pointsOk && input.pending.length > 0) {
    if (single) {
      return `积分不足（需要 ${input.costPoints}，当前 ${input.balance}），且${single}`;
    }
    return `积分不足（需要 ${input.costPoints}，当前 ${input.balance}），且仍有未完成的绑定项`;
  }
  if (!input.pointsOk) {
    return `积分不足（需要 ${input.costPoints}，当前 ${input.balance}）`;
  }
  if (input.pending.length === 0) return null;
  if (single) return single;
  const names = input.pending.slice(0, 3).map(p => {
    if (p.kind === 'available_from') {
      return `「开放兑换时间」`;
    }
    const title = p.missing ? `已删除的${kindLabel(p.kind)}` : p.title;
    return `「${title}」`;
  });
  const more = input.pending.length > 3 ? ` 等 ${input.pending.length} 项` : '';
  return `尚有绑定项未完成：${names.join('、')}${more}`;
}

export function evaluateWishBoardRedeemEligibilitySync(
  item: { cost_points: number; extra_data?: string | null },
  balance: number,
  lookups: {
    projectsById: Map<string, ProjectRow>;
    tasksById: Map<string, TaskRow>;
    habitsById?: Map<string, HabitRow>;
    lifeRoadNodesById?: Map<string, LifeRoadNodeRow>;
    /** 与资产页「当前净资产」同一口径；未传入且设置了门槛时视为未达标 */
    currentNetWorth?: number;
    /** 全量任务（详情页展示子项进度用）；不传则 check.progress 为 null */
    allTasks?: TaskRow[];
  },
): WishBoardRedeemEligibility {
  const costPoints = Number.isFinite(item.cost_points) ? Math.max(0, item.cost_points) : 0;
  const pointsOk = costPoints <= 0 || balance >= costPoints;
  const conditions = parseWishBoardRedeemConditions(item.extra_data);
  const checks: WishBoardRedeemConditionCheck[] = [];
  const allTasks = lookups.allTasks;
  const habitsById = lookups.habitsById ?? new Map<string, HabitRow>();
  const lifeRoadNodesById =
    lookups.lifeRoadNodesById ?? new Map<string, LifeRoadNodeRow>();

  for (const id of conditions.project_ids) {
    const project = lookups.projectsById.get(id) ?? null;
    checks.push({
      kind: 'project',
      id,
      title: project?.name?.trim() || '未知项目',
      done: isProjectRedeemConditionMet(project),
      missing: !project,
      progress: computeSubTaskProgress(allTasks, t => t.project_id === id),
    });
  }
  for (const id of conditions.task_ids) {
    const task = lookups.tasksById.get(id) ?? null;
    checks.push({
      kind: 'task',
      id,
      title: task?.title?.trim() || '未知任务',
      done: isTaskRedeemConditionMet(task),
      missing: !task,
      progress: computeSubTaskProgress(allTasks, t => t.parent_task_id === id),
    });
  }
  for (const id of conditions.todo_ids) {
    const task = lookups.tasksById.get(id) ?? null;
    checks.push({
      kind: 'todo',
      id,
      title: task?.title?.trim() || '未知待办',
      done: isTaskRedeemConditionMet(task),
      missing: !task,
      progress: computeSubTaskProgress(allTasks, t => t.parent_task_id === id),
    });
  }
  for (const id of conditions.habit_ids) {
    const habit = habitsById.get(id) ?? null;
    const habitKind = wishHabitKindForRedeem(habit);
    const eligible = habit ? isHabitEligibleForWishRedeem(habit) : false;
    const done = Boolean(habit && eligible && isHabitWishRedeemConditionMet(habit));
    checks.push({
      kind: 'habit',
      id,
      title: habit?.name?.trim() || '未知习惯',
      done,
      missing: !habit,
      progress: null,
      habit_kind: habitKind,
      ineligible: Boolean(habit && !eligible),
    });
  }
  for (const id of conditions.life_road_node_ids) {
    const node = lifeRoadNodesById.get(id) ?? null;
    checks.push({
      kind: 'life_road_node',
      id,
      title: node?.title?.trim() || '未知道路节点',
      done: isLifeRoadNodeRedeemConditionMet(node?.status),
      missing: !node,
      progress: null,
    });
  }
  for (const id of conditions.life_road_acceptance_ids) {
    const found = findLifeRoadAcceptanceAcrossNodes(lifeRoadNodesById.values(), id);
    const kids = found ? flattenAcceptanceItems(found.item.children ?? []) : [];
    const progress =
      kids.length > 0
        ? { done: kids.filter((k) => k.done).length, total: kids.length }
        : null;
    checks.push({
      kind: 'life_road_acceptance',
      id,
      title: found?.item.text?.trim() || '未知验收项',
      done: isLifeRoadAcceptanceRedeemConditionMet(found?.item.done),
      missing: !found,
      progress,
      owner_title: found?.node.title?.trim() || null,
    });
  }
  if (conditions.min_net_worth != null) {
    const current =
      typeof lookups.currentNetWorth === 'number' && Number.isFinite(lookups.currentNetWorth)
        ? lookups.currentNetWorth
        : null;
    const need = conditions.min_net_worth;
    const done = current != null && isNetWorthAtLeast(current, need);
    const needLabel = formatSignedMoneyTrunc2(need);
    const currentLabel = current != null ? formatSignedMoneyTrunc2(current) : '未知';
    const ratio =
      current == null
        ? null
        : need <= 0
          ? 1
          : Math.max(0, Math.min(1, current / need));
    checks.push({
      kind: 'net_worth',
      id: NET_WORTH_CHECK_ID,
      title: `净资产达到 ${needLabel}（当前 ${currentLabel}）`,
      done,
      missing: current == null,
      progress: null,
      ratio,
    });
  }
  if (conditions.available_from != null) {
    const done = isAvailableFromMet(conditions.available_from);
    const deferred = isAvailableFromDeferred(conditions.available_from);
    checks.push({
      kind: 'available_from',
      id: AVAILABLE_FROM_CHECK_ID,
      /** title 存规范时间串或 deferred；展示层用 formatAvailableFrom* */
      title: conditions.available_from,
      done,
      /** deferred 合法且持续拦截；仅无效时间串才作废 */
      missing: !deferred && !parseAvailableFromDate(conditions.available_from),
      progress: null,
    });
  }

  // 绑定目标已删除 / 无效开放时间 → 作废，不进入 pending
  const pending = checks.filter(c => !c.done && !isVoidedMissingWishBind(c));
  const conditionsOk = pending.length === 0;
  const ok = pointsOk && conditionsOk;
  return {
    ok,
    pointsOk,
    conditionsOk,
    costPoints,
    balance,
    conditions,
    checks,
    pending,
    message: ok
      ? null
      : buildEligibilityMessage({ pointsOk, costPoints, balance, pending }),
  };
}

/** 与资产页「当前净资产」同一公式：总资产 − 总负债 */
export async function loadWishBoardCurrentNetWorth(): Promise<number> {
  const { getFinanceAccountsWithBalance } = await import('@/lib/repositories/finance/finance');
  const accounts = await getFinanceAccountsWithBalance({ cacheOnly: true });
  return computeNetWorthTotal(accounts);
}

/** 按 id 拉取本地项目/任务/小习惯及当前净资产后评估兑换资格 */
export async function evaluateWishBoardRedeemEligibility(
  item: { cost_points: number; extra_data?: string | null },
  balance: number,
): Promise<WishBoardRedeemEligibility> {
  const conditions = parseWishBoardRedeemConditions(item.extra_data);
  const projectsById = new Map<string, ProjectRow>();
  const tasksById = new Map<string, TaskRow>();
  const habitsById = new Map<string, HabitRow>();
  const lifeRoadNodesById = new Map<string, LifeRoadNodeRow>();

  const needLifeRoad =
    conditions.life_road_node_ids.length > 0 ||
    conditions.life_road_acceptance_ids.length > 0;

  const [, currentNetWorth] = await Promise.all([
    Promise.all([
      ...conditions.project_ids.map(async id => {
        const row = await getProjectById(id);
        if (row) projectsById.set(id, row);
      }),
      ...[...conditions.task_ids, ...conditions.todo_ids].map(async id => {
        const row = await getTaskById(id);
        if (row) tasksById.set(id, row);
      }),
      ...conditions.habit_ids.map(async id => {
        const row = await getHabitById(id);
        if (row) habitsById.set(id, row);
      }),
      ...(needLifeRoad
        ? [
            (async () => {
              const { getLifeRoadNodes } = await import('@/lib/repositories/life-road');
              const nodes = await getLifeRoadNodes({ cacheOnly: true });
              for (const node of nodes) lifeRoadNodesById.set(node.id, node);
            })(),
          ]
        : []),
    ]),
    loadWishBoardCurrentNetWorth(),
  ]);

  return evaluateWishBoardRedeemEligibilitySync(item, balance, {
    projectsById,
    tasksById,
    habitsById,
    lifeRoadNodesById,
    currentNetWorth,
  });
}

/** 兑换前硬校验：不满足则抛错 */
export async function assertWishBoardRedeemEligible(
  item: { cost_points: number; extra_data?: string | null },
  balance: number,
): Promise<void> {
  const result = await evaluateWishBoardRedeemEligibility(item, balance);
  if (!result.ok) {
    throw new Error(result.message || '兑换条件未满足');
  }
}


