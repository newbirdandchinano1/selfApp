/**
 * 财务 AI（3.D.2）。入口 + 域内提示词/后处理(normalize)；禁止业务层深路径直连。
 */
import * as aiApi from '@/lib/ai-api-client';
import { extractBillHappenedAtFromAiJson } from '@/lib/finance/finance-bill-happened-at';
import { mapApiError } from './shared';
import type {
  AiFinanceDashboardPayload,
  DailyIntakeTargetsEstimateJson,
  FinanceAnomalyHintItem,
  FinanceAnomalyHintsJson,
  FinanceBudgetSuggestJson,
  FinanceCashFlowEntryKind,
  FinanceCashFlowQuadrant,
  FinanceDailyWrapupJson,
  FinanceDailyWrapupPeriod,
  FinanceMultiItemJson,
  FinanceParseCashFlowEntryJson,
  FinanceParseMultiFromImageJson,
  FinanceParseScheduledExpenseJson,
  FinanceParseTransferJson,
  FinanceSavingsGoalAdjustKind,
  FinanceSavingsGoalAdjustOption,
  FinanceSavingsGoalCoachJson,
  FinanceScheduledRepeatHint,
  FinanceSimulateAdviceJson,
  FinanceSimulateRiskLevel,
  FinanceSuggestCategoryJson,
  FoodAdjustIntakeJson,
  FoodDailyWrapupJson,
  FoodIntakeCommentJson,
  FoodNutritionJson,
  FoodNutritionLabelJson,
  FoodNutritionSplitItem,
  FoodNutritionSplitJson,
  FoodSuggestNextMealDraft,
  FoodSuggestNextMealJson,
  FoodTextIntakeJson,
  FoodWeeklyInsightItem,
  FoodWeeklyInsightsJson,
  FoodWeightCommentJson,
  MemoAiSummaryItem,
  MemoCollectionInsightsJson,
  MemoConvertDraftJson,
  MemoConvertTarget,
  MemoDedupeHintsJson,
  MemoDraftFromImageJson,
  MemoDraftFromTextJson,
  MemoDraftStyle,
  MemoLinkSuggestJson,
  MemoReviewJson,
  MemoRewriteJson,
  MemoRewriteMode,
  MemoSuggestTagsJson,
  MemoSuggestedAction,
} from '@/lib/assistant/ai-types';

// --- 财务 ---

