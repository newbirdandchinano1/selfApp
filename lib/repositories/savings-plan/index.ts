/**
 * savings-plan 域公共出口（3.C.7）。
 * 业务层优先 `from '@/lib/repositories/savings-plan'`；
 * 兼容既有深路径；域内禁止经本 index 互引。
 */

export type {
  SavingsPlanRow,
  CreateSavingsPlanInput,
  UpdateSavingsPlanInput,
} from './savings-plan.types';
export type {
  SavingsPlanDepositRow,
  CreateSavingsPlanDepositInput,
} from './savings-plan-deposit.types';

export {
  SAVINGS_PLAN_MAX_TARGET_AMOUNT,
  createSavingsPlan,
  getSavingsPlanById,
  getSavingsPlans,
  updateSavingsPlan,
  deleteSavingsPlan,
} from './savings-plan';

export {
  getDepositSumForPlanId,
  createSavingsPlanDeposit,
  getTotalDepositsForActivePlans,
  getDepositSumsByActivePlanId,
} from './savings-plan-deposit';

export type { SavingsPlanExtraPayload, SavingsPlanPriorityKey } from './savings-plan-extra';
export {
  parseSavingsPlanExtra,
  serializeSavingsPlanExtra,
  mergeSavingsPlanExtra,
  getSavingsWishItemIdFromExtra,
  setSavingsWishItemIdInExtra,
  priorityLabel,
} from './savings-plan-extra';
