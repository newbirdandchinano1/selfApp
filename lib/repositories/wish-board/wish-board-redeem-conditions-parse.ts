/**
 * 心愿兑换条件：解析 / 规范化 / 文案（3.C.6）。
 * 资格评估见 wish-board-redeem-conditions-evaluate。
 */
import { formatSignedMoneyTrunc2 } from '@/lib/finance/finance-net-worth';
import { isBreakHabitSucceeded } from '@/lib/repositories/habits/habit-break-success';
import { isBuildHabitSucceeded } from '@/lib/repositories/habits/habit-build-success';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import {
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
} from '@/lib/repositories/habits/habit-goal';
import { parseHabitKind, type HabitKind } from '@/lib/repositories/habits/habit-kind';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { WishBoardRedeemConditionsInput } from './wish-board.types';
import { isStandaloneTodoTask } from '@/lib/tasks/standalone-todo-task';

const REDEEM_CONDITIONS_KEY = 'redeem_conditions';
export const NET_WORTH_CHECK_ID = 'min_net_worth';
export const AVAILABLE_FROM_CHECK_ID = 'available_from';
/** 开放兑换时间搁置：暂不开放兑换（无具体时刻，须用户改回指定时间或关闭限制） */
export const AVAILABLE_FROM_DEFERRED = 'deferred';

export type WishBoardRedeemConditions = {
  /** 须全部完成（completed / archived）的项目 */
  project_ids: string[];
  /** 须全部 done 的项目任务（非独立待办） */
  task_ids: string[];
  /** 须全部 done 的独立待办 */
  todo_ids: string[];
  /**
   * 须养成/戒除「周期目标已达成」的小习惯（completedAt）；
   * 周期配额不纳入；非当日打卡。
   */
  habit_ids: string[];
  /** 须状态为 arrived 的道路节点 */
  life_road_node_ids: string[];
  /** 须 done 的道路验收项 */
  life_road_acceptance_ids: string[];
  /** 当前净资产须 ≥ 该值（与资产页「当前净资产」同一公式）；null 表示不限制 */
  min_net_worth: number | null;
  /**
   * 开放兑换时间：本地墙上时钟 `YYYY-MM-DD HH:mm:00`，或 `deferred`（暂不开放）；
   * null 表示不限制。
   */
  available_from: string | null;
};

export type WishBoardRedeemConditionKind =
  | 'project'
  | 'task'
  | 'todo'
  | 'habit'
  | 'life_road_node'
  | 'life_road_acceptance'
  | 'net_worth'
  | 'available_from';

export type WishBoardRedeemConditionCheck = {
  kind: WishBoardRedeemConditionKind;
  id: string;
  title: string;
  done: boolean;
  missing: boolean;
  /**
   * 子项进度（设计稿「2 / 4 · 还差 2 项子任务」）：
   * 项目=项目下有效任务完成比；任务/待办=子任务完成比；无子项或未提供 allTasks 时为 null。
   */
  progress: { done: number; total: number } | null;
  /**
   * 连续进度 0–1（如净资产）；有值时综合进度优先用它。
   * 缺省：done→1；有 progress→done/total；否则 0。
   */
  ratio?: number | null;
  /** 小习惯类型（仅 kind=habit） */
  habit_kind?: Extract<HabitKind, 'build' | 'break'> | null;
  /** 小习惯未设周期目标，无法作为门槛 */
  ineligible?: boolean;
  /** 验收所属道路节点标题（仅 kind=life_road_acceptance） */
  owner_title?: string | null;
};

/** 可绑定实体类条件（不含净资产 / 开放时间） */
export function isWishBoardEntityBindKind(
  kind: WishBoardRedeemConditionKind,
): boolean {
  return (
    kind === 'project' ||
    kind === 'task' ||
    kind === 'todo' ||
    kind === 'habit' ||
    kind === 'life_road_node' ||
    kind === 'life_road_acceptance'
  );
}

/**
 * 绑定目标已删除（或开放时间串无效）→ 条件作废，不拦截兑换。
 * 净资产「missing」表示当前值未取到，仍应拦截，不算作废。
 */
export function isVoidedMissingWishBind(
  check: Pick<WishBoardRedeemConditionCheck, 'kind' | 'missing'>,
): boolean {
  if (!check.missing) return false;
  if (check.kind === 'net_worth') return false;
  if (check.kind === 'available_from') return true;
  return isWishBoardEntityBindKind(check.kind);
}

