/**
 * 心愿兑换条件：道路节点 + 验收树（与项目任务树同构展示）。
 */
import {
  flattenAcceptanceItems,
  parseAcceptanceCriteria,
} from '@/lib/life-road/life-road-acceptance';
import {
  LIFE_ROAD_NODE_KIND_LABELS,
  type LifeRoadNodeKind,
} from '@/lib/life-road/life-road-node-model';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import type { RoadBindTreeNode } from '@/components/wish-board/wish-board-redeem-conditions-field/types';

function kindBadge(kind: LifeRoadNodeKind): string {
  return LIFE_ROAD_NODE_KIND_LABELS[kind] ?? '节点';
}

function acceptanceChildren(
  node: LifeRoadNodeRow,
): RoadBindTreeNode[] {
  const items = parseAcceptanceCriteria(node.extra_data);
  return flattenAcceptanceItems(items).map((it) => ({
    kind: 'acceptance' as const,
    id: it.id,
    title: it.text.trim() || '未命名验收',
    done: Boolean(it.done),
    badge: '验收',
    ownerTitle: node.title?.trim() || kindBadge(node.kind),
    children: [],
  }));
}

function nodeToTree(node: LifeRoadNodeRow, childNodes: RoadBindTreeNode[]): RoadBindTreeNode {
  return {
    kind: 'node',
    id: node.id,
    title: node.title?.trim() || '未命名节点',
    done: node.status === 'arrived',
    badge: kindBadge(node.kind),
    children: [...acceptanceChildren(node), ...childNodes],
  };
}

/** 按道路层级组树：多年/更远 → 年 → 季 → 月；节点下挂验收扁平行 */
export function buildWishBoardRoadBindTree(nodes: LifeRoadNodeRow[]): RoadBindTreeNode[] {
  const active = nodes.filter((n) => n.status !== 'dropped');
  const above = active
    .filter((n) => n.kind === 'multi' || n.kind === 'farther')
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
    .map((n) => nodeToTree(n, []));

  const years = [
    ...new Set(
      active
        .filter((n) => n.kind === 'year' || n.kind === 'quarter' || n.kind === 'month')
        .map((n) => n.calendar_year)
        .filter((y): y is number => typeof y === 'number'),
    ),
  ].sort((a, b) => b - a);

  const yearTrees: RoadBindTreeNode[] = [];
  for (const year of years) {
    const yearNode = active.find((n) => n.kind === 'year' && n.calendar_year === year);
    const quarterTrees: RoadBindTreeNode[] = [];
    for (const q of [1, 2, 3, 4] as const) {
      const quarterNode = active.find(
        (n) => n.kind === 'quarter' && n.calendar_year === year && n.quarter === q,
      );
      const monthTrees: RoadBindTreeNode[] = [];
      for (const m of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
        const monthNode = active.find(
          (n) => n.kind === 'month' && n.calendar_year === year && n.month === m,
        );
        if (monthNode) monthTrees.push(nodeToTree(monthNode, []));
      }
      if (quarterNode) {
        quarterTrees.push(nodeToTree(quarterNode, monthTrees));
      } else if (monthTrees.length > 0) {
        quarterTrees.push({
          kind: 'node',
          id: `slot-q-${year}-${q}`,
          title: `Q${q}`,
          done: false,
          badge: '季度',
          children: monthTrees,
        });
      }
    }
    if (yearNode) {
      yearTrees.push(nodeToTree(yearNode, quarterTrees));
    } else if (quarterTrees.length > 0) {
      yearTrees.push({
        kind: 'node',
        id: `slot-y-${year}`,
        title: `${year} 年`,
        done: false,
        badge: '今年',
        children: quarterTrees,
      });
    }
  }

  return [...above, ...yearTrees];
}

/** 节点 id → 其下全部验收 id（含嵌套扁平行） */
export function acceptanceIdsUnderNode(
  nodes: LifeRoadNodeRow[],
  nodeId: string,
): Set<string> {
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return new Set();
  return new Set(
    flattenAcceptanceItems(parseAcceptanceCriteria(node.extra_data)).map((it) => it.id),
  );
}

/** 验收 id → 所属节点 id */
export function ownerNodeIdForAcceptance(
  nodes: LifeRoadNodeRow[],
  acceptanceId: string,
): string | null {
  for (const node of nodes) {
    const items = parseAcceptanceCriteria(node.extra_data);
    if (flattenAcceptanceItems(items).some((it) => it.id === acceptanceId)) {
      return node.id;
    }
  }
  return null;
}
