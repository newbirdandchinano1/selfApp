/**
 * life-road 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/life-road'`；域内禁止经本 index 互引。
 */

export type {
  LifeRoadNodeRow,
  CreateLifeRoadNodeInput,
  UpdateLifeRoadNodeInput,
} from './life-road-node.types';
export {
  getLifeRoadNodesLocal,
  getLifeRoadNodeById,
  getLifeRoadNodes,
  getMonthGoalsLocal,
  createLifeRoadNode,
  updateLifeRoadNode,
  deleteLifeRoadNode,
  resolveMonthParentId,
} from './life-road-node';

export {
  applyLifeRoadNodeArrivalPointsReward,
  applyLifeRoadAcceptancePointsReward,
  syncLifeRoadPointsAfterSave,
} from './life-road-points-grant';

export type {
  LifeDirectionRow,
  UpsertLifeDirectionInput,
  UpdateLifeDirectionInput,
} from './life-direction.types';
export {
  getLifeDirectionLocal,
  getLifeDirectionById,
  getLifeDirection,
  upsertLifeDirection,
  updateLifeDirection,
  deleteLifeDirection,
} from './life-direction';

export type {
  LifeBetRow,
  CreateLifeBetInput,
  UpdateLifeBetInput,
} from './life-bet.types';
export {
  getLifeBetsLocal,
  getLifeBetById,
  getLifeBets,
  countActiveYearBetsLocal,
  createLifeBet,
  updateLifeBet,
  deleteLifeBet,
} from './life-bet';
