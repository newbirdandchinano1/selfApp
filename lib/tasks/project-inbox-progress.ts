/**
 * 收集箱 / 项目树完成度纯函数（8.B.2）。
 * 自包含、无 RN / 无 schedule 重依赖，供门禁与 hooks 共用。
 */
import {
  INBOX_PROJECT_CATEGORY_ID,
  isProjectInInboxCategory,
} from '@/lib/repositories/projects/constants';
import { normalizeProjectStatus } from '@/lib/repositories/projects/project.types';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import { isTaskTerminalStatus } from '@/lib/repositories/tasks/task.types';

/** 树节点最小形状（避免依赖 task-local → RN） */
export type InboxProgressTreeNode = {
  id: string;
  status: string;
  children?: InboxProgressTreeNode[];
};

type ScheduleMetaLite = {
  mode?: string;
  range?: { start?: string; end?: string };
};

function parseProjectScheduleLite(extraData: string | null | undefined): ScheduleMetaLite | null {
  if (!extraData) return null;
  try {
    const parsed = JSON.parse(extraData) as { schedule?: ScheduleMetaLite };
    return parsed?.schedule ?? null;
  } catch {
    return null;
  }
}

/** 与 scheduleDateToYmd 同口径的轻量截取：取前 10 位 YYYY-MM-DD */
function scheduleDateToYmdLite(value: string): string {
  const raw = String(value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return raw;
}

/** 递归：收纳、到期自动归档等需整棵树均完成或取消 */
export function areAllTasksInProjectTreeDone(nodes: InboxProgressTreeNode[]): boolean {
  for (const n of nodes) {
    if (n.status !== 'done' && n.status !== 'cancelled') return false;
    const ch = n.children;
    if (ch && ch.length > 0 && !areAllTasksInProjectTreeDone(ch)) return false;
  }
  return true;
}

/** 项目/父节点勾选：仅看叶子是否全部完成或取消 */
export function areAllLeafTasksInTreeDone(nodes: InboxProgressTreeNode[]): boolean {
  for (const n of nodes) {
    const ch = Array.isArray(n.children) ? n.children : [];
    if (ch.length === 0) {
      if (n.status !== 'done' && n.status !== 'cancelled') return false;
    } else if (!areAllLeafTasksInTreeDone(ch)) {
      return false;
    }
  }
  return true;
}

/** 项目列表卡片「进度」：递归统计任务树中全部任务（已取消视为完成） */
export function getProjectTreeTaskProgress(nodes: InboxProgressTreeNode[]): {
  total: number;
  done: number;
  ratio: number;
} {
  let total = 0;
  let done = 0;
  const walk = (list: InboxProgressTreeNode[]) => {
    for (const n of list) {
      total += 1;
      if (n.status === 'done' || n.status === 'cancelled') done += 1;
      const ch = Array.isArray(n.children) ? n.children : [];
      if (ch.length > 0) walk(ch);
    }
  };
  walk(nodes);
  return { total, done, ratio: total > 0 ? done / total : 0 };
}

/** 与项目列表卡片「进度」一致：任务树中全部任务均完成或取消 */
export function isProjectListProgressComplete(nodes: InboxProgressTreeNode[]): boolean {
  if (nodes.length === 0) return false;
  return areAllTasksInProjectTreeDone(nodes);
}

export function isTaskNodeDoneOrCancelled(node: InboxProgressTreeNode): boolean {
  return node.status === 'done' || node.status === 'cancelled';
}

/** 到期自动归入收集箱所依据的日期（区间取结束日，否则取项目 due_date） */
export function getProjectInboxAutoArchiveDueYmd(project: ProjectRow): string | null {
  const schedule = parseProjectScheduleLite(project.extra_data);
  if (schedule?.mode === 'time' && schedule.range?.start && schedule.range?.end) {
    return scheduleDateToYmdLite(schedule.range.end);
  }
  if (project.due_date?.trim()) return scheduleDateToYmdLite(project.due_date);
  return null;
}

/** 是否达到可询问归纳收集箱的完成度：有截止日期对齐列表进度，否则需整棵树完成 */
export function isProjectInboxProgressComplete(
  project: ProjectRow,
  nodes: InboxProgressTreeNode[],
): boolean {
  if (nodes.length === 0) return false;
  if (getProjectInboxAutoArchiveDueYmd(project)) return isProjectListProgressComplete(nodes);
  return areAllTasksInProjectTreeDone(nodes);
}

/**
 * 收集箱内已完成/已取消项目，若树中仍有未完结任务 → 应恢复待办并移出收集箱。
 * （reactivateInboxCompletedProjectsWithOpenTasks 的纯判定）
 */
export function shouldReactivateInboxCompletedProject(
  project: Pick<ProjectRow, 'status' | 'category_id'>,
  tree: InboxProgressTreeNode[],
): boolean {
  const status = normalizeProjectStatus(project.status);
  if (status !== 'done' && status !== 'cancelled') return false;
  if (!isProjectInInboxCategory(project.category_id)) return false;
  if (tree.length === 0) return false;
  return !areAllTasksInProjectTreeDone(tree);
}

export function pickFirstNonInboxProjectCategoryId(
  categories: Pick<ProjectCategoryRow, 'id'>[],
): string | null {
  const row = categories.find((c) => c.id !== INBOX_PROJECT_CATEGORY_ID);
  return row?.id ?? null;
}

/** 项目树中尚未完结（非 done/cancelled）的任务 */
export function collectIncompleteTasksFromProjectTree(
  nodes: InboxProgressTreeNode[],
): InboxProgressTreeNode[] {
  const out: InboxProgressTreeNode[] = [];
  const walk = (list: InboxProgressTreeNode[]) => {
    for (const n of list) {
      if (!isTaskTerminalStatus(n.status)) out.push(n);
      const ch = Array.isArray(n.children) ? n.children : [];
      if (ch.length > 0) walk(ch);
    }
  };
  walk(nodes);
  return out;
}
