/**
 * 菜谱 AI（3.D.2）。入口 + 域内提示词/后处理(normalize)；禁止业务层深路径直连。
 */
import * as aiApi from '@/lib/ai-api-client';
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

// --- 菜谱 ---

export type RecipeParseDraft = aiApi.RecipeParseDraftJson;

export type ParseRecipeFromTextOptions = {
  text: string;
  categoryHints?: string[];
};

export type ParseRecipeFromTextResult =
  | { ok: true; data: RecipeParseDraft; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export type ParseRecipeFromImageOptions = {
  imageBase64: string;
  imageMimeType?: string;
  supplementText?: string;
  categoryHints?: string[];
};

export type ParseRecipeFromImageResult =
  | { ok: true; data: RecipeParseDraft; rawContent: string; attempts: number }
  | {
      ok: false;
      error: string;
      attempts: number;
      notRecipe?: boolean;
      httpStatus?: number;
      details?: unknown;
    };

function clampRecipeLine(s: string, max = 200): string {
  const t = s.trim();
  return t.length > max ? t.slice(0, max) : t;
}

/** 将 Agent 草稿规范化为可预填表单的结构 */
export function normalizeRecipeParseDraft(raw: unknown): RecipeParseDraft | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const title = typeof o.title === 'string' ? clampRecipeLine(o.title, 120) : '';
  const hintRaw = o.category_hint ?? o.category;
  const category_hint =
    typeof hintRaw === 'string' && hintRaw.trim() ? clampRecipeLine(hintRaw, 40) : null;
  const ingredients: aiApi.RecipeIngredientDraft[] = [];
  if (Array.isArray(o.ingredients)) {
    for (const x of o.ingredients) {
      if (typeof x === 'string') {
        const name = clampRecipeLine(x);
        if (name) ingredients.push({ name, amount: '' });
      } else if (x && typeof x === 'object') {
        const row = x as Record<string, unknown>;
        const name = typeof row.name === 'string' ? clampRecipeLine(row.name) : '';
        const amount = typeof row.amount === 'string' ? clampRecipeLine(row.amount) : '';
        const remark = typeof row.remark === 'string' ? clampRecipeLine(row.remark) : '';
        if (!name && !amount && !remark) continue;
        ingredients.push({
          name,
          amount,
          ...(remark ? { remark } : {}),
        });
      }
      if (ingredients.length >= 80) break;
    }
  }
  const steps: string[] = [];
  if (Array.isArray(o.steps)) {
    for (const x of o.steps) {
      if (typeof x !== 'string') continue;
      const t = clampRecipeLine(x);
      if (!t) continue;
      steps.push(t);
      if (steps.length >= 80) break;
    }
  }
  const notes =
    typeof o.notes === 'string' ? (o.notes.trim().length > 2000 ? o.notes.trim().slice(0, 2000) : o.notes.trim()) : '';
  let confidence = 0;
  if (typeof o.confidence === 'number' && Number.isFinite(o.confidence)) {
    confidence = Math.min(1, Math.max(0, o.confidence));
  } else if (typeof o.confidence === 'string') {
    const n = Number(o.confidence);
    if (Number.isFinite(n)) confidence = Math.min(1, Math.max(0, n));
  }
  if (!title && ingredients.length === 0 && steps.length === 0) return null;
  return { title, category_hint, ingredients, steps, notes, confidence };
}

