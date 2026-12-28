/**
 * 心愿板域数据门面（1.G.7）。
 * 页 / 组件 / useWishBoardData 经此读写心愿、积分与兑换条件，不再直连 repository / profile-page-api。
 */
import { fetchProfileWishBoard } from '@/lib/profile-page-api';
import { getHabits } from '@/lib/repositories/habits/habit';
import { parseHabitKind } from '@/lib/repositories/habits/habit-kind';
import {
  deletePointsLedgerRecord,
  getPointsBalance,
  getPointsEarnedThisMonth,
} from '@/lib/repositories/points/points';
import { getLifeRoadNodes } from '@/lib/repositories/life-road';
import { getProjects } from '@/lib/repositories/projects/project';
import { buildTaskTreeFromRows, getTasks, type TaskTreeNode } from '@/lib/repositories/tasks/task';
import { getDefaultUser } from '@/lib/repositories/users/user';
import {
  createWishBoardItem,
  deleteWishBoardItem,
  getWishBoardItemById,
  listWishBoardItems,
  listWishRedeemRecords,
  redeemWishBoardItem,
  updateWishBoardItem,
} from '@/lib/repositories/wish-board/wish-board';
import {
  AVAILABLE_FROM_DEFERRED,
  WISH_REDEEM_DEFERRED_LABEL,
  emptyWishBoardRedeemConditions,
  evaluateWishBoardRedeemEligibilitySync,
  formatAvailableFromConditionTitle,
  formatAvailableFromDate,
  formatAvailableFromLabel,
  formatAvailableFromPendingMessage,
  formatWishBoardRedeemConditionsSummary,
  formatWishHabitConditionMeta,
  formatWishHabitPickerSubtitle,
  hasWishBoardRedeemConditions,
  isAvailableFromDeferred,
  isWishBoardItemRedeemDeferred,
  isHabitEligibleForWishRedeem,
  isVoidedMissingWishBind,
  isProjectBoundTask,
  isProjectRedeemConditionMet,
  isTaskRedeemConditionMet,
  isTodoBoundTask,
  loadWishBoardCurrentNetWorth,
  normalizeMinNetWorth,
  parseAvailableFromDate,
  parseWishBoardRedeemConditions,
  pruneVoidedMissingWishBinds,
  pruneWishBoardRedeemConditionsByExistingIds,
  wishBoardRedeemConditionsEqual,
  type WishBoardRedeemConditionCheck,
  type WishBoardRedeemConditionKind,
  type WishBoardRedeemConditions,
  type WishBoardRedeemEligibility,
} from '@/lib/repositories/wish-board/wish-board-redeem-conditions';

export type {
  TaskTreeNode,
  WishBoardRedeemConditionCheck,
  WishBoardRedeemConditionKind,
  WishBoardRedeemConditions,
  WishBoardRedeemEligibility,
};

export {
  AVAILABLE_FROM_DEFERRED,
  WISH_REDEEM_DEFERRED_LABEL,
  buildTaskTreeFromRows,
  createWishBoardItem,
  deleteWishBoardItem,
  emptyWishBoardRedeemConditions,
  evaluateWishBoardRedeemEligibilitySync,
  formatAvailableFromConditionTitle,
  formatAvailableFromDate,
  formatAvailableFromLabel,
  formatAvailableFromPendingMessage,
  formatWishBoardRedeemConditionsSummary,
  formatWishHabitConditionMeta,
  formatWishHabitPickerSubtitle,
  getPointsBalance,
  getPointsEarnedThisMonth,
  getWishBoardItemById,
  hasWishBoardRedeemConditions,
  isAvailableFromDeferred,
  isWishBoardItemRedeemDeferred,
  isHabitEligibleForWishRedeem,
  isVoidedMissingWishBind,
  isProjectBoundTask,
  isProjectRedeemConditionMet,
  isTaskRedeemConditionMet,
  isTodoBoundTask,
  listWishBoardItems,
  listWishRedeemRecords,
  loadWishBoardCurrentNetWorth,
  normalizeMinNetWorth,
  parseAvailableFromDate,
  parseHabitKind,
  parseWishBoardRedeemConditions,
  pruneVoidedMissingWishBinds,
  pruneWishBoardRedeemConditionsByExistingIds,
  wishBoardRedeemConditionsEqual,
  redeemWishBoardItem,
  updateWishBoardItem,
};

export {
  WISH_LINK_URL_MAX,
  formatWishBoardLinkLabel,
  mergeWishBoardLinkUrl,
  normalizeWishBoardLinkUrl,
  openWishBoardLink,
  parseWishBoardLinkUrl,
} from '@/lib/wish-board/wish-link';

export {
  computeWishBoardCompositeProgress,
} from '@/lib/wish-board/wish-board-composite-progress';
export type {
  WishBoardCompositeProgress,
  WishBoardProgressPart,
  WishBoardProgressPartKey,
} from '@/lib/wish-board/wish-board-composite-progress';

export async function loadProfileWishBoard(
  ...args: Parameters<typeof fetchProfileWishBoard>
) {
  return fetchProfileWishBoard(...args);
}

export async function loadWishBoardHabits(...args: Parameters<typeof getHabits>) {
  return getHabits(...args);
}

export async function loadWishBoardProjects(...args: Parameters<typeof getProjects>) {
  return getProjects(...args);
}

export async function loadWishBoardTasks(...args: Parameters<typeof getTasks>) {
  return getTasks(...args);
}

export async function loadWishBoardLifeRoadNodes(
  ...args: Parameters<typeof getLifeRoadNodes>
) {
  return getLifeRoadNodes(...args);
}

export async function loadWishBoardDefaultUser(
  ...args: Parameters<typeof getDefaultUser>
) {
  return getDefaultUser(...args);
}

export async function deleteWishBoardPointsLedgerRecord(
  ...args: Parameters<typeof deletePointsLedgerRecord>
) {
  return deletePointsLedgerRecord(...args);
}
