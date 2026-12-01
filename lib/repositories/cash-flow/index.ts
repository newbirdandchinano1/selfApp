/**
 * cash-flow 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/cash-flow'`；域内禁止经本 index 互引。
 */

export type {
  CashFlowQuadrant,
  Quadrant,
  CashFlowExpenseBucket,
  IncomeItem,
  HoldingExtra,
  Holding,
  ExpenseFlowLine,
  CashFlowState,
  CashFlowProfileRow,
  CashFlowIncomeRow,
  CashFlowHoldingRow,
  CashFlowExpenseLineRow,
} from './cash-flow.types';

export { CASH_FLOW_EMPTY_STATE, CASH_FLOW_INITIAL_STATE } from './cash-flow.defaults';

export {
  CASH_FLOW_PROFILE_ID,
  ensureCashFlowProfileRow,
  loadCashFlowState,
  persistCashFlowState,
  newCashFlowIncomeId,
  newCashFlowHoldingId,
  newExpenseFlowLineId,
} from './cash-flow';
