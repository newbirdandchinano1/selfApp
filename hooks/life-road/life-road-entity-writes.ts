/**
 * 道路实体写/读门面（节点 CRUD、月父级解析）。
 * Screen / Hook 经此调用，不再直连 life-road repository。
 */
import {
  createLifeRoadNode,
  deleteLifeRoadNode,
  getLifeRoadNodeById,
  getLifeRoadNodes,
  resolveMonthParentId,
  updateLifeRoadNode,
} from '@/lib/repositories/life-road/life-road-node';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';

export async function loadLifeRoadNodes(
  ...args: Parameters<typeof getLifeRoadNodes>
): Promise<LifeRoadNodeRow[]> {
  return getLifeRoadNodes(...args);
}

export async function loadLifeRoadNodeById(
  ...args: Parameters<typeof getLifeRoadNodeById>
): Promise<LifeRoadNodeRow | null> {
  return getLifeRoadNodeById(...args);
}

/** 写月节点时解析应挂的季 parent_id（有则挂，无则 null） */
export async function resolveLifeRoadMonthParentId(
  ...args: Parameters<typeof resolveMonthParentId>
): Promise<string | null> {
  return resolveMonthParentId(...args);
}

export async function writeLifeRoadNodeCreate(
  ...args: Parameters<typeof createLifeRoadNode>
): Promise<Awaited<ReturnType<typeof createLifeRoadNode>>> {
  return createLifeRoadNode(...args);
}

export async function writeLifeRoadNodeUpdate(
  ...args: Parameters<typeof updateLifeRoadNode>
): Promise<Awaited<ReturnType<typeof updateLifeRoadNode>>> {
  return updateLifeRoadNode(...args);
}

export async function writeLifeRoadNodeDelete(
  id: string,
): Promise<Awaited<ReturnType<typeof deleteLifeRoadNode>>> {
  return deleteLifeRoadNode(id);
}
