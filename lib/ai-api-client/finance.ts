/**
 * Agent AI endpoints：财务 / finance
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';
import type {
  AiFinanceDashboardPayload,
  FinanceAnomalyHintsJson,
  FinanceBudgetSuggestJson,
  FinanceDailyWrapupJson,
  FinanceDailyWrapupPeriod,
  FinanceOneLinerAccountHint,
  FinanceOneLinerJson,
  FinanceParseCashFlowEntryJson,
  FinanceParseMultiFromImageJson,
  FinanceParseScheduledExpenseJson,
  FinanceParseTransferJson,
  FinanceSavingsGoalCoachJson,
  FinanceSimulateAdviceJson,
  FinanceSuggestCategoryJson,
} from '@/lib/assistant/ai-types';

export type { FinanceOneLinerAccountHint, FinanceOneLinerJson };

export async function aiFinanceParseOneLiner(body: {
  text: string;
  accounts?: FinanceOneLinerAccountHint[];
}): Promise<FinanceOneLinerJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/parse-one-liner`, { method: 'POST', body });
}

export async function aiFinanceParseOneLinerFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  accounts?: FinanceOneLinerAccountHint[];
}): Promise<FinanceOneLinerJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/parse-one-liner-from-image`, { method: 'POST', body });
}

export async function aiFinanceTxnComment(body: { summary_text: string }): Promise<{ comment: string }> {
  return agentAiRequest(`${AI_PREFIX}/finance/txn-comment`, { method: 'POST', body });
}

export async function aiFinanceBillSummaryAnalysis(body: { summary_text: string }): Promise<{ analysis: string }> {
  return agentAiRequest(`${AI_PREFIX}/finance/bill-summary-analysis`, { method: 'POST', body });
}

export async function aiFinanceDashboardAnalysis(body: {
  summary_text: string;
  past6_net_savings?: number[];
  past6_income?: number[];
}): Promise<AiFinanceDashboardPayload> {
  return agentAiRequest(`${AI_PREFIX}/finance/dashboard-analysis`, { method: 'POST', body });
}

export async function aiFinanceCashFlowAnalysis(body: { summary_text: string }): Promise<{ analysis: string }> {
  return agentAiRequest(`${AI_PREFIX}/finance/cash-flow-analysis`, { method: 'POST', body });
}

export async function aiFinanceBudgetSuggest(body: {
  summary_text: string;
  current_base_amount?: number | null;
}): Promise<FinanceBudgetSuggestJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/budget-suggest`, { method: 'POST', body });
}

export async function aiFinanceSavingsGoalCoach(body: {
  summary_text: string;
}): Promise<FinanceSavingsGoalCoachJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/savings-goal-coach`, { method: 'POST', body });
}

export async function aiFinanceSimulateAdvice(body: {
  summary_text: string;
}): Promise<FinanceSimulateAdviceJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/simulate-advice`, { method: 'POST', body });
}

export async function aiFinanceParseTransfer(body: {
  text: string;
  accounts?: FinanceOneLinerAccountHint[];
}): Promise<FinanceParseTransferJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/parse-transfer`, { method: 'POST', body });
}

export async function aiFinanceParseMultiFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  accounts?: FinanceOneLinerAccountHint[];
  max_items?: number;
}): Promise<FinanceParseMultiFromImageJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/parse-multi-from-image`, { method: 'POST', body });
}

export async function aiFinanceParseScheduledExpense(body: {
  text: string;
  accounts?: FinanceOneLinerAccountHint[];
  category_names?: string[];
}): Promise<FinanceParseScheduledExpenseJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/parse-scheduled-expense`, { method: 'POST', body });
}

export async function aiFinanceSuggestCategory(body: {
  summary_text: string;
  category_names: string[];
}): Promise<FinanceSuggestCategoryJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/suggest-category`, { method: 'POST', body });
}

export async function aiFinanceAnomalyHints(body: {
  summary_text: string;
  txn_ids?: string[];
}): Promise<FinanceAnomalyHintsJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/anomaly-hints`, { method: 'POST', body });
}

export async function aiFinanceDailyWrapup(body: {
  summary_text: string;
  period?: FinanceDailyWrapupPeriod;
}): Promise<FinanceDailyWrapupJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/daily-wrapup`, { method: 'POST', body });
}

export async function aiFinanceParseCashFlowEntry(body: {
  text: string;
  existing_names?: string[];
}): Promise<FinanceParseCashFlowEntryJson> {
  return agentAiRequest(`${AI_PREFIX}/finance/parse-cash-flow-entry`, { method: 'POST', body });
}