/** 从条件中剪掉已作废的绑定 ID / 无效开放时间 */
export function pruneVoidedMissingWishBinds(
  conditions: WishBoardRedeemConditions,
  checks: ReadonlyArray<Pick<WishBoardRedeemConditionCheck, 'kind' | 'id' | 'missing'>>,
): WishBoardRedeemConditions {
  const drop = (kind: WishBoardRedeemConditionKind, id: string): boolean =>
    checks.some(
      c => c.kind === kind && c.id === id && isVoidedMissingWishBind(c),
    );
  const clearAvailable = checks.some(
    c => c.kind === 'available_from' && isVoidedMissingWishBind(c),
  );
  return {
    project_ids: conditions.project_ids.filter(id => !drop('project', id)),
    task_ids: conditions.task_ids.filter(id => !drop('task', id)),
    todo_ids: conditions.todo_ids.filter(id => !drop('todo', id)),
    habit_ids: conditions.habit_ids.filter(id => !drop('habit', id)),
    life_road_node_ids: conditions.life_road_node_ids.filter(
      id => !drop('life_road_node', id),
    ),
    life_road_acceptance_ids: conditions.life_road_acceptance_ids.filter(
      id => !drop('life_road_acceptance', id),
    ),
    min_net_worth: conditions.min_net_worth,
    available_from: clearAvailable ? null : conditions.available_from,
  };
}

/** 按仍存在的实体 ID 集合剪枝（表单保存用） */
export function pruneWishBoardRedeemConditionsByExistingIds(
  conditions: WishBoardRedeemConditions,
  existing: {
    projectIds?: ReadonlySet<string>;
    taskIds?: ReadonlySet<string>;
    habitIds?: ReadonlySet<string>;
    lifeRoadNodeIds?: ReadonlySet<string>;
    lifeRoadAcceptanceIds?: ReadonlySet<string>;
  },
): WishBoardRedeemConditions {
  const keep = (ids: string[], set?: ReadonlySet<string>) =>
    set ? ids.filter(id => set.has(id)) : ids;
  return {
    project_ids: keep(conditions.project_ids, existing.projectIds),
    task_ids: keep(conditions.task_ids, existing.taskIds),
    todo_ids: keep(conditions.todo_ids, existing.taskIds),
    habit_ids: keep(conditions.habit_ids, existing.habitIds),
    life_road_node_ids: keep(conditions.life_road_node_ids, existing.lifeRoadNodeIds),
    life_road_acceptance_ids: keep(
      conditions.life_road_acceptance_ids,
      existing.lifeRoadAcceptanceIds,
    ),
    min_net_worth: conditions.min_net_worth,
    available_from: conditions.available_from,
  };
}

export function wishBoardRedeemConditionsEqual(
  a: WishBoardRedeemConditions,
  b: WishBoardRedeemConditions,
): boolean {
  const sameIds = (x: string[], y: string[]) =>
    x.length === y.length && x.every((id, i) => id === y[i]);
  return (
    sameIds(a.project_ids, b.project_ids) &&
    sameIds(a.task_ids, b.task_ids) &&
    sameIds(a.todo_ids, b.todo_ids) &&
    sameIds(a.habit_ids, b.habit_ids) &&
    sameIds(a.life_road_node_ids, b.life_road_node_ids) &&
    sameIds(a.life_road_acceptance_ids, b.life_road_acceptance_ids) &&
    a.min_net_worth === b.min_net_worth &&
    a.available_from === b.available_from
  );
}

function parseExtraObject(extraData: string | null | undefined): Record<string, unknown> {
  if (!extraData?.trim()) return {};
  try {
    const parsed = JSON.parse(extraData) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    /* ignore */
  }
  return {};
}

function normalizeIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (trimmed && !out.includes(trimmed)) out.push(trimmed);
  }
  return out;
}

export function normalizeMinNetWorth(raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim().replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  return n;
}

/** 列表 / 标签统一文案 */
export const WISH_REDEEM_DEFERRED_LABEL = '暂不开放';

/** 是否为「暂不开放兑换」搁置哨兵 */
export function isAvailableFromDeferred(raw: string | null | undefined): boolean {
  return String(raw ?? '').trim().toLowerCase() === AVAILABLE_FROM_DEFERRED;
}

