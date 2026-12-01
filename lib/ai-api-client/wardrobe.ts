/**
 * Agent AI endpoints：衣橱 / wardrobe
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';

/** 衣橱：识图 → 单品属性草稿（确认后再 create/update） */
export type WardrobeOptionHints = {
  colors?: string[];
  seasons?: string[];
  brands?: string[];
  fits?: string[];
  warmth?: string[];
};

export type WardrobeItemParseDraftJson = {
  name: string;
  category_hint: string | null;
  color: string;
  season: string;
  brand: string;
  fit: string;
  warmth: string;
  tags: string[];
  art_key: string | null;
  confidence: number;
};

export async function aiWardrobeParseItemFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
  category_names?: string[];
  option_hints?: WardrobeOptionHints;
}): Promise<WardrobeItemParseDraftJson> {
  return agentAiRequest(`${AI_PREFIX}/wardrobe/parse-item-from-image`, { method: 'POST', body });
}

export type WardrobeAiItemSummary = {
  id: string;
  name: string;
  category?: string | null;
  color?: string | null;
  season?: string | null;
  brand?: string | null;
  warmth?: string | null;
  wear_count?: number | null;
  last_worn_on?: string | null;
  tags?: string[];
};

export type WardrobeAiOutfitSummary = {
  id: string;
  name: string;
  occasion?: string | null;
  itemIds?: string[];
  wear_count?: number | null;
  last_worn_on?: string | null;
};

export type WardrobeSuggestTodayAltJson = {
  mode: 'outfit' | 'items' | string;
  outfitId?: string | null;
  outfitName?: string | null;
  itemIds: string[];
  reason: string;
};

export type WardrobeSuggestTodayJson = {
  mode: 'outfit' | 'items' | string;
  outfitId: string | null;
  outfitName: string | null;
  itemIds: string[];
  reason: string;
  alternatives: WardrobeSuggestTodayAltJson[];
  avoid_repeat: boolean;
};

export async function aiWardrobeSuggestToday(body: {
  today_ymd?: string;
  season_hint?: string;
  weather_hint?: string;
  occasion_pref?: string;
  items: WardrobeAiItemSummary[];
  outfits?: WardrobeAiOutfitSummary[];
  recently_worn_item_ids?: string[];
  recently_worn_outfit_ids?: string[];
  seed_item_ids?: string[];
  avoid_repeat?: boolean;
}): Promise<WardrobeSuggestTodayJson> {
  return agentAiRequest(`${AI_PREFIX}/wardrobe/suggest-today`, { method: 'POST', body });
}

/** 衣橱：一句话 → 单品属性草稿 */
export async function aiWardrobeParseItemFromText(body: {
  text: string;
  category_names?: string[];
  option_hints?: WardrobeOptionHints;
}): Promise<WardrobeItemParseDraftJson> {
  return agentAiRequest(`${AI_PREFIX}/wardrobe/parse-item-from-text`, { method: 'POST', body });
}

export type WardrobeSuggestOutfitJson = {
  itemIds: string[];
  name_hint: string;
  occasion_hint: string | null;
  reason: string;
  near_outfit_id: string | null;
  near_outfit_name: string | null;
};

export async function aiWardrobeSuggestOutfit(body: {
  occasion?: string;
  season_hint?: string;
  weather_hint?: string;
  seed_item_ids?: string[];
  items: WardrobeAiItemSummary[];
  outfits?: WardrobeAiOutfitSummary[];
  preferences?: string;
}): Promise<WardrobeSuggestOutfitJson> {
  return agentAiRequest(`${AI_PREFIX}/wardrobe/suggest-outfit`, { method: 'POST', body });
}

export type WardrobeIdleInsightsJson = {
  idle_item_ids: string[];
  capsule_gaps: string[];
  tips: string[];
};

export async function aiWardrobeIdleInsights(body: {
  items: WardrobeAiItemSummary[];
  wear_summary_90d?: string;
  category_names?: string[];
  limit?: number;
}): Promise<WardrobeIdleInsightsJson> {
  return agentAiRequest(`${AI_PREFIX}/wardrobe/idle-insights`, { method: 'POST', body });
}

/** 衣橱：穿着短评草稿 → 写入 wear_logs.note */
export async function aiWardrobeWearComment(body: {
  subject_name: string;
  subject_kind?: 'item' | 'outfit' | string;
  occasion?: string;
  weather_hint?: string;
  user_note?: string;
}): Promise<{ comment: string }> {
  return agentAiRequest(`${AI_PREFIX}/wardrobe/wear-comment`, { method: 'POST', body });
}

export type WardrobeSimilarItemJson = {
  item_id: string;
  score: number;
  reason: string;
};

export type WardrobeSimilarItemsJson = {
  similar: WardrobeSimilarItemJson[];
};

/** 衣橱：库内找相似（id ⊆ 请求） */
export async function aiWardrobeSimilarItems(body: {
  items: WardrobeAiItemSummary[];
  target_item_id?: string;
  target_description?: string;
  image_base64?: string;
  image_mime_type?: string;
  limit?: number;
}): Promise<WardrobeSimilarItemsJson> {
  return agentAiRequest(`${AI_PREFIX}/wardrobe/similar-items`, { method: 'POST', body });
}