export type AnalyzeFinanceBillSummaryFromTextOptions = {
  summaryText: string;
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type AnalyzeFinanceBillSummaryFromTextResult =
  | { ok: true; analysis: string; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeFinanceBillSummaryFromText(
  options: AnalyzeFinanceBillSummaryFromTextOptions,
): Promise<AnalyzeFinanceBillSummaryFromTextResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  try {
    const { analysis } = await aiApi.aiFinanceBillSummaryAnalysis({ summary_text: text });
    return { ok: true, analysis, rawContent: JSON.stringify({ analysis }), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeCashFlowDashboardFromTextOptions = {
  summaryText: string;
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type AnalyzeCashFlowDashboardFromTextResult =
  | { ok: true; analysis: string; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeCashFlowDashboardFromText(
  options: AnalyzeCashFlowDashboardFromTextOptions,
): Promise<AnalyzeCashFlowDashboardFromTextResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  try {
    const { analysis } = await aiApi.aiFinanceCashFlowAnalysis({ summary_text: text });
    return { ok: true, analysis, rawContent: JSON.stringify({ analysis }), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeFinanceTxnCommentFromTextOptions = {
  summaryText: string;
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type AnalyzeFinanceTxnCommentFromTextResult =
  | { ok: true; comment: string; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeFinanceTxnCommentFromText(
  options: AnalyzeFinanceTxnCommentFromTextOptions,
): Promise<AnalyzeFinanceTxnCommentFromTextResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  try {
    const { comment } = await aiApi.aiFinanceTxnComment({ summary_text: text });
    return { ok: true, comment, rawContent: JSON.stringify({ comment }), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

function parseFinanceMoneyField(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return Math.round(raw * 100) / 100;
  if (typeof raw === 'string' && raw.trim()) {
    const n = Number(raw.trim().replace(/,/g, ''));
    if (Number.isFinite(n) && n >= 0) return Math.round(n * 100) / 100;
  }
  return null;
}

function clampFinanceText(raw: unknown, maxLen: number): string {
  const s = typeof raw === 'string' ? raw.trim() : raw != null ? String(raw).trim() : '';
  if (!s) return '';
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

export function normalizeFinanceBudgetSuggestPayload(raw: unknown): FinanceBudgetSuggestJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const amount = parseFinanceMoneyField(o.suggested_base_amount);
  const rationale = clampFinanceText(o.rationale_zh, 240);
  if (amount == null || !rationale) return null;
  const daily = parseFinanceMoneyField(o.daily_cap_hint);
  const tips: string[] = [];
  if (Array.isArray(o.cut_tips)) {
    for (const tip of o.cut_tips) {
      const t = clampFinanceText(tip, 60);
      if (t && !tips.includes(t)) tips.push(t);
      if (tips.length >= 5) break;
    }
  }
  return {
    suggested_base_amount: Math.min(amount, 9_999_999),
    rationale_zh: rationale,
    ...(daily != null ? { daily_cap_hint: daily } : {}),
    ...(tips.length ? { cut_tips: tips } : {}),
  };
}

export type AnalyzeFinanceBudgetSuggestOptions = {
  summaryText: string;
  currentBaseAmount?: number | null;
};

export type AnalyzeFinanceBudgetSuggestResult =
  | { ok: true; data: FinanceBudgetSuggestJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeFinanceBudgetSuggest(
  options: AnalyzeFinanceBudgetSuggestOptions,
): Promise<AnalyzeFinanceBudgetSuggestResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceBudgetSuggest({
      summary_text: text,
      current_base_amount: options.currentBaseAmount ?? null,
    });
    const data = normalizeFinanceBudgetSuggestPayload(raw);
    if (!data) return { ok: false, error: '预算建议无效', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

const SAVINGS_ADJUST_KINDS = new Set<FinanceSavingsGoalAdjustKind>([
  'extend_days',
  'lower_target',
  'raise_daily',
  'other',
]);

export function normalizeFinanceSavingsGoalCoachPayload(raw: unknown): FinanceSavingsGoalCoachJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  let feasible: boolean | null = null;
  if (typeof o.feasible === 'boolean') feasible = o.feasible;
  else if (typeof o.feasible === 'string') {
    const low = o.feasible.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', '可行'].includes(low)) feasible = true;
    else if (['false', '0', 'no', 'n', '不可行'].includes(low)) feasible = false;
  }
  const pace = clampFinanceText(o.pace_comment, 200);
  if (feasible == null || !pace) return null;
  const options: FinanceSavingsGoalAdjustOption[] = [];
  if (Array.isArray(o.adjust_options)) {
    for (const row of o.adjust_options) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const kindRaw = String(r.kind ?? '')
        .trim()
        .toLowerCase() as FinanceSavingsGoalAdjustKind;
      const kind = SAVINGS_ADJUST_KINDS.has(kindRaw) ? kindRaw : 'other';
      const label = clampFinanceText(r.label, 80);
      if (!label) continue;
      const item: FinanceSavingsGoalAdjustOption = { kind, label };
      if (typeof r.days === 'number' && Number.isFinite(r.days) && r.days > 0) {
        item.days = Math.round(r.days);
      }
      const amount = parseFinanceMoneyField(r.amount);
      if (amount != null) item.amount = amount;
      options.push(item);
      if (options.length >= 4) break;
    }
  }
  return {
    feasible,
    pace_comment: pace,
    ...(options.length ? { adjust_options: options } : {}),
  };
}

export type AnalyzeFinanceSavingsGoalCoachOptions = {
  summaryText: string;
};

export type AnalyzeFinanceSavingsGoalCoachResult =
  | { ok: true; data: FinanceSavingsGoalCoachJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeFinanceSavingsGoalCoach(
  options: AnalyzeFinanceSavingsGoalCoachOptions,
): Promise<AnalyzeFinanceSavingsGoalCoachResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceSavingsGoalCoach({ summary_text: text });
    const data = normalizeFinanceSavingsGoalCoachPayload(raw);
    if (!data) return { ok: false, error: '储蓄教练结果无效', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

const SIMULATE_RISK = new Set<FinanceSimulateRiskLevel>(['low', 'medium', 'high']);

export function normalizeFinanceSimulateAdvicePayload(raw: unknown): FinanceSimulateAdviceJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const advice = clampFinanceText(o.advice ?? o.analysis ?? o.comment, 240);
  if (!advice) return null;
  let risk: FinanceSimulateRiskLevel | null = null;
  if (typeof o.risk_level === 'string') {
    const low = o.risk_level.trim().toLowerCase() as FinanceSimulateRiskLevel;
    if (SIMULATE_RISK.has(low)) risk = low;
  }
  return {
    advice,
    ...(risk ? { risk_level: risk } : {}),
  };
}

export type AnalyzeFinanceSimulateAdviceOptions = {
  summaryText: string;
};

export type AnalyzeFinanceSimulateAdviceResult =
  | { ok: true; data: FinanceSimulateAdviceJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeFinanceSimulateAdvice(
  options: AnalyzeFinanceSimulateAdviceOptions,
): Promise<AnalyzeFinanceSimulateAdviceResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceSimulateAdvice({ summary_text: text });
    const data = normalizeFinanceSimulateAdvicePayload(raw);
    if (!data) return { ok: false, error: '模拟建议无效', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export function normalizeFinanceParseTransferPayload(raw: unknown): FinanceParseTransferJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const amount = parseFinanceMoneyField(o.amount);
  if (amount == null || amount <= 0) return null;
  const name = clampFinanceText(o.name || '转账', 40) || '转账';
  const fee = parseFinanceMoneyField(o.fee_amount);
  const from =
    typeof o.from_account_hint === 'string' && o.from_account_hint.trim()
      ? o.from_account_hint.trim()
      : null;
  const to =
    typeof o.to_account_hint === 'string' && o.to_account_hint.trim()
      ? o.to_account_hint.trim()
      : null;
  return {
    amount: Math.min(amount, 99_999_999.99),
    name,
    from_account_hint: from,
    to_account_hint: from && to && from === to ? null : to,
    fee_amount: fee != null && fee > 0 ? fee : null,
  };
}

export type ParseFinanceTransferOptions = {
  text: string;
  accounts?: { name: string; account_no?: string | null }[];
};

export type ParseFinanceTransferResult =
  | { ok: true; data: FinanceParseTransferJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function parseFinanceTransferFromText(
  options: ParseFinanceTransferOptions,
): Promise<ParseFinanceTransferResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '输入为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceParseTransfer({
      text,
      accounts: options.accounts?.map((a) => ({ name: a.name, account_no: a.account_no })),
    });
    const data = normalizeFinanceParseTransferPayload(raw);
    if (!data) return { ok: false, error: '未能解析出有效转账', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export function normalizeFinanceMultiFromImagePayload(raw: unknown): FinanceParseMultiFromImageJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.items)) return null;
  const items: FinanceMultiItemJson[] = [];
  for (const row of o.items) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    if (r.is_bill === false) continue;
    const amount = parseFinanceMoneyField(r.amount);
    const name = clampFinanceText(r.name, 40);
    if (amount == null || amount <= 0 || !name) continue;
    const typeRaw = String(r.transaction_type || 'expense').toLowerCase();
    const transaction_type = typeRaw === 'income' ? 'income' : 'expense';
    const category_label =
      typeof r.category_label === 'string' && r.category_label.trim()
        ? r.category_label.trim().slice(0, 40)
        : null;
    const payment_account_label =
      typeof r.payment_account_label === 'string' && r.payment_account_label.trim()
        ? r.payment_account_label.trim().slice(0, 80)
        : null;
    const account_name =
      typeof r.account_name === 'string' && r.account_name.trim()
        ? r.account_name.trim().slice(0, 80)
        : null;
    const happened_at =
      typeof r.happened_at === 'string' && r.happened_at.trim()
        ? r.happened_at.trim()
        : extractBillHappenedAtFromAiJson(r);
    items.push({
      is_bill: true,
      transaction_type,
      amount: Math.min(amount, 99_999_999.99),
      name,
      category_label,
      payment_account_label,
      account_name,
      ...(happened_at ? { happened_at } : {}),
    });
    if (items.length >= 12) break;
  }
  if (!items.length) return null;
  return { items };
}

export type ParseFinanceMultiFromImageOptions = {
  imageDataUri: string;
  accounts?: { name: string; account_no?: string | null }[];
  maxItems?: number;
};

export type ParseFinanceMultiFromImageResult =
  | { ok: true; data: FinanceParseMultiFromImageJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function parseFinanceMultiFromImage(
  options: ParseFinanceMultiFromImageOptions,
): Promise<ParseFinanceMultiFromImageResult> {
  const uri = options.imageDataUri.trim();
  if (!uri) return { ok: false, error: '图片为空', attempts: 0 };
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(uri);
  if (!image_base64) return { ok: false, error: '无法解析图片数据', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceParseMultiFromImage({
      image_base64,
      image_mime_type,
      accounts: options.accounts?.map((a) => ({ name: a.name, account_no: a.account_no })),
      max_items: options.maxItems ?? 8,
    });
    const data = normalizeFinanceMultiFromImagePayload(raw);
    if (!data) return { ok: false, error: '未能识别出多笔账单', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export function normalizeFinanceScheduledExpensePayload(
  raw: unknown,
): FinanceParseScheduledExpenseJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const amount = parseFinanceMoneyField(o.amount);
  const name = clampFinanceText(o.name, 40);
  if (amount == null || amount <= 0 || !name) return null;
  const repeatRaw = String(o.repeat_hint || 'monthly').toLowerCase();
  const repeat_hint: FinanceScheduledRepeatHint =
    repeatRaw === 'daily' || repeatRaw === 'weekly' || repeatRaw === 'monthly'
      ? repeatRaw
      : 'monthly';
  const days: number[] = [];
  if (Array.isArray(o.days)) {
    for (const d of o.days) {
      const n = typeof d === 'number' ? d : Number(d);
      if (!Number.isFinite(n)) continue;
      const i = Math.round(n);
      if (repeat_hint === 'weekly' && i >= 1 && i <= 7) days.push(i);
      else if (repeat_hint === 'monthly' && i >= 1 && i <= 31) days.push(i);
      if (days.length >= 8) break;
    }
  }
  let hour = 9;
  let minute = 0;
  if (typeof o.hour === 'number' && Number.isFinite(o.hour)) hour = Math.max(0, Math.min(23, Math.round(o.hour)));
  if (typeof o.minute === 'number' && Number.isFinite(o.minute))
    minute = Math.max(0, Math.min(59, Math.round(o.minute)));
  return {
    name,
    amount: Math.min(amount, 99_999_999.99),
    repeat_hint,
    days:
      repeat_hint === 'daily'
        ? []
        : days.length
          ? days
          : repeat_hint === 'weekly'
            ? [1]
            : [1],
    hour,
    minute,
    account_hint:
      typeof o.account_hint === 'string' && o.account_hint.trim() ? o.account_hint.trim() : null,
    category_hint:
      typeof o.category_hint === 'string' && o.category_hint.trim()
        ? o.category_hint.trim().slice(0, 40)
        : null,
    include_in_budget: typeof o.include_in_budget === 'boolean' ? o.include_in_budget : true,
  };
}

export type ParseFinanceScheduledExpenseOptions = {
  text: string;
  accounts?: { name: string; account_no?: string | null }[];
  categoryNames?: string[];
};

export type ParseFinanceScheduledExpenseResult =
  | { ok: true; data: FinanceParseScheduledExpenseJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function parseFinanceScheduledExpenseFromText(
  options: ParseFinanceScheduledExpenseOptions,
): Promise<ParseFinanceScheduledExpenseResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '输入为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceParseScheduledExpense({
      text,
      accounts: options.accounts?.map((a) => ({ name: a.name, account_no: a.account_no })),
      category_names: options.categoryNames,
    });
    const data = normalizeFinanceScheduledExpensePayload(raw);
    if (!data) return { ok: false, error: '未能解析出定时支出草稿', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export function normalizeFinanceSuggestCategoryPayload(
  raw: unknown,
  allowedLabels: string[],
): FinanceSuggestCategoryJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const allowed = allowedLabels.map((x) => x.trim()).filter(Boolean);
  if (!allowed.length) return null;
  let label = typeof o.category_label === 'string' ? o.category_label.trim() : '';
  if (!allowed.includes(label)) {
    const hit = allowed.find((a) => label && (label.includes(a) || a.includes(label)));
    if (!hit) return null;
    label = hit;
  }
  let confidence = 0.6;
  if (typeof o.confidence === 'number' && Number.isFinite(o.confidence)) {
    confidence = Math.max(0, Math.min(1, o.confidence));
  }
  return {
    category_label: label,
    confidence: Math.round(confidence * 1000) / 1000,
    reason: clampFinanceText(o.reason || '与流水语义更匹配', 80) || '与流水语义更匹配',
  };
}

export type SuggestFinanceCategoryOptions = {
  summaryText: string;
  categoryNames: string[];
};

export type SuggestFinanceCategoryResult =
  | { ok: true; data: FinanceSuggestCategoryJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function suggestFinanceCategory(
  options: SuggestFinanceCategoryOptions,
): Promise<SuggestFinanceCategoryResult> {
  const text = options.summaryText.trim();
  const names = options.categoryNames.map((n) => n.trim()).filter(Boolean);
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  if (!names.length) return { ok: false, error: '候选分类为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceSuggestCategory({
      summary_text: text,
      category_names: names,
    });
    const data = normalizeFinanceSuggestCategoryPayload(raw, names);
    if (!data) return { ok: false, error: '未返回候选内分类', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export function normalizeFinanceAnomalyHintsPayload(
  raw: unknown,
  allowedTxnIds: string[],
): FinanceAnomalyHintsJson {
  const allowed = new Set(allowedTxnIds.map((x) => x.trim()).filter(Boolean));
  if (!raw || typeof raw !== 'object') return { hints: [] };
  const o = raw as Record<string, unknown>;
  const list = Array.isArray(o.hints) ? o.hints : [];
  const hints: FinanceAnomalyHintItem[] = [];
  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const title = clampFinanceText(r.title || r.headline, 28);
    const body = clampFinanceText(r.body || r.text || r.message, 120);
    if (!title || !body) continue;
    const txn_ids: string[] = [];
    const rawIds = r.txn_ids ?? r.transaction_ids ?? r.ids;
    if (Array.isArray(rawIds)) {
      for (const x of rawIds) {
        const id =
          typeof x === 'string'
            ? x.trim()
            : x && typeof x === 'object'
              ? String((x as Record<string, unknown>).id ?? (x as Record<string, unknown>).txn_id ?? '').trim()
              : '';
        if (id && allowed.has(id) && !txn_ids.includes(id)) txn_ids.push(id);
        if (txn_ids.length >= 8) break;
      }
    }
    hints.push({ txn_ids, title, body });
    if (hints.length >= 5) break;
  }
  return { hints };
}

export type AnalyzeFinanceAnomalyHintsOptions = {
  summaryText: string;
  txnIds?: string[];
};

export type AnalyzeFinanceAnomalyHintsResult =
  | { ok: true; data: FinanceAnomalyHintsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeFinanceAnomalyHints(
  options: AnalyzeFinanceAnomalyHintsOptions,
): Promise<AnalyzeFinanceAnomalyHintsResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  const txnIds = (options.txnIds ?? []).map((x) => x.trim()).filter(Boolean);
  try {
    const raw = await aiApi.aiFinanceAnomalyHints({
      summary_text: text,
      txn_ids: txnIds.length ? txnIds : undefined,
    });
    const data = normalizeFinanceAnomalyHintsPayload(raw, txnIds);
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export function normalizeFinanceDailyWrapupPayload(raw: unknown): FinanceDailyWrapupJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const title = clampFinanceText(o.title || o.headline, 28) || '财务收口';
  const body = clampFinanceText(o.body || o.text || o.wrapup || o.message, 120);
  if (!body) return null;
  return { title, body };
}

export type AnalyzeFinanceDailyWrapupOptions = {
  summaryText: string;
  period?: FinanceDailyWrapupPeriod;
};

export type AnalyzeFinanceDailyWrapupResult =
  | { ok: true; data: FinanceDailyWrapupJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeFinanceDailyWrapup(
  options: AnalyzeFinanceDailyWrapupOptions,
): Promise<AnalyzeFinanceDailyWrapupResult> {
  const text = options.summaryText.trim();
  if (!text) return { ok: false, error: '摘要为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceDailyWrapup({
      summary_text: text,
      period: options.period ?? 'daily',
    });
    const data = normalizeFinanceDailyWrapupPayload(raw);
    if (!data) return { ok: false, error: '收口文案无效', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

const CASH_FLOW_ENTRY_KINDS = new Set<FinanceCashFlowEntryKind>([
  'income',
  'necessary',
  'unnecessary',
  'asset',
  'liability',
]);
const CASH_FLOW_QUADRANTS = new Set<FinanceCashFlowQuadrant>(['E', 'S', 'B', 'I']);

export function normalizeFinanceParseCashFlowEntryPayload(
  raw: unknown,
): FinanceParseCashFlowEntryJson | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const kindRaw = String(o.entry_kind ?? o.kind ?? '')
    .trim()
    .toLowerCase();
  const kindMap: Record<string, FinanceCashFlowEntryKind> = {
    income: 'income',
    主动收入: 'income',
    necessary: 'necessary',
    必要: 'necessary',
    必要支出: 'necessary',
    unnecessary: 'unnecessary',
    非必要: 'unnecessary',
    非必要支出: 'unnecessary',
    asset: 'asset',
    资产: 'asset',
    资产投入: 'asset',
    holding: 'asset',
    liability: 'liability',
    负债: 'liability',
    负债偿还: 'liability',
  };
  const entry_kind = kindMap[kindRaw];
  if (!entry_kind || !CASH_FLOW_ENTRY_KINDS.has(entry_kind)) return null;
  const amount = parseFinanceMoneyField(o.amount);
  if (amount == null || amount <= 0) return null;
  let name_hint = clampFinanceText(o.name_hint || o.name, 40);
  if (!name_hint) {
    name_hint =
      entry_kind === 'income'
        ? '新增收入'
        : entry_kind === 'necessary'
          ? '必要支出'
          : entry_kind === 'unnecessary'
            ? '非必要消费'
            : entry_kind === 'asset'
              ? '资产投入'
              : '负债偿还';
  }
  let quadrant: FinanceCashFlowQuadrant | null = null;
  if (entry_kind === 'income') {
    const q = String(o.quadrant ?? '')
      .trim()
      .toUpperCase() as FinanceCashFlowQuadrant;
    quadrant = CASH_FLOW_QUADRANTS.has(q) ? q : 'E';
  }
  let asset_return: number | null = null;
  let liability_months: number | null = null;
  if (entry_kind === 'asset') {
    const ar = parseFinanceMoneyField(o.asset_return);
    asset_return = ar != null ? ar : 0;
  }
  if (entry_kind === 'liability') {
    const lm =
      typeof o.liability_months === 'number'
        ? o.liability_months
        : Number(o.liability_months);
    liability_months =
      Number.isFinite(lm) && lm >= 1 ? Math.max(1, Math.min(600, Math.round(lm))) : 12;
  }
  return {
    entry_kind,
    amount: Math.min(amount, 99_999_999.99),
    name_hint,
    quadrant,
    asset_return,
    liability_months,
  };
}

export type ParseFinanceCashFlowEntryOptions = {
  text: string;
  existingNames?: string[];
};

export type ParseFinanceCashFlowEntryResult =
  | { ok: true; data: FinanceParseCashFlowEntryJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function parseFinanceCashFlowEntryFromText(
  options: ParseFinanceCashFlowEntryOptions,
): Promise<ParseFinanceCashFlowEntryResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '输入为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFinanceParseCashFlowEntry({
      text,
      existing_names: options.existingNames,
    });
    const data = normalizeFinanceParseCashFlowEntryPayload(raw);
    if (!data) return { ok: false, error: '未能解析出有效现金流草稿', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}