/** 解析开放兑换时间：`YYYY-MM-DD HH:mm:00` / `deferred`；无效则 null */
export function normalizeAvailableFrom(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const text = String(raw).trim();
  if (!text) return null;
  if (text.toLowerCase() === AVAILABLE_FROM_DEFERRED) return AVAILABLE_FROM_DEFERRED;

  const match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (match) {
    const y = Number(match[1]);
    const mo = Number(match[2]);
    const d = Number(match[3]);
    const hh = match[4] != null ? Number(match[4]) : 0;
    const mm = match[5] != null ? Number(match[5]) : 0;
    if (
      !Number.isFinite(y) ||
      !Number.isFinite(mo) ||
      !Number.isFinite(d) ||
      mo < 1 ||
      mo > 12 ||
      d < 1 ||
      d > 31 ||
      hh < 0 ||
      hh > 23 ||
      mm < 0 ||
      mm > 59
    ) {
      return null;
    }
    return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatAvailableFromDate(parsed);
}

export function formatAvailableFromDate(date: Date): string {
  const y = date.getFullYear();
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${mo}-${d} ${hh}:${mm}:00`;
}

/** 将规范/兼容字符串解析为本地 Date；无效返回 null */
export function parseAvailableFromDate(raw: string | null | undefined): Date | null {
  const normalized = normalizeAvailableFrom(raw);
  if (!normalized) return null;
  const m = normalized.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  const date = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6]),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatAvailableFromLabel(raw: string | null | undefined): string {
  if (isAvailableFromDeferred(raw)) return '暂不开放兑换';
  const date = parseAvailableFromDate(raw);
  if (!date) return '未设置';
  const y = date.getFullYear();
  const mo = date.getMonth() + 1;
  const d = date.getDate();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}年${mo}月${d}日 ${hh}:${mm}`;
}

/** 条件行标题：暂不开放 / 自某时起开放兑换 */
export function formatAvailableFromConditionTitle(
  raw: string | null | undefined,
): string {
  if (isAvailableFromDeferred(raw)) return '暂不开放兑换';
  return `自 ${formatAvailableFromLabel(raw)} 起开放兑换`;
}

/** 未满足时的提示文案 */
export function formatAvailableFromPendingMessage(
  raw: string | null | undefined,
): string {
  if (isAvailableFromDeferred(raw)) return '暂不开放兑换';
  return `尚未到开放兑换时间（自 ${formatAvailableFromLabel(raw)} 起）`;
}

/** 当前本地时间是否已到达开放兑换时刻（deferred 恒为未满足） */
export function isAvailableFromMet(
  availableFrom: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (availableFrom == null || availableFrom === '') return true;
  if (isAvailableFromDeferred(availableFrom)) return false;
  const date = parseAvailableFromDate(availableFrom);
  if (!date) return false;
  return now.getTime() >= date.getTime();
}

export function emptyWishBoardRedeemConditions(): WishBoardRedeemConditions {
  return {
    project_ids: [],
    task_ids: [],
    todo_ids: [],
    habit_ids: [],
    life_road_node_ids: [],
    life_road_acceptance_ids: [],
    min_net_worth: null,
    available_from: null,
  };
}

export function parseWishBoardRedeemConditions(
  extraData: string | null | undefined,
): WishBoardRedeemConditions {
  const base = parseExtraObject(extraData);
  const raw = base[REDEEM_CONDITIONS_KEY];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return emptyWishBoardRedeemConditions();
  }
  const obj = raw as Record<string, unknown>;
  return {
    project_ids: normalizeIdList(obj.project_ids),
    task_ids: normalizeIdList(obj.task_ids),
    todo_ids: normalizeIdList(obj.todo_ids),
    habit_ids: normalizeIdList(obj.habit_ids),
    life_road_node_ids: normalizeIdList(obj.life_road_node_ids),
    life_road_acceptance_ids: normalizeIdList(obj.life_road_acceptance_ids),
    min_net_worth: normalizeMinNetWorth(obj.min_net_worth),
    available_from: normalizeAvailableFrom(obj.available_from),
  };
}

/** 从 extra_data 判断心愿是否搁置兑换（列表特殊标记用） */
export function isWishBoardItemRedeemDeferred(
  extraData: string | null | undefined,
): boolean {
  return isAvailableFromDeferred(
    parseWishBoardRedeemConditions(extraData).available_from,
  );
}

