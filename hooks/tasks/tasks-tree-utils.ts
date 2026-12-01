/**
 * 项目任务树纯工具（无 React）：按 id 更新节点，供任务页多子 Hook 共用。
 */
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';

export function updateTaskInProjectTree(
  treeMap: Record<string, TaskTreeNode[]>,
  taskId: string,
  updater: (node: TaskTreeNode) => TaskTreeNode,
): Record<string, TaskTreeNode[]> {
  const updateNodes = (nodes: TaskTreeNode[]): TaskTreeNode[] => {
    let changed = false;
    const next = nodes.map((n) => {
      if (n.id === taskId) {
        changed = true;
        return { ...updater(n), children: n.children };
      }
      if (n.children?.length) {
        const updatedChildren = updateNodes(n.children);
        if (updatedChildren !== n.children) {
          changed = true;
          return { ...n, children: updatedChildren };
        }
      }
      return n;
    });
    return changed ? next : nodes;
  };

  let anyChanged = false;
  const nextMap: Record<string, TaskTreeNode[]> = {};
  for (const [projectId, nodes] of Object.entries(treeMap)) {
    const nextNodes = updateNodes(nodes);
    if (nextNodes !== nodes) anyChanged = true;
    nextMap[projectId] = nextNodes;
  }
  return anyChanged ? nextMap : treeMap;
}
