/**
 * 道路节点抵达 / 验收勾选完成 → 积分发放与撤销。
 */
import {
  applyEntityPointsReward,
} from '@/lib/repositories/points/completion-points-grant';
import {
  flattenAcceptanceItems,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import type { LifeRoadNodeStatus } from '@/lib/life-road/life-road-node-model';
import { normalizeRewardPoints } from '@/lib/reward-points';

export async function applyLifeRoadNodeArrivalPointsReward(
  nodeId: string,
  direction: 'earn' | 'undo',
  opts?: { extraData?: string | null; forceUndo?: boolean },
): Promise<number> {
  return applyEntityPointsReward({
    refType: 'life_road_node',
    refId: nodeId,
    direction,
    extraData: opts?.extraData,
    forceUndo: opts?.forceUndo,
    earnReason: 'life_road_node_complete',
    undoReason: 'life_road_node_complete_undo',
  });
}

export async function applyLifeRoadAcceptancePointsReward(
  acceptanceId: string,
  direction: 'earn' | 'undo',
  points: number,
  opts?: { forceUndo?: boolean },
): Promise<number> {
  const configured = normalizeRewardPoints(points);
  if (configured === 0) return 0;
  return applyEntityPointsReward({
    refType: 'life_road_acceptance',
    refId: acceptanceId,
    direction,
    points: configured,
    forceUndo: opts?.forceUndo,
    earnReason: 'life_road_acceptance_complete',
    undoReason: 'life_road_acceptance_complete_undo',
  });
}

/**
 * 对比保存前后状态与验收勾选，发放 / 扣回积分。失败只打日志，不阻断保存。
 */
export async function syncLifeRoadPointsAfterSave(input: {
  nodeId: string;
  prevStatus: LifeRoadNodeStatus | null;
  nextStatus: LifeRoadNodeStatus;
  prevAcceptance: LifeRoadAcceptanceItem[];
  nextAcceptance: LifeRoadAcceptanceItem[];
  nextExtraData: string | null;
}): Promise<void> {
  const { nodeId, prevStatus, nextStatus, prevAcceptance, nextAcceptance, nextExtraData } =
    input;

  try {
    if (prevStatus !== 'arrived' && nextStatus === 'arrived') {
      await applyLifeRoadNodeArrivalPointsReward(nodeId, 'earn', {
        extraData: nextExtraData,
      });
    } else if (prevStatus === 'arrived' && nextStatus !== 'arrived') {
      await applyLifeRoadNodeArrivalPointsReward(nodeId, 'undo', {
        extraData: nextExtraData,
        forceUndo: true,
      });
    }
  } catch (e) {
    if (__DEV__) console.warn('[life-road-points] node arrival', nodeId, e);
  }

  const prevMap = new Map(
    flattenAcceptanceItems(prevAcceptance).map((it) => [it.id, it]),
  );
  const nextMap = new Map(
    flattenAcceptanceItems(nextAcceptance).map((it) => [it.id, it]),
  );

  for (const [id, next] of nextMap) {
    const prev = prevMap.get(id);
    const wasDone = Boolean(prev?.done);
    const nowDone = Boolean(next.done);
    const points = normalizeRewardPoints(next.reward_points ?? prev?.reward_points);
    if (points === 0) continue;
    try {
      if (!wasDone && nowDone) {
        await applyLifeRoadAcceptancePointsReward(id, 'earn', points);
      } else if (wasDone && !nowDone) {
        await applyLifeRoadAcceptancePointsReward(id, 'undo', points, {
          forceUndo: true,
        });
      }
    } catch (e) {
      if (__DEV__) console.warn('[life-road-points] acceptance', id, e);
    }
  }

  // 删除已完成且带分的验收项：扣回
  for (const [id, prev] of prevMap) {
    if (nextMap.has(id)) continue;
    if (!prev.done) continue;
    const points = normalizeRewardPoints(prev.reward_points);
    if (points === 0) continue;
    try {
      await applyLifeRoadAcceptancePointsReward(id, 'undo', points, {
        forceUndo: true,
      });
    } catch (e) {
      if (__DEV__) console.warn('[life-road-points] acceptance delete', id, e);
    }
  }
}