export function mergeWishBoardRedeemConditions(
  extraData: string | null | undefined,
  conditions: WishBoardRedeemConditions | WishBoardRedeemConditionsInput | null | undefined,
): string | null {
  const base = parseExtraObject(extraData);
  const next = conditions
    ? {
        project_ids: normalizeIdList(conditions.project_ids),
        task_ids: normalizeIdList(conditions.task_ids),
        todo_ids: normalizeIdList(conditions.todo_ids),
        habit_ids: normalizeIdList(conditions.habit_ids),
        life_road_node_ids: normalizeIdList(conditions.life_road_node_ids),
        life_road_acceptance_ids: normalizeIdList(conditions.life_road_acceptance_ids),
        min_net_worth: normalizeMinNetWorth(conditions.min_net_worth),
        available_from: normalizeAvailableFrom(conditions.available_from),
      }
    : emptyWishBoardRedeemConditions();

  if (
    next.project_ids.length === 0 &&
    next.task_ids.length === 0 &&
    next.todo_ids.length === 0 &&
    next.habit_ids.length === 0 &&
    next.life_road_node_ids.length === 0 &&
    next.life_road_acceptance_ids.length === 0 &&
    next.min_net_worth == null &&
    next.available_from == null
  ) {
    delete base[REDEEM_CONDITIONS_KEY];
  } else {
    const payload: Record<string, unknown> = {
      project_ids: next.project_ids,
      task_ids: next.task_ids,
      todo_ids: next.todo_ids,
      habit_ids: next.habit_ids,
      life_road_node_ids: next.life_road_node_ids,
      life_road_acceptance_ids: next.life_road_acceptance_ids,
    };
    if (next.min_net_worth != null) payload.min_net_worth = next.min_net_worth;
    if (next.available_from != null) payload.available_from = next.available_from;
    base[REDEEM_CONDITIONS_KEY] = payload;
  }

  if (Object.keys(base).length === 0) return null;
  return JSON.stringify(base);
}

export function countWishBoardRedeemConditions(conditions: WishBoardRedeemConditions): number {
  return (
    conditions.project_ids.length +
    conditions.task_ids.length +
    conditions.todo_ids.length +
    conditions.habit_ids.length +
    conditions.life_road_node_ids.length +
    conditions.life_road_acceptance_ids.length +
    (conditions.min_net_worth != null ? 1 : 0) +
    (conditions.available_from != null ? 1 : 0)
  );
}

/** 养成须有预期目标，戒除须有连续天数；周期配额不可绑 */
export function isHabitEligibleForWishRedeem(habit: Pick<HabitRow, 'extra_data'>): boolean {
  const kind = parseHabitKind(habit.extra_data);
  if (kind === 'build') return parseBuildHabitExpectedGoal(habit.extra_data) != null;
  if (kind === 'break') return parseHabitConsecutiveTargetDays(habit.extra_data) != null;
  return false;
}

/** 养成：预期目标 completedAt；戒除：连续挑战 completedAt */
export function isHabitWishRedeemConditionMet(habit: Pick<HabitRow, 'extra_data'>): boolean {
  const kind = parseHabitKind(habit.extra_data);
  if (kind === 'build') return isBuildHabitSucceeded(habit.extra_data);
  if (kind === 'break') return isBreakHabitSucceeded(habit.extra_data);
  return false;
}

export function wishHabitKindForRedeem(
  habit: Pick<HabitRow, 'extra_data'> | null | undefined,
): Extract<HabitKind, 'build' | 'break'> | null {
  if (!habit) return null;
  const kind = parseHabitKind(habit.extra_data);
  if (kind === 'build' || kind === 'break') return kind;
  return null;
}

/** 详情 / 缺口 / 列表副文案：按 kind 写清口径，禁止「完成小习惯」统称 */
export function formatWishHabitConditionMeta(check: WishBoardRedeemConditionCheck): string {
  if (check.kind !== 'habit') return '';
  if (check.missing) return '关联已失效，不再作为门槛';
  if (check.ineligible) return '未设周期目标，无法作为兑换门槛';
  if (check.habit_kind === 'break') {
    return check.done ? '连续挑战已完成' : '连续挑战尚未完成';
  }
  return check.done ? '养成目标已达成' : '养成目标尚未达成';
}

export function formatWishHabitPickerSubtitle(habit: Pick<HabitRow, 'extra_data'>): string {
  const kind = parseHabitKind(habit.extra_data);
  if (kind === 'task') return '周期配额 · 不可作为门槛';
  if (!isHabitEligibleForWishRedeem(habit)) {
    return kind === 'break' ? '戒除 · 未设连续挑战目标' : '养成 · 未设周期目标';
  }
  if (kind === 'break') {
    return isHabitWishRedeemConditionMet(habit) ? '戒除 · 连续挑战已完成' : '戒除 · 须连续挑战达成';
  }
  return isHabitWishRedeemConditionMet(habit) ? '养成 · 目标已达成' : '养成 · 须周期目标达成';
}

export function hasWishBoardRedeemConditions(conditions: WishBoardRedeemConditions): boolean {
  return countWishBoardRedeemConditions(conditions) > 0;
}

