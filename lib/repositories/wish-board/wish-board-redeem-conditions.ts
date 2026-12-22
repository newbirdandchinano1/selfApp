/**
 * 心愿兑换条件兼容门面（3.C.6）。
 * 实现已拆到 wish-board-redeem-conditions-{parse,evaluate}。
 * 调用方继续 `from '.../wish-board-redeem-conditions'`。
 */
export type {
  WishBoardRedeemConditions,
  WishBoardRedeemConditionKind,
  WishBoardRedeemConditionCheck,
} from './wish-board-redeem-conditions-parse';
export {
  NET_WORTH_CHECK_ID,
  AVAILABLE_FROM_CHECK_ID,
  AVAILABLE_FROM_DEFERRED,
  WISH_REDEEM_DEFERRED_LABEL,
  normalizeMinNetWorth,
  normalizeAvailableFrom,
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
  isLifeRoadNodeRedeemConditionMet,
  isLifeRoadAcceptanceRedeemConditionMet,
  isProjectBoundTask,
  isTodoBoundTask,
  formatWishBoardRedeemConditionsSummary,
} from './wish-board-redeem-conditions-parse';
export type { WishBoardRedeemEligibility } from './wish-board-redeem-conditions-evaluate';
export {
  evaluateWishBoardRedeemEligibilitySync,
  loadWishBoardCurrentNetWorth,
  evaluateWishBoardRedeemEligibility,
  assertWishBoardRedeemEligible,
  findLifeRoadAcceptanceAcrossNodes,
} from './wish-board-redeem-conditions-evaluate';
