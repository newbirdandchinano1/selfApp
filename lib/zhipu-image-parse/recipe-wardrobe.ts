/**
 * 菜谱 / 衣橱 AI（3.D.2）。入口 + 域内提示词/后处理(normalize)；禁止业务层深路径直连。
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

// --- 衣橱 P0：识图填属性 / 今天穿什么 ---

const WARDROBE_ART_KEYS = new Set([
  'hoodie',
  'knit',
  'shirt',
  'pants',
  'jeans',
  'skirt',
  'coat',
  'jacket',
  'dress',
  'suit',
  'sneaker',
  'bag',
]);

export type ParseWardrobeItemFromImageOptions = {
  imageBase64: string;
  imageMimeType?: string;
  supplementText?: string;
  categoryNames?: string[];
  optionHints?: aiApi.WardrobeOptionHints;
};

export type ParseWardrobeItemFromImageResult =
  | { ok: true; data: aiApi.WardrobeItemParseDraftJson; rawContent: string; attempts: number }
  | {
      ok: false;
      error: string;
      attempts: number;
      notWardrobeItem?: boolean;
      httpStatus?: number;
      details?: unknown;
    };

export type SuggestWardrobeTodayOptions = {
  todayYmd?: string;
  seasonHint?: string;
  weatherHint?: string;
  occasionPref?: string;
  items: aiApi.WardrobeAiItemSummary[];
  outfits?: aiApi.WardrobeAiOutfitSummary[];
  recentlyWornItemIds?: string[];
  recentlyWornOutfitIds?: string[];
  seedItemIds?: string[];
  avoidRepeat?: boolean;
};

export type SuggestWardrobeTodayResult =
  | { ok: true; data: aiApi.WardrobeSuggestTodayJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeWardrobeItemDraft(raw: unknown): aiApi.WardrobeItemParseDraftJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const name = typeof o.name === 'string' ? o.name.trim().slice(0, 80) : '';
  const category_hint =
    typeof o.category_hint === 'string'
      ? o.category_hint.trim().slice(0, 40) || null
      : typeof o.category === 'string'
        ? o.category.trim().slice(0, 40) || null
        : null;
  const field = (key: string) =>
    typeof o[key] === 'string' ? (o[key] as string).trim().slice(0, 40) : '';
  const color = field('color');
  const season = field('season');
  const brand = field('brand');
  const fit = field('fit');
  const warmth = field('warmth');
  const tags: string[] = [];
  if (Array.isArray(o.tags)) {
    for (const t of o.tags) {
      if (typeof t !== 'string' || !t.trim()) continue;
      tags.push(t.trim().slice(0, 20));
      if (tags.length >= 8) break;
    }
  }
  const artRaw = typeof o.art_key === 'string' ? o.art_key.trim().toLowerCase() : '';
  const art_key = WARDROBE_ART_KEYS.has(artRaw) ? artRaw : null;
  let confidence = 0;
  if (typeof o.confidence === 'number' && Number.isFinite(o.confidence)) {
    confidence = Math.min(1, Math.max(0, o.confidence));
  }
  if (!name && !category_hint && !color && !season && !brand && tags.length === 0) {
    return null;
  }
  return {
    name,
    category_hint,
    color,
    season,
    brand,
    fit,
    warmth,
    tags,
    art_key,
    confidence,
  };
}

function normalizeSuggestTodayPayload(
  raw: unknown,
  allowedItems: Set<string>,
  allowedOutfits: Set<string>,
): aiApi.WardrobeSuggestTodayJson {
  const empty: aiApi.WardrobeSuggestTodayJson = {
    mode: 'items',
    outfitId: null,
    outfitName: null,
    itemIds: [],
    reason: '',
    alternatives: [],
    avoid_repeat: true,
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const o = raw as Record<string, unknown>;

  const filterIds = (list: unknown, allowed: Set<string>, max = 12): string[] => {
    if (!Array.isArray(list)) return [];
    const out: string[] = [];
    for (const x of list) {
      if (typeof x !== 'string') continue;
      const id = x.trim();
      if (!id || !allowed.has(id) || out.includes(id)) continue;
      out.push(id);
      if (out.length >= max) break;
    }
    return out;
  };

  let mode = typeof o.mode === 'string' ? o.mode.trim().toLowerCase() : '';
  let outfitId =
    typeof o.outfitId === 'string'
      ? o.outfitId.trim()
      : typeof o.outfit_id === 'string'
        ? o.outfit_id.trim()
        : '';
  if (outfitId && !allowedOutfits.has(outfitId)) outfitId = '';
  let outfitName =
    typeof o.outfitName === 'string'
      ? o.outfitName.trim().slice(0, 80)
      : typeof o.outfit_name === 'string'
        ? o.outfit_name.trim().slice(0, 80)
        : '';
  let itemIds = filterIds(o.itemIds ?? o.item_ids, allowedItems);
  if (mode !== 'outfit' && mode !== 'items') {
    mode = outfitId ? 'outfit' : 'items';
  }
  if (mode === 'outfit') {
    if (!outfitId) {
      mode = 'items';
      outfitName = '';
    } else {
      itemIds = [];
    }
  } else {
    outfitId = '';
    outfitName = '';
  }

  const alternatives: aiApi.WardrobeSuggestTodayAltJson[] = [];
  if (Array.isArray(o.alternatives)) {
    for (const row of o.alternatives) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const amode = typeof r.mode === 'string' ? r.mode.trim().toLowerCase() : '';
      const aReason = typeof r.reason === 'string' ? r.reason.trim().slice(0, 160) : '';
      let aOid =
        typeof r.outfitId === 'string'
          ? r.outfitId.trim()
          : typeof r.outfit_id === 'string'
            ? r.outfit_id.trim()
            : '';
      if (aOid && !allowedOutfits.has(aOid)) aOid = '';
      const aName =
        typeof r.outfitName === 'string'
          ? r.outfitName.trim().slice(0, 80)
          : typeof r.outfit_name === 'string'
            ? r.outfit_name.trim().slice(0, 80)
            : '';
      const aItems = filterIds(r.itemIds ?? r.item_ids, allowedItems);
      if (amode === 'outfit' && aOid) {
        alternatives.push({
          mode: 'outfit',
          outfitId: aOid,
          outfitName: aName || null,
          itemIds: [],
          reason: aReason,
        });
      } else if (aItems.length) {
        alternatives.push({
          mode: 'items',
          outfitId: null,
          outfitName: null,
          itemIds: aItems,
          reason: aReason,
        });
      }
      if (alternatives.length >= 3) break;
    }
  }

  return {
    mode,
    outfitId: outfitId || null,
    outfitName: outfitName || null,
    itemIds,
    reason: typeof o.reason === 'string' ? o.reason.trim().slice(0, 200) : '',
    alternatives,
    avoid_repeat: typeof o.avoid_repeat === 'boolean' ? o.avoid_repeat : true,
  };
}

export async function parseWardrobeItemFromImage(
  options: ParseWardrobeItemFromImageOptions,
): Promise<ParseWardrobeItemFromImageResult> {
  const rawB64 = options.imageBase64?.trim() ?? '';
  if (!rawB64) return { ok: false, error: '图片数据为空', attempts: 0 };
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(
    rawB64,
    (options.imageMimeType ?? 'image/jpeg').trim() || 'image/jpeg',
  );
  if (!image_base64) return { ok: false, error: '无法解析图片数据', attempts: 0 };
  try {
    const raw = await aiApi.aiWardrobeParseItemFromImage({
      image_base64,
      image_mime_type,
      supplement_text: options.supplementText?.trim() || undefined,
      category_names: options.categoryNames,
      option_hints: options.optionHints,
    });
    const data = normalizeWardrobeItemDraft(raw);
    if (!data) {
      return {
        ok: false,
        error: '未能识别为衣物单品',
        notWardrobeItem: true,
        attempts: 1,
        details: raw,
      };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    const notWardrobeItem = /未能识别为衣物|不是衣物/.test(err.error);
    return {
      ok: false,
      error: err.error,
      attempts: 1,
      httpStatus: err.httpStatus,
      details: err.details,
      ...(notWardrobeItem ? { notWardrobeItem: true } : {}),
    };
  }
}

export async function suggestWardrobeToday(
  options: SuggestWardrobeTodayOptions,
): Promise<SuggestWardrobeTodayResult> {
  if (!options.items.length) {
    return { ok: false, error: '衣橱单品为空', attempts: 0 };
  }
  try {
    const raw = await aiApi.aiWardrobeSuggestToday({
      today_ymd: options.todayYmd?.trim() || undefined,
      season_hint: options.seasonHint?.trim() || undefined,
      weather_hint: options.weatherHint?.trim() || undefined,
      occasion_pref: options.occasionPref?.trim() || undefined,
      items: options.items,
      outfits: options.outfits,
      recently_worn_item_ids: options.recentlyWornItemIds,
      recently_worn_outfit_ids: options.recentlyWornOutfitIds,
      seed_item_ids: options.seedItemIds,
      avoid_repeat: options.avoidRepeat,
    });
    const allowedItems = new Set(options.items.map(i => i.id));
    const allowedOutfits = new Set((options.outfits ?? []).map(o => o.id));
    const data = normalizeSuggestTodayPayload(raw, allowedItems, allowedOutfits);
    if (data.mode === 'outfit' && !data.outfitId) {
      return { ok: false, error: '推荐结果无有效搭配', attempts: 1, details: raw };
    }
    if (data.mode === 'items' && data.itemIds.length === 0) {
      return { ok: false, error: '推荐结果无有效单品', attempts: 1, details: raw };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

// --- 衣橱 P1：文本速记 / 组一套 / 闲置洞察 ---

export type ParseWardrobeItemFromTextOptions = {
  text: string;
  categoryNames?: string[];
  optionHints?: aiApi.WardrobeOptionHints;
};

export type ParseWardrobeItemFromTextResult =
  | { ok: true; data: aiApi.WardrobeItemParseDraftJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export type SuggestWardrobeOutfitOptions = {
  occasion?: string;
  seasonHint?: string;
  weatherHint?: string;
  seedItemIds?: string[];
  items: aiApi.WardrobeAiItemSummary[];
  outfits?: aiApi.WardrobeAiOutfitSummary[];
  preferences?: string;
};

export type SuggestWardrobeOutfitResult =
  | { ok: true; data: aiApi.WardrobeSuggestOutfitJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export type AnalyzeWardrobeIdleInsightsOptions = {
  items: aiApi.WardrobeAiItemSummary[];
  wearSummary90d?: string;
  categoryNames?: string[];
  limit?: number;
};

export type AnalyzeWardrobeIdleInsightsResult =
  | { ok: true; data: aiApi.WardrobeIdleInsightsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeSuggestOutfitPayload(
  raw: unknown,
  allowedItems: Set<string>,
  allowedOutfits: Set<string>,
  seedIds: string[],
): aiApi.WardrobeSuggestOutfitJson {
  const empty: aiApi.WardrobeSuggestOutfitJson = {
    itemIds: [],
    name_hint: '',
    occasion_hint: null,
    reason: '',
    near_outfit_id: null,
    near_outfit_name: null,
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const o = raw as Record<string, unknown>;
  const itemIds: string[] = [];
  const list = o.itemIds ?? o.item_ids;
  if (Array.isArray(list)) {
    for (const x of list) {
      if (typeof x !== 'string') continue;
      const id = x.trim();
      if (!id || !allowedItems.has(id) || itemIds.includes(id)) continue;
      itemIds.push(id);
      if (itemIds.length >= 8) break;
    }
  }
  for (const sid of seedIds) {
    if (allowedItems.has(sid) && !itemIds.includes(sid)) itemIds.unshift(sid);
  }
  let near =
    typeof o.near_outfit_id === 'string'
      ? o.near_outfit_id.trim()
      : typeof o.nearOutfitId === 'string'
        ? o.nearOutfitId.trim()
        : '';
  if (near && !allowedOutfits.has(near)) near = '';
  const nearName =
    typeof o.near_outfit_name === 'string'
      ? o.near_outfit_name.trim().slice(0, 80)
      : typeof o.nearOutfitName === 'string'
        ? o.nearOutfitName.trim().slice(0, 80)
        : '';
  return {
    itemIds: itemIds.slice(0, 8),
    name_hint:
      typeof o.name_hint === 'string'
        ? o.name_hint.trim().slice(0, 80)
        : typeof o.name === 'string'
          ? o.name.trim().slice(0, 80)
          : '',
    occasion_hint:
      typeof o.occasion_hint === 'string'
        ? o.occasion_hint.trim().slice(0, 40) || null
        : typeof o.occasion === 'string'
          ? o.occasion.trim().slice(0, 40) || null
          : null,
    reason: typeof o.reason === 'string' ? o.reason.trim().slice(0, 200) : '',
    near_outfit_id: near || null,
    near_outfit_name: nearName || null,
  };
}

function normalizeIdleInsightsPayload(
  raw: unknown,
  allowedItems: Set<string>,
  limit: number,
): aiApi.WardrobeIdleInsightsJson {
  const empty: aiApi.WardrobeIdleInsightsJson = {
    idle_item_ids: [],
    capsule_gaps: [],
    tips: [],
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const o = raw as Record<string, unknown>;
  const idle_item_ids: string[] = [];
  const idleRaw = o.idle_item_ids ?? o.idleItemIds;
  if (Array.isArray(idleRaw)) {
    for (const x of idleRaw) {
      if (typeof x !== 'string') continue;
      const id = x.trim();
      if (!id || !allowedItems.has(id) || idle_item_ids.includes(id)) continue;
      idle_item_ids.push(id);
      if (idle_item_ids.length >= limit) break;
    }
  }
  const capsule_gaps: string[] = [];
  const gapsRaw = o.capsule_gaps ?? o.gaps;
  if (Array.isArray(gapsRaw)) {
    for (const x of gapsRaw) {
      if (typeof x !== 'string' || !x.trim()) continue;
      capsule_gaps.push(x.trim().slice(0, 60));
      if (capsule_gaps.length >= 8) break;
    }
  }
  const tips: string[] = [];
  if (Array.isArray(o.tips)) {
    for (const x of o.tips) {
      if (typeof x !== 'string' || !x.trim()) continue;
      tips.push(x.trim().slice(0, 80));
      if (tips.length >= 5) break;
    }
  }
  return { idle_item_ids, capsule_gaps, tips };
}

export async function parseWardrobeItemFromText(
  options: ParseWardrobeItemFromTextOptions,
): Promise<ParseWardrobeItemFromTextResult> {
  const text = options.text?.trim() ?? '';
  if (!text) return { ok: false, error: '请输入一句话描述', attempts: 0 };
  try {
    const raw = await aiApi.aiWardrobeParseItemFromText({
      text,
      category_names: options.categoryNames,
      option_hints: options.optionHints,
    });
    const data = normalizeWardrobeItemDraft(raw);
    if (!data) {
      return { ok: false, error: '未能解析出有效单品属性', attempts: 1, details: raw };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export async function suggestWardrobeOutfit(
  options: SuggestWardrobeOutfitOptions,
): Promise<SuggestWardrobeOutfitResult> {
  if (!options.items.length) return { ok: false, error: '衣橱单品为空', attempts: 0 };
  const seedItemIds = (options.seedItemIds ?? []).filter(Boolean).slice(0, 8);
  try {
    const raw = await aiApi.aiWardrobeSuggestOutfit({
      occasion: options.occasion?.trim() || undefined,
      season_hint: options.seasonHint?.trim() || undefined,
      weather_hint: options.weatherHint?.trim() || undefined,
      seed_item_ids: seedItemIds.length ? seedItemIds : undefined,
      items: options.items,
      outfits: options.outfits,
      preferences: options.preferences?.trim() || undefined,
    });
    const allowedItems = new Set(options.items.map(i => i.id));
    const allowedOutfits = new Set((options.outfits ?? []).map(o => o.id));
    const data = normalizeSuggestOutfitPayload(raw, allowedItems, allowedOutfits, seedItemIds);
    if (!data.itemIds.length) {
      return { ok: false, error: '推荐结果无有效单品', attempts: 1, details: raw };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export async function analyzeWardrobeIdleInsights(
  options: AnalyzeWardrobeIdleInsightsOptions,
): Promise<AnalyzeWardrobeIdleInsightsResult> {
  if (!options.items.length) return { ok: false, error: '衣橱单品为空', attempts: 0 };
  const limit = Math.max(1, Math.min(options.limit ?? 8, 20));
  try {
    const raw = await aiApi.aiWardrobeIdleInsights({
      items: options.items,
      wear_summary_90d: options.wearSummary90d?.trim() || undefined,
      category_names: options.categoryNames,
      limit,
    });
    const allowed = new Set(options.items.map(i => i.id));
    const data = normalizeIdleInsightsPayload(raw, allowed, limit);
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

// --- 衣橱 P2：穿着短评 / 相似单品 ---

export type WardrobeWearCommentOptions = {
  subjectName: string;
  subjectKind?: 'item' | 'outfit';
  occasion?: string;
  weatherHint?: string;
  userNote?: string;
};

export type WardrobeWearCommentResult =
  | { ok: true; comment: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export type AnalyzeWardrobeSimilarItemsOptions = {
  items: aiApi.WardrobeAiItemSummary[];
  targetItemId?: string;
  targetDescription?: string;
  imageBase64?: string;
  imageMimeType?: string;
  limit?: number;
};

export type AnalyzeWardrobeSimilarItemsResult =
  | { ok: true; data: aiApi.WardrobeSimilarItemsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeWardrobeSimilarItemsPayload(
  raw: unknown,
  allowedItems: Set<string>,
  excludeId: string,
  limit: number,
): aiApi.WardrobeSimilarItemsJson {
  const empty: aiApi.WardrobeSimilarItemsJson = { similar: [] };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const o = raw as Record<string, unknown>;
  const list = o.similar ?? o.items;
  if (!Array.isArray(list)) return empty;
  const similar: aiApi.WardrobeSimilarItemJson[] = [];
  for (const row of list) {
    let itemId = '';
    let score = 0;
    let reason = '';
    if (typeof row === 'string') {
      itemId = row.trim();
    } else if (row && typeof row === 'object' && !Array.isArray(row)) {
      const r = row as Record<string, unknown>;
      itemId =
        typeof r.item_id === 'string'
          ? r.item_id.trim()
          : typeof r.itemId === 'string'
            ? r.itemId.trim()
            : typeof r.id === 'string'
              ? r.id.trim()
              : '';
      reason = typeof r.reason === 'string' ? r.reason.trim().slice(0, 80) : '';
      const sc = r.score;
      if (typeof sc === 'number' && Number.isFinite(sc)) score = Math.max(0, Math.min(1, sc));
      else if (typeof sc === 'string') {
        const n = Number(sc.trim());
        if (Number.isFinite(n)) score = Math.max(0, Math.min(1, n));
      }
    }
    if (!itemId || itemId === excludeId || !allowedItems.has(itemId)) continue;
    if (similar.some(s => s.item_id === itemId)) continue;
    similar.push({ item_id: itemId, score, reason });
    if (similar.length >= limit) break;
  }
  similar.sort((a, b) => b.score - a.score);
  return { similar };
}

export async function generateWardrobeWearComment(
  options: WardrobeWearCommentOptions,
): Promise<WardrobeWearCommentResult> {
  const subjectName = options.subjectName?.trim() ?? '';
  if (!subjectName) return { ok: false, error: '名称为空', attempts: 0 };
  try {
    const data = await aiApi.aiWardrobeWearComment({
      subject_name: subjectName,
      subject_kind: options.subjectKind,
      occasion: options.occasion?.trim() || undefined,
      weather_hint: options.weatherHint?.trim() || undefined,
      user_note: options.userNote?.trim() || undefined,
    });
    const comment = (data.comment ?? '').trim().slice(0, 200);
    if (!comment) return { ok: false, error: '未返回有效备注', attempts: 1, details: data };
    return { ok: true, comment, attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export async function analyzeWardrobeSimilarItems(
  options: AnalyzeWardrobeSimilarItemsOptions,
): Promise<AnalyzeWardrobeSimilarItemsResult> {
  if (!options.items.length) return { ok: false, error: '衣橱单品为空', attempts: 0 };
  const targetItemId = options.targetItemId?.trim() || undefined;
  const targetDescription = options.targetDescription?.trim() || undefined;
  const imageBase64 = options.imageBase64?.trim() || undefined;
  if (!targetItemId && !targetDescription && !imageBase64) {
    return { ok: false, error: '请提供目标单品、描述或参考图', attempts: 0 };
  }
  const limit = Math.max(1, Math.min(options.limit ?? 8, 20));
  try {
    const raw = await aiApi.aiWardrobeSimilarItems({
      items: options.items,
      target_item_id: targetItemId,
      target_description: targetDescription,
      image_base64: imageBase64,
      image_mime_type: options.imageMimeType,
      limit,
    });
    const allowed = new Set(
      options.items.map(i => i.id).filter(id => id && id !== (targetItemId ?? '')),
    );
    const data = normalizeWardrobeSimilarItemsPayload(raw, allowed, targetItemId ?? '', limit);
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}
