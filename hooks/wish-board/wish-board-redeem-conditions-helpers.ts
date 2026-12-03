import {
  isTaskRedeemConditionMet,
  type TaskTreeNode,
  type WishBoardRedeemConditions,
} from '@/hooks/wish-board/wish-board-entity-writes';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { DraftBind } from '@/components/wish-board/wish-board-redeem-conditions-field/types';

export function defaultAvailableFromDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function countTaskProgress(tasks: TaskRow[], projectId: string): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const t of tasks) {
    if (t.project_id !== projectId || t.status === 'cancelled') continue;
    total += 1;
    if (t.status === 'done') done += 1;
  }
  return { done, total };
}

export function emptyDraft(): DraftBind {
  return {
    projectIds: [],
    taskIds: [],
    todoIds: [],
    habitIds: [],
    lifeRoadNodeIds: [],
    lifeRoadAcceptanceIds: [],
  };
}

export function draftFromValue(
  value: WishBoardRedeemConditions,
  tasksByProjectId?: Map<string, TaskRow[]>,
): DraftBind {
  const projectIds = [...value.project_ids];
  let taskIds = [...value.task_ids];
  // 项目与旗下任务互斥：若同时存在，保留项目、清掉其下任务
  if (tasksByProjectId && projectIds.length > 0) {
    const covered = new Set<string>();
    for (const pid of projectIds) {
      for (const t of tasksByProjectId.get(pid) ?? []) covered.add(t.id);
    }
    if (covered.size > 0) taskIds = taskIds.filter(id => !covered.has(id));
  }
  return {
    projectIds,
    taskIds,
    todoIds: [...value.todo_ids],
    habitIds: [...(value.habit_ids ?? [])],
    lifeRoadNodeIds: [...(value.life_road_node_ids ?? [])],
    lifeRoadAcceptanceIds: [...(value.life_road_acceptance_ids ?? [])],
  };
}

export function draftCount(draft: DraftBind): number {
  return (
    draft.projectIds.length +
    draft.taskIds.length +
    draft.todoIds.length +
    draft.habitIds.length +
    draft.lifeRoadNodeIds.length +
    draft.lifeRoadAcceptanceIds.length
  );
}

export function toggleId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter(x => x !== id) : [...list, id];
}

/** 任务节点是否应出现在选择树中：未完成，或已在草稿里（便于取消已完成绑定） */
export function shouldShowTaskNode(node: TaskTreeNode, selectedTaskIds: Set<string>): boolean {
  if (selectedTaskIds.has(node.id)) return true;
  if (!isTaskRedeemConditionMet(node)) return true;
  return node.children.some(child => shouldShowTaskNode(child, selectedTaskIds));
}

export function filterVisibleTaskTree(
  nodes: TaskTreeNode[],
  selectedTaskIds: Set<string>,
): TaskTreeNode[] {
  const out: TaskTreeNode[] = [];
  for (const node of nodes) {
    if (!shouldShowTaskNode(node, selectedTaskIds)) continue;
    out.push({
      ...node,
      children: filterVisibleTaskTree(node.children, selectedTaskIds),
    });
  }
  return out;
}

export function countSubtreeProgress(node: TaskTreeNode): { done: number; total: number } {
  let done = 0;
  let total = 0;
  const walk = (list: TaskTreeNode[]) => {
    for (const child of list) {
      if (child.status === 'cancelled') continue;
      total += 1;
      if (child.status === 'done') done += 1;
      if (child.children.length > 0) walk(child.children);
    }
  };
  walk(node.children);
  return { done, total };
}

