/**
 * Agent AI endpoints：复盘 / review + weekly-review
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';

export type ReviewCoachingDimensionColumn = {
  title: string;
  value: string;
};

export type ReviewCoachingDimension = {
  title: string;
  value?: string;
  columns?: ReviewCoachingDimensionColumn[];
};

export type ReviewCoachingRequestBody = {
  review_type?: 'daily' | 'weekly' | 'monthly';
  period_label?: string;
  dimensions?: ReviewCoachingDimension[];
  metrics_text?: string | null;
  related_digest?: string | null;
  execution_score?: number | null;
  review_data?: string;
  /** @deprecated 旧客户端整段正文；新调用请只传结构化复盘数据 */
  user_prompt?: string;
};

/** 与 `lib/review-ai-json-contract.ts` 对齐 */
export type ReviewCoachingSuggestionAction = 'memo' | 'project' | 'habit' | 'todo';

export type ReviewCoachingSuggestion = {
  text: string;
  action: ReviewCoachingSuggestionAction;
  draft_title: string;
  draft_body?: string;
};

/** Agent 复盘分析结果：结构化字段 + 落库用 text（规范 JSON 字符串） */
export type ReviewCoachingResult = {
  title: string;
  overview: string;
  tags: string[];
  suggestions: ReviewCoachingSuggestion[];
  text: string;
};

export async function aiWeeklyReviewCoaching(body: ReviewCoachingRequestBody): Promise<ReviewCoachingResult> {
  return agentAiRequest(`${AI_PREFIX}/weekly-review/coaching`, { method: 'POST', body });
}

export type ReviewDraftDimensionResult = {
  draft_text: string;
  confidence: number;
};

export type ReviewConvertActionItem = {
  action: ReviewCoachingSuggestionAction;
  draft_title: string;
  draft_body?: string;
  ref_task_id?: string | null;
  text?: string;
};

export type ReviewConvertActionsResult = {
  actions: ReviewConvertActionItem[];
};

export async function aiReviewDraftDimension(body: {
  scope?: 'daily' | 'weekly' | 'monthly';
  period_label?: string;
  dimension_title: string;
  column_title?: string | null;
  facts_text?: string;
  existing_text?: string | null;
  user_hint?: string | null;
}): Promise<ReviewDraftDimensionResult> {
  return agentAiRequest(`${AI_PREFIX}/review/draft-dimension`, { method: 'POST', body });
}

export async function aiReviewConvertActions(body: {
  scope?: 'daily' | 'weekly' | 'monthly';
  period_label?: string;
  dimension_title?: string;
  text: string;
  open_items?: { id: string; title: string }[];
}): Promise<ReviewConvertActionsResult> {
  return agentAiRequest(`${AI_PREFIX}/review/convert-actions`, { method: 'POST', body });
}

export type ReviewRewriteDimensionMode = 'tighten' | 'clarify' | 'gentle';

export type ReviewRewriteDimensionResult = {
  text: string;
  change_summary?: string;
};

export type ReviewOutlineItem = {
  dimension_title: string;
  prompts: string[];
};

export type ReviewOutlineResult = {
  headline?: string;
  outline: ReviewOutlineItem[];
};

export async function aiReviewRewriteDimension(body: {
  text: string;
  mode?: ReviewRewriteDimensionMode;
  dimension_title?: string;
  scope?: 'daily' | 'weekly' | 'monthly';
  period_label?: string;
  column_title?: string | null;
}): Promise<ReviewRewriteDimensionResult> {
  return agentAiRequest(`${AI_PREFIX}/review/rewrite-dimension`, { method: 'POST', body });
}

export async function aiReviewOutline(body: {
  scope?: 'daily' | 'weekly';
  period_label?: string;
  facts_text?: string;
  metrics_text?: string | null;
  dimension_titles?: string[];
  open_defect_hint?: string | null;
}): Promise<ReviewOutlineResult> {
  return agentAiRequest(`${AI_PREFIX}/review/outline`, { method: 'POST', body });
}

export type ReviewPeriodSummaryItem = {
  period_label: string;
  tags?: string[];
  title_or_overview?: string;
  defects_preview?: string;
  ideas_preview?: string;
  metrics?: string | null;
};

export type ReviewPeriodInsightsResult = {
  themes: string[];
  recurring_defects: string[];
  tips: string[];
  suggested_actions: ReviewConvertActionItem[];
};

export async function aiReviewPeriodInsights(body: {
  scope?: 'weekly' | 'monthly';
  periods?: ReviewPeriodSummaryItem[];
  aggregate_metrics?: string | null;
}): Promise<ReviewPeriodInsightsResult> {
  return agentAiRequest(`${AI_PREFIX}/review/period-insights`, { method: 'POST', body });
}

export type ReviewTemplateCopyColumn = {
  dimension_title: string;
  column_title: string;
  placeholder: string;
  hint?: string;
};

export type ReviewSuggestTemplateCopyResult = {
  columns: ReviewTemplateCopyColumn[];
};

export async function aiReviewSuggestTemplateCopy(body: {
  scope?: 'daily' | 'weekly' | 'monthly';
  dimension_titles?: string[];
  user_goal?: string;
}): Promise<ReviewSuggestTemplateCopyResult> {
  return agentAiRequest(`${AI_PREFIX}/review/suggest-template-copy`, { method: 'POST', body });
}

export type ReviewModuleKey = 'health' | 'tasks' | 'finance' | 'life_road';

export type ReviewModuleObservationResult = {
  observation: string;
  tips?: string[];
};

export async function aiReviewModuleObservation(body: {
  module_key: ReviewModuleKey;
  scope?: 'daily' | 'weekly' | 'monthly';
  period_label?: string;
  facts_text: string;
}): Promise<ReviewModuleObservationResult> {
  return agentAiRequest(`${AI_PREFIX}/review/module-observation`, { method: 'POST', body });
}