export function isProjectRedeemConditionMet(
  project: Pick<ProjectRow, 'status'> | null | undefined,
): boolean {
  if (!project) return false;
  return (
    project.status === 'done' ||
    project.status === 'cancelled' ||
    project.status === 'completed' ||
    project.status === 'archived'
  );
}

export function isTaskRedeemConditionMet(task: Pick<TaskRow, 'status'> | null | undefined): boolean {
  return task?.status === 'done';
}

export function isLifeRoadNodeRedeemConditionMet(
  status: string | null | undefined,
): boolean {
  return status === 'arrived';
}

export function isLifeRoadAcceptanceRedeemConditionMet(
  done: boolean | null | undefined,
): boolean {
  return Boolean(done);
}

/** 供选择器过滤：归属项目的任务（含任意层级子任务）vs 独立待办 */
export function isProjectBoundTask(task: Pick<TaskRow, 'project_id' | 'parent_task_id'>): boolean {
  return Boolean(task.project_id);
}

export function isTodoBoundTask(task: Pick<TaskRow, 'project_id' | 'parent_task_id'>): boolean {
  return isStandaloneTodoTask(task);
}

export function formatWishBoardRedeemConditionsSummary(
  conditions: WishBoardRedeemConditions,
  lookups?: {
    projectsById?: Map<string, { name: string }>;
    tasksById?: Map<string, { title: string }>;
    habitsById?: Map<string, { name: string }>;
    lifeRoadNodesById?: Map<string, { title: string }>;
    lifeRoadAcceptancesById?: Map<string, { text: string }>;
  },
): string | null {
  if (!hasWishBoardRedeemConditions(conditions)) return null;
  const parts: string[] = [];
  if (conditions.available_from != null) {
    parts.push(
      isAvailableFromDeferred(conditions.available_from)
        ? '暂不开放兑换'
        : `自 ${formatAvailableFromLabel(conditions.available_from)} 起开放`,
    );
  }
  if (conditions.min_net_worth != null) {
    parts.push(`净资产 ≥ ${formatSignedMoneyTrunc2(conditions.min_net_worth)}`);
  }
  if (conditions.project_ids.length > 0) {
    parts.push(`${conditions.project_ids.length} 个项目`);
  }
  if (conditions.task_ids.length > 0) {
    parts.push(`${conditions.task_ids.length} 个任务`);
  }
  if (conditions.todo_ids.length > 0) {
    parts.push(`${conditions.todo_ids.length} 个待办`);
  }
  if (conditions.habit_ids.length > 0) {
    parts.push(`${conditions.habit_ids.length} 个小习惯`);
  }
  if (conditions.life_road_node_ids.length > 0) {
    parts.push(`${conditions.life_road_node_ids.length} 个道路节点`);
  }
  if (conditions.life_road_acceptance_ids.length > 0) {
    parts.push(`${conditions.life_road_acceptance_ids.length} 条道路验收`);
  }
  const countLabel = parts.join(' · ');
  if (!lookups) return `另需：${countLabel}`;

  const names: string[] = [];
  if (conditions.available_from != null) {
    names.push(
      isAvailableFromDeferred(conditions.available_from)
        ? '暂不开放兑换'
        : `自 ${formatAvailableFromLabel(conditions.available_from)} 起开放`,
    );
  }
  if (conditions.min_net_worth != null) {
    names.push(`净资产 ≥ ${formatSignedMoneyTrunc2(conditions.min_net_worth)}`);
  }
  for (const id of conditions.project_ids) {
    const name = lookups.projectsById?.get(id)?.name?.trim();
    if (name) names.push(name);
  }
  for (const id of [...conditions.task_ids, ...conditions.todo_ids]) {
    const title = lookups.tasksById?.get(id)?.title?.trim();
    if (title) names.push(title);
  }
  for (const id of conditions.habit_ids) {
    const name = lookups.habitsById?.get(id)?.name?.trim();
    if (name) names.push(name);
  }
  for (const id of conditions.life_road_node_ids) {
    const title = lookups.lifeRoadNodesById?.get(id)?.title?.trim();
    if (title) names.push(title);
  }
  for (const id of conditions.life_road_acceptance_ids) {
    const text = lookups.lifeRoadAcceptancesById?.get(id)?.text?.trim();
    if (text) names.push(text);
  }
  if (names.length === 0) return `另需：${countLabel}`;
  if (names.length <= 2) return `另需：${names.join('、')}`;
  return `另需：${names.slice(0, 2).join('、')} 等 ${names.length} 项`;
}