export async function parseRecipeFromText(
  options: ParseRecipeFromTextOptions,
): Promise<ParseRecipeFromTextResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '输入为空', attempts: 0 };
  try {
    const raw = await aiApi.aiRecipeParseFromText({
      text,
      category_hints: options.categoryHints,
    });
    const data = normalizeRecipeParseDraft(raw);
    if (!data) {
      return { ok: false, error: '未能从文本解析出有效菜谱', attempts: 1, details: raw };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export async function parseRecipeFromImage(
  options: ParseRecipeFromImageOptions,
): Promise<ParseRecipeFromImageResult> {
  const rawB64 = options.imageBase64?.trim() ?? '';
  if (!rawB64) return { ok: false, error: '图片数据为空', attempts: 0 };
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(
    rawB64,
    (options.imageMimeType ?? 'image/jpeg').trim() || 'image/jpeg',
  );
  if (!image_base64) return { ok: false, error: '无法解析图片数据', attempts: 0 };
  try {
    const raw = await aiApi.aiRecipeParseFromImage({
      image_base64,
      image_mime_type,
      supplement_text: options.supplementText?.trim() || undefined,
      category_hints: options.categoryHints,
    });
    const data = normalizeRecipeParseDraft(raw);
    if (!data) {
      return {
        ok: false,
        error: '未能识别为菜谱内容',
        notRecipe: true,
        attempts: 1,
        details: raw,
      };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    const notRecipe = /未能识别为菜谱|不是菜谱/.test(err.error);
    return {
      ok: false,
      error: err.error,
      attempts: 1,
      httpStatus: err.httpStatus,
      details: err.details,
      ...(notRecipe ? { notRecipe: true } : {}),
    };
  }
}

// --- 菜谱 P1：周排餐 / 食材选菜 ---

export type SuggestRecipeWeekPlanOptions = {
  startDate: string;
  endDate: string;
  recipes: aiApi.RecipeAiSummaryItem[];
  existingPlan?: aiApi.RecipeAiPlanSummaryItem[];
  preferences?: string;
  targetSlots?: string[];
};

export type SuggestRecipeWeekPlanResult =
  | { ok: true; data: aiApi.RecipeWeekPlanSuggestJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export type SuggestRecipeFromPantryOptions = {
  pantry: string[];
  recipes: aiApi.RecipeAiSummaryItem[];
  servings?: number;
  mealSlot?: string;
  preferences?: string;
  limit?: number;
};

export type SuggestRecipeFromPantryResult =
  | { ok: true; data: aiApi.RecipePantrySuggestJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeWeekPlanPayload(raw: unknown): aiApi.RecipeWeekPlanSuggestJson {
  const empty: aiApi.RecipeWeekPlanSuggestJson = {
    entries: [],
    unmet_slots: [],
    notes: '',
    suggest_new_drafts: [],
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const o = raw as Record<string, unknown>;
  const entries: aiApi.RecipeWeekPlanEntryJson[] = [];
  if (Array.isArray(o.entries)) {
    for (const row of o.entries) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const date = typeof r.date === 'string' ? r.date.trim() : '';
      const slot = typeof r.slot === 'string' ? r.slot.trim() : '';
      const recipeId = typeof r.recipeId === 'string' ? r.recipeId.trim() : '';
      const recipeTitle = typeof r.recipeTitle === 'string' ? r.recipeTitle.trim() : '';
      const reason = typeof r.reason === 'string' ? r.reason.trim() : '';
      if (!date || !slot || !recipeId) continue;
      entries.push({
        date,
        slot,
        recipeId,
        recipeTitle: recipeTitle || '未命名菜谱',
        reason,
      });
      if (entries.length >= 40) break;
    }
  }
  const unmet_slots: { date: string; slot: string; hint: string }[] = [];
  if (Array.isArray(o.unmet_slots)) {
    for (const row of o.unmet_slots) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const date = typeof r.date === 'string' ? r.date.trim() : '';
      const slot = typeof r.slot === 'string' ? r.slot.trim() : '';
      const hint = typeof r.hint === 'string' ? r.hint.trim() : '';
      if (!date || !slot) continue;
      unmet_slots.push({ date, slot, hint });
      if (unmet_slots.length >= 20) break;
    }
  }
  const suggest_new_drafts: string[] = [];
  if (Array.isArray(o.suggest_new_drafts)) {
    for (const x of o.suggest_new_drafts) {
      if (typeof x !== 'string' || !x.trim()) continue;
      suggest_new_drafts.push(x.trim().slice(0, 80));
      if (suggest_new_drafts.length >= 8) break;
    }
  }
  const notes = typeof o.notes === 'string' ? o.notes.trim().slice(0, 400) : '';
  return { entries, unmet_slots, notes, suggest_new_drafts };
}

function normalizePantrySuggestPayload(raw: unknown): aiApi.RecipePantrySuggestJson {
  const empty: aiApi.RecipePantrySuggestJson = { suggestions: [], notes: '' };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const o = raw as Record<string, unknown>;
  const suggestions: aiApi.RecipePantrySuggestionJson[] = [];
  if (Array.isArray(o.suggestions)) {
    for (const row of o.suggestions) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const recipeId = typeof r.recipeId === 'string' ? r.recipeId.trim() : '';
      if (!recipeId) continue;
      const recipeTitle = typeof r.recipeTitle === 'string' ? r.recipeTitle.trim() : '';
      const reason = typeof r.reason === 'string' ? r.reason.trim() : '';
      const missing_ingredients: string[] = [];
      if (Array.isArray(r.missing_ingredients)) {
        for (const m of r.missing_ingredients) {
          if (typeof m !== 'string' || !m.trim()) continue;
          missing_ingredients.push(m.trim().slice(0, 40));
          if (missing_ingredients.length >= 12) break;
        }
      }
      suggestions.push({
        recipeId,
        recipeTitle: recipeTitle || '未命名菜谱',
        reason,
        missing_ingredients,
      });
      if (suggestions.length >= 12) break;
    }
  }
  const notes = typeof o.notes === 'string' ? o.notes.trim().slice(0, 400) : '';
  return { suggestions, notes };
}

export async function suggestRecipeWeekPlan(
  options: SuggestRecipeWeekPlanOptions,
): Promise<SuggestRecipeWeekPlanResult> {
  if (!options.startDate.trim() || !options.endDate.trim()) {
    return { ok: false, error: '日期范围无效', attempts: 0 };
  }
  if (!options.recipes.length) {
    return { ok: false, error: '菜谱库为空', attempts: 0 };
  }
  try {
    const raw = await aiApi.aiRecipeSuggestWeekPlan({
      start_date: options.startDate.trim(),
      end_date: options.endDate.trim(),
      recipes: options.recipes,
      existing_plan: options.existingPlan,
      preferences: options.preferences?.trim() || undefined,
      target_slots: options.targetSlots,
    });
    const allowed = new Set(options.recipes.map(r => r.id));
    const data = normalizeWeekPlanPayload(raw);
    data.entries = data.entries.filter(e => allowed.has(e.recipeId));
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export async function suggestRecipeFromPantry(
  options: SuggestRecipeFromPantryOptions,
): Promise<SuggestRecipeFromPantryResult> {
  const pantry = options.pantry.map(s => s.trim()).filter(Boolean);
  if (!pantry.length) return { ok: false, error: '请至少提供一种现有食材', attempts: 0 };
  if (!options.recipes.length) return { ok: false, error: '菜谱库为空', attempts: 0 };
  try {
    const raw = await aiApi.aiRecipeSuggestFromPantry({
      pantry,
      recipes: options.recipes,
      servings: options.servings,
      meal_slot: options.mealSlot,
      preferences: options.preferences?.trim() || undefined,
      limit: options.limit,
    });
    const allowed = new Set(options.recipes.map(r => r.id));
    const data = normalizePantrySuggestPayload(raw);
    data.suggestions = data.suggestions.filter(s => allowed.has(s.recipeId));
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

// --- 菜谱 P2：改写 / 做菜短评 ---

export type ScaleOrRewriteRecipeOptions = {
  title: string;
  ingredients: aiApi.RecipeIngredientDraft[];
  steps: string[];
  notes?: string;
  goal: string;
};

export type ScaleOrRewriteRecipeResult =
  | { ok: true; data: aiApi.RecipeScaleRewriteJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export type RecipeCookCommentOptions = {
  recipeTitle: string;
  rating: number;
  userNote?: string;
  improvementHint?: string;
};

export type RecipeCookCommentResult =
  | { ok: true; comment: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeScaleRewritePayload(raw: unknown): aiApi.RecipeScaleRewriteJson | null {
  const draft = normalizeRecipeParseDraft(
    raw && typeof raw === 'object'
      ? {
          ...(raw as Record<string, unknown>),
          category_hint: null,
          confidence: 1,
        }
      : raw,
  );
  if (!draft) return null;
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const summary =
    typeof o.summary === 'string'
      ? o.summary.trim().slice(0, 120)
      : typeof o.change_summary === 'string'
        ? o.change_summary.trim().slice(0, 120)
        : '';
  return {
    title: draft.title,
    ingredients: draft.ingredients,
    steps: draft.steps,
    notes: draft.notes,
    summary,
  };
}

export async function scaleOrRewriteRecipe(
  options: ScaleOrRewriteRecipeOptions,
): Promise<ScaleOrRewriteRecipeResult> {
  const goal = options.goal.trim();
  if (!goal) return { ok: false, error: '请填写改写目标', attempts: 0 };
  try {
    const raw = await aiApi.aiRecipeScaleOrRewrite({
      title: options.title.trim(),
      ingredients: options.ingredients,
      steps: options.steps,
      notes: options.notes?.trim() || undefined,
      goal,
    });
    const data = normalizeScaleRewritePayload(raw);
    if (!data) {
      return { ok: false, error: '未能生成有效改写结果', attempts: 1, details: raw };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export async function generateRecipeCookComment(
  options: RecipeCookCommentOptions,
): Promise<RecipeCookCommentResult> {
  const recipeTitle = options.recipeTitle.trim();
  if (!recipeTitle) return { ok: false, error: '菜名为空', attempts: 0 };
  if (options.rating < 1 || options.rating > 5) {
    return { ok: false, error: '请先选择 1～5 星', attempts: 0 };
  }
  try {
    const data = await aiApi.aiRecipeCookComment({
      recipe_title: recipeTitle,
      rating: options.rating,
      user_note: options.userNote?.trim() || undefined,
      improvement_hint: options.improvementHint?.trim() || undefined,
    });
    const comment = (data.comment ?? '').trim().slice(0, 200);
    if (!comment) return { ok: false, error: '未返回有效备注', attempts: 1, details: data };
    return { ok: true, comment, attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}
