/**
 * 周目标引入任务互斥：父↔子孙不可同时挂同一周。
 */
import { parseLifeWeekKey } from '@/lib/life-road/project-road-link';

/** 树节点最小形状（避免依赖 tasks repo 内脏） */
export type WeekImportTaskNode = {
  id: string;
  extra_data?: string | null;
  children?: WeekImportTaskNode[] | null;
};

export type WeekTaskImportBlockReason =
  | 'already'
  | 'ancestor'
  | 'descendant'
  /** 整项目已挂本周，任务随项目走，不可再单独引入 */
  | 'project';

function isPinnedToWeek(
  task: { extra_data?: string | null },
  weekKey: string,
): boolean {
  return parseLifeWeekKey(task.extra_data) === weekKey;
}

function collectDescendantIds(node: WeekImportTaskNode): string[] {
  const ids: string[] = [];
  const walk = (n: WeekImportTaskNode) => {
    for (const c of n.children ?? []) {
      ids.push(c.id);
      walk(c);
    }
  };
  walk(node);
  return ids;
}

/** 在树中找节点，并返回不含自身的祖先 id 列表（根→父） */
export function findTaskNodeWithAncestors(
  tree: WeekImportTaskNode[],
  targetId: string,
): { node: WeekImportTaskNode; ancestorIds: string[] } | null {
  const path: WeekImportTaskNode[] = [];
  const dfs = (nodes: WeekImportTaskNode[]): WeekImportTaskNode | null => {
    for (const n of nodes) {
      path.push(n);
      if (n.id === targetId) return n;
      const hit = dfs(n.children ?? []);
      if (hit) return hit;
      path.pop();
    }
    return null;
  };
  const node = dfs(tree);
  if (!node) return null;
  return {
    node,
    ancestorIds: path.slice(0, -1).map((n) => n.id),
  };
}

function collectPinnedIdsInTree(
  tree: WeekImportTaskNode[],
  weekKey: string,
): Set<string> {
  const pinned = new Set<string>();
  const walk = (nodes: WeekImportTaskNode[]) => {
    for (const n of nodes) {
      if (isPinnedToWeek(n, weekKey)) pinned.add(n.id);
      walk(n.children ?? []);
    }
  };
  walk(tree);
  return pinned;
}

/** 本周引入互斥：已挂 / 祖先已挂 / 子孙已挂 / 整项目已挂 */
export function getWeekTaskImportBlockReason(
  task: WeekImportTaskNode,
  tree: WeekImportTaskNode[],
  weekKey: string,
  opts?: { projectPinnedToWeek?: boolean },
): WeekTaskImportBlockReason | null {
  const key = weekKey.trim();
  if (!key) return null;
  if (isPinnedToWeek(task, key)) return 'already';

  // 整项目已挂本周：旗下任务不可再单独引入（随项目）
  if (opts?.projectPinnedToWeek) return 'project';

  const found = findTaskNodeWithAncestors(tree, task.id);
  if (!found) return null;

  const pinned = collectPinnedIdsInTree(tree, key);
  for (const aid of found.ancestorIds) {
    if (pinned.has(aid)) return 'ancestor';
  }
  for (const did of collectDescendantIds(found.node)) {
    if (pinned.has(did)) return 'descendant';
  }
  return null;
}

export function weekTaskImportBlockMessage(
  reason: WeekTaskImportBlockReason,
): string {
  switch (reason) {
    case 'already':
      return '该任务已挂在本周';
    case 'ancestor':
      return '上层任务已挂本周，不能再引入子任务';
    case 'descendant':
      return '已有子任务挂在本周，请先移出子任务后再引入父任务';
    case 'project':
      return '项目已挂本周，旗下任务随项目走，无需再引入';
  }
}

export function weekTaskImportActionLabel(
  reason: WeekTaskImportBlockReason | null,
  availableLabel: string,
): string {
  if (reason === 'already') return '已挂';
  if (reason === 'project') return '随项目';
  if (reason === 'ancestor' || reason === 'descendant') return '互斥';
  return availableLabel;
}

/** 树中是否已有任务挂在指定周 */
export function treeHasTaskPinnedToWeek(
  tree: WeekImportTaskNode[],
  weekKey: string,
): boolean {
  const key = weekKey.trim();
  if (!key) return false;
  return collectPinnedIdsInTree(tree, key).size > 0;
}

export type WeekProjectImportBlockReason = 'already' | 'tasks';

/** 整项目引入互斥：已挂 / 旗下已有任务挂本周 */
export function getWeekProjectImportBlockReason(
  projectExtraData: string | null | undefined,
  tree: WeekImportTaskNode[],
  weekKey: string,
): WeekProjectImportBlockReason | null {
  const key = weekKey.trim();
  if (!key) return null;
  if (parseLifeWeekKey(projectExtraData) === key) return 'already';
  if (treeHasTaskPinnedToWeek(tree, key)) return 'tasks';
  return null;
}

export function weekProjectImportBlockMessage(
  reason: WeekProjectImportBlockReason,
): string {
  switch (reason) {
    case 'already':
      return '该项目已挂在本周';
    case 'tasks':
      return '旗下已有任务挂本周，请先移出后再整挂项目';
  }
}

export function weekProjectImportActionLabel(
  reason: WeekProjectImportBlockReason | null,
  availableLabel: string,
): string {
  if (reason === 'already') return '已挂';
  if (reason === 'tasks') return '有任务';
  return availableLabel;
}
