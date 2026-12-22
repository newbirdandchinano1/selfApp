/**
 * wish-board 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/wish-board'`；域内禁止经本 index 互引。
 */

export type {
  WishBoardItemStatus,
  WishBoardWishType,
  PointsWalletRow,
  WishBoardItemRow,
  PointsLedgerRow,
  WishRedeemRecord,
  WishBoardRedeemConditionsInput,
  CreateWishBoardItemInput,
  UpdateWishBoardItemInput,
} from './wish-board.types';

export {
  createWishBoardItemId,
  listWishBoardItems,
  listWishRedeemRecords,
  deleteWishRedeemRecord,
  getWishBoardItemById,
  createWishBoardItem,
  updateWishBoardItem,
  deleteWishBoardItem,
  redeemWishBoardItem,
  redeemPoints,
} from './wish-board';

export type {
  WishBoardRedeemConditions,
  WishBoardRedeemConditionKind,
  WishBoardRedeemConditionCheck,
  WishBoardRedeemEligibility,
} from './wish-board-redeem-conditions';
export {
  normalizeMinNetWorth,
  normalizeAvailableFrom,
  AVAILABLE_FROM_DEFERRED,
  WISH_REDEEM_DEFERRED_LABEL,
  formatAvailableFromDate,
  parseAvailableFromDate,
  formatAvailableFromLabel,
  formatAvailableFromConditionTitle,
  formatAvailableFromPendingMessage,
  isAvailableFromDeferred,
  isWishBoardItemRedeemDeferred,
  isAvailableFromMet,
  emptyWishBoardRedeemConditions,
  parseWishBoardRedeemConditions,
  mergeWishBoardRedeemConditions,
  countWishBoardRedeemConditions,
  isWishBoardEntityBindKind,
  isVoidedMissingWishBind,
  pruneVoidedMissingWishBinds,
  pruneWishBoardRedeemConditionsByExistingIds,
  wishBoardRedeemConditionsEqual,
  isHabitEligibleForWishRedeem,
  isHabitWishRedeemConditionMet,
  wishHabitKindForRedeem,
  formatWishHabitConditionMeta,
  formatWishHabitPickerSubtitle,
  hasWishBoardRedeemConditions,
  isProjectRedeemConditionMet,
  isTaskRedeemConditionMet,
  evaluateWishBoardRedeemEligibilitySync,
  loadWishBoardCurrentNetWorth,
  evaluateWishBoardRedeemEligibility,
  assertWishBoardRedeemEligible,
  isProjectBoundTask,
  isTodoBoundTask,
  formatWishBoardRedeemConditionsSummary,
} from './wish-board-redeem-conditions';
