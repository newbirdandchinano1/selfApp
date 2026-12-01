/**
 * Agent AI endpoints：菜谱 / recipe
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';

/** 菜谱结构化草稿（与 Agent `/recipe/*` 契约对齐；确认后再 create/update） */
export type RecipeIngredientDraft = {
  name: string;
  amount: string;
  remark?: string;
};

export type RecipeParseDraftJson = {
  title: string;
  category_hint: string | null;
  ingredients: RecipeIngredientDraft[];
  steps: string[];
  notes: string;
  confidence: number;
};

export async function aiRecipeParseFromText(body: {
  text: string;
  category_hints?: string[];
}): Promise<RecipeParseDraftJson> {
  return agentAiRequest(`${AI_PREFIX}/recipe/parse-from-text`, { method: 'POST', body });
}

export async function aiRecipeParseFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
  category_hints?: string[];
}): Promise<RecipeParseDraftJson> {
  return agentAiRequest(`${AI_PREFIX}/recipe/parse-from-image`, { method: 'POST', body });
}

export type RecipeAiSummaryItem = {
  id: string;
  title: string;
  ingredients?: string[];
  times_cooked?: number;
  avg_rating?: number | null;
};

export type RecipeAiPlanSummaryItem = {
  date: string;
  slot: string;
  recipeId: string;
  recipeTitle: string;
};

export type RecipeWeekPlanEntryJson = {
  date: string;
  slot: 'breakfast' | 'lunch' | 'dinner' | 'snack' | string;
  recipeId: string;
  recipeTitle: string;
  reason: string;
};

export type RecipeWeekPlanSuggestJson = {
  entries: RecipeWeekPlanEntryJson[];
  unmet_slots: { date: string; slot: string; hint: string }[];
  notes: string;
  suggest_new_drafts: string[];
};

export type RecipePantrySuggestionJson = {
  recipeId: string;
  recipeTitle: string;
  reason: string;
  missing_ingredients: string[];
};

export type RecipePantrySuggestJson = {
  suggestions: RecipePantrySuggestionJson[];
  notes: string;
};

export async function aiRecipeSuggestWeekPlan(body: {
  start_date: string;
  end_date: string;
  recipes: RecipeAiSummaryItem[];
  existing_plan?: RecipeAiPlanSummaryItem[];
  preferences?: string;
  target_slots?: string[];
}): Promise<RecipeWeekPlanSuggestJson> {
  return agentAiRequest(`${AI_PREFIX}/recipe/suggest-week-plan`, { method: 'POST', body });
}

export async function aiRecipeSuggestFromPantry(body: {
  pantry: string[];
  recipes: RecipeAiSummaryItem[];
  servings?: number;
  meal_slot?: string;
  preferences?: string;
  limit?: number;
}): Promise<RecipePantrySuggestJson> {
  return agentAiRequest(`${AI_PREFIX}/recipe/suggest-from-pantry`, { method: 'POST', body });
}

export type RecipeScaleRewriteJson = {
  title: string;
  ingredients: RecipeIngredientDraft[];
  steps: string[];
  notes: string;
  summary: string;
};

export async function aiRecipeScaleOrRewrite(body: {
  title: string;
  ingredients: RecipeIngredientDraft[];
  steps: string[];
  notes?: string;
  goal: string;
}): Promise<RecipeScaleRewriteJson> {
  return agentAiRequest(`${AI_PREFIX}/recipe/scale-or-rewrite`, { method: 'POST', body });
}

export async function aiRecipeCookComment(body: {
  recipe_title: string;
  rating: number;
  user_note?: string;
  improvement_hint?: string;
}): Promise<{ comment: string }> {
  return agentAiRequest(`${AI_PREFIX}/recipe/cook-comment`, { method: 'POST', body });
}
