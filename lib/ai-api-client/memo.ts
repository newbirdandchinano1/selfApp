/**
 * Agent AI endpoints：备忘 / memo
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';
import type {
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
} from '@/lib/assistant/ai-types';

export async function aiMemoReview(body: { memo_context_text: string }): Promise<MemoReviewJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/review`, { method: 'POST', body });
}

export async function aiMemoConvertDraft(body: {
  memo_context_text: string;
  target?: MemoConvertTarget;
  ai_summary?: string;
}): Promise<MemoConvertDraftJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/convert-draft`, { method: 'POST', body });
}

export async function aiMemoSuggestTags(body: {
  memo_context_text: string;
  tags?: { id: string; name: string }[];
  tag_ids?: string[];
}): Promise<MemoSuggestTagsJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/suggest-tags`, { method: 'POST', body });
}

export async function aiMemoDraftFromText(body: {
  text: string;
  style?: MemoDraftStyle;
}): Promise<MemoDraftFromTextJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/draft-from-text`, { method: 'POST', body });
}

export async function aiMemoDraftFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
}): Promise<MemoDraftFromImageJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/draft-from-image`, { method: 'POST', body });
}

export async function aiMemoRewrite(body: {
  memo_context_text: string;
  mode?: MemoRewriteMode;
}): Promise<MemoRewriteJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/rewrite`, { method: 'POST', body });
}

export async function aiMemoDedupeHints(body: {
  memo_context_text: string;
  current_memo_id?: string;
  candidates?: MemoAiSummaryItem[];
}): Promise<MemoDedupeHintsJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/dedupe-hints`, { method: 'POST', body });
}

export async function aiMemoCollectionInsights(body: {
  period_label?: string;
  memos: MemoAiSummaryItem[];
}): Promise<MemoCollectionInsightsJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/collection-insights`, { method: 'POST', body });
}

export async function aiMemoLinkSuggest(body: {
  memo_context_text: string;
  projects?: { id: string; name: string }[];
  todos?: { id: string; title: string }[];
}): Promise<MemoLinkSuggestJson> {
  return agentAiRequest(`${AI_PREFIX}/memo/link-suggest`, { method: 'POST', body });
}
