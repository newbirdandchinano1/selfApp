/**
 * Agent AI endpoints：饮食 / food
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';
import type {
  DailyIntakeTargetsEstimateJson,
  FoodAdjustIntakeJson,
  FoodDailyWrapupJson,
  FoodIntakeCommentJson,
  FoodNutritionJson,
  FoodNutritionLabelJson,
  FoodNutritionSplitJson,
  FoodSuggestNextMealJson,
  FoodTextIntakeJson,
  FoodWeeklyInsightsJson,
  FoodWeightCommentJson,
} from '@/lib/assistant/ai-types';

export async function aiFoodIntakeFromText(body: {
  text: string;
  question?: string;
}): Promise<FoodTextIntakeJson> {
  return agentAiRequest(`${AI_PREFIX}/food/intake-from-text`, { method: 'POST', body });
}

export async function aiFoodNutritionFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
}): Promise<FoodNutritionJson> {
  return agentAiRequest(`${AI_PREFIX}/food/nutrition-from-image`, { method: 'POST', body });
}

export async function aiFoodDailyTargets(body: { context_block: string }): Promise<DailyIntakeTargetsEstimateJson> {
  return agentAiRequest(`${AI_PREFIX}/food/daily-targets`, { method: 'POST', body });
}

export async function aiFoodWeeklyInsights(body: {
  context_block: string;
  rule_insights?: { title: string; body: string; metric_hint?: string }[];
}): Promise<FoodWeeklyInsightsJson> {
  return agentAiRequest(`${AI_PREFIX}/food/weekly-insights`, { method: 'POST', body });
}

export type FoodQuickAddHint = {
  key: string;
  name: string;
  nutrition_summary?: string;
};

export type FoodRecipeHint = {
  id: string;
  title: string;
  nutrition_summary?: string;
};

export async function aiFoodSuggestNextMeal(body: {
  context_block: string;
  quick_adds?: FoodQuickAddHint[];
  recipes?: FoodRecipeHint[];
}): Promise<FoodSuggestNextMealJson> {
  return agentAiRequest(`${AI_PREFIX}/food/suggest-next-meal`, { method: 'POST', body });
}

export async function aiFoodNutritionFromImageSplit(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
  dish_count_hint?: number;
}): Promise<FoodNutritionSplitJson> {
  return agentAiRequest(`${AI_PREFIX}/food/nutrition-from-image-split`, { method: 'POST', body });
}

export async function aiFoodAdjustIntake(body: {
  title?: string;
  hydration_ml: number;
  protein_g: number;
  carbohydrate_g: number;
  calories_kcal: number;
  ai_comment?: string;
  adjustment_text: string;
}): Promise<FoodAdjustIntakeJson> {
  return agentAiRequest(`${AI_PREFIX}/food/adjust-intake`, { method: 'POST', body });
}

export async function aiFoodDailyWrapup(body: {
  context_block: string;
}): Promise<FoodDailyWrapupJson> {
  return agentAiRequest(`${AI_PREFIX}/food/daily-wrapup`, { method: 'POST', body });
}

export async function aiFoodWeightComment(body: {
  context_block: string;
}): Promise<FoodWeightCommentJson> {
  return agentAiRequest(`${AI_PREFIX}/food/weight-comment`, { method: 'POST', body });
}

export async function aiFoodNutritionFromLabelImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
}): Promise<FoodNutritionLabelJson> {
  return agentAiRequest(`${AI_PREFIX}/food/nutrition-from-label-image`, { method: 'POST', body });
}

export async function aiFoodIntakeComment(body: {
  title?: string;
  hydration_ml: number;
  protein_g: number;
  carbohydrate_g: number;
  calories_kcal: number;
  gap_hint?: string;
}): Promise<FoodIntakeCommentJson> {
  return agentAiRequest(`${AI_PREFIX}/food/intake-comment`, { method: 'POST', body });
}
