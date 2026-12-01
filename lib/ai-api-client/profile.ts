/**
 * Agent AI endpoints：我的页 / profile + life-road
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';

export type ProfilePersonaDraftMode = 'write' | 'polish' | 'shorten';

export type ProfilePersonaDraftJson = {
  persona_portrait: string;
  keyword_hints: string[];
  confidence: number;
};

export async function aiProfilePersonaDraft(body: {
  text?: string;
  current_persona?: string;
  mode?: ProfilePersonaDraftMode;
  gender?: string;
  lifestyle?: string;
  goal?: string;
  dietary_summary?: string;
}): Promise<ProfilePersonaDraftJson> {
  return agentAiRequest(`${AI_PREFIX}/profile/persona-draft`, { method: 'POST', body });
}

export type ProfileWeekRhythmInsightItemJson = {
  title: string;
  body: string;
};

export type ProfileWeekRhythmOpenHint = 'tasks' | 'review' | 'life-road' | 'wish-board';

export type ProfileWeekRhythmInsightsJson = {
  insights: ProfileWeekRhythmInsightItemJson[];
  suggestion: string;
  open_hint: ProfileWeekRhythmOpenHint | null;
};

export async function aiProfileWeekRhythmInsights(body: {
  week?: Record<string, number | string | boolean | null>;
  road_focus_line?: string;
  wish_gap_line?: string;
  persona_one_liner?: string;
  today_ymd?: string;
}): Promise<ProfileWeekRhythmInsightsJson> {
  return agentAiRequest(`${AI_PREFIX}/profile/week-rhythm-insights`, { method: 'POST', body });
}

export type LifeRoadPlanAcceptanceItemJson = {
  text: string;
};

export type LifeRoadPlanNodeJson = {
  kind: 'year' | 'quarter' | 'month' | string;
  title: string;
  note: string | null;
  quarter: number | null;
  month: number | null;
  calendar_year?: number;
  parent_hint: number | null;
  acceptance_items: LifeRoadPlanAcceptanceItemJson[];
};

export type LifeRoadPlanFromDirectionJson = {
  year_theme: string | null;
  nodes: LifeRoadPlanNodeJson[];
};

export async function aiLifeRoadPlanFromDirection(body: {
  body: string;
  year_theme?: string;
  calendar_year?: number;
  existing_node_titles?: string[];
  preference?: string;
}): Promise<LifeRoadPlanFromDirectionJson> {
  return agentAiRequest(`${AI_PREFIX}/life-road/plan-from-direction`, { method: 'POST', body });
}

// --- 我的页 P1：验收 / 节点更新 / nudge / 识图 / 关联 ---

export type LifeRoadAcceptanceDraftJson = {
  acceptance_items: LifeRoadPlanAcceptanceItemJson[];
};

export async function aiLifeRoadAcceptanceDraft(body: {
  title: string;
  note?: string;
  kind?: string;
  existing_acceptance?: string[];
  direction_body?: string;
}): Promise<LifeRoadAcceptanceDraftJson> {
  return agentAiRequest(`${AI_PREFIX}/life-road/acceptance-draft`, { method: 'POST', body });
}

export type LifeRoadNodeUpdatePatchJson = {
  status?: 'on_track' | 'paused' | 'arrived' | 'dropped' | string;
  title?: string;
  note?: string | null;
  acceptance_items?: LifeRoadPlanAcceptanceItemJson[];
};

export async function aiLifeRoadParseNodeUpdate(body: {
  text: string;
  node?: Record<string, unknown>;
}): Promise<LifeRoadNodeUpdatePatchJson> {
  return agentAiRequest(`${AI_PREFIX}/life-road/parse-node-update`, { method: 'POST', body });
}

export type ProfileFillChipKey = 'persona' | 'dietary' | 'birthday' | 'body';

export type ProfileCompletenessNudgeJson = {
  primary_chip: ProfileFillChipKey | string;
  reason: string;
  example_fill: string;
};

export async function aiProfileCompletenessNudge(body: {
  fill_chips?: Array<Record<string, unknown>>;
  filled_summary?: Record<string, unknown>;
  completeness_percent?: number;
}): Promise<ProfileCompletenessNudgeJson> {
  return agentAiRequest(`${AI_PREFIX}/profile/completeness-nudge`, { method: 'POST', body });
}

export type LifeRoadParseFromImageJson = {
  direction_body: string | null;
  year_theme: string | null;
  nodes: LifeRoadPlanNodeJson[];
};

export async function aiLifeRoadParseFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
  calendar_year?: number;
}): Promise<LifeRoadParseFromImageJson> {
  return agentAiRequest(`${AI_PREFIX}/life-road/parse-from-image`, { method: 'POST', body });
}

export type LifeRoadSuggestLinksJson = {
  suggested_task_ids: string[];
  suggested_habit_ids: string[];
  suggested_project_ids: string[];
  reason: string;
};

export async function aiLifeRoadSuggestLinks(body: {
  focus_node?: Record<string, unknown>;
  candidate_tasks?: Array<{ id: string; title?: string }>;
  candidate_habits?: Array<{ id: string; title?: string }>;
  candidate_projects?: Array<{ id: string; title?: string }>;
}): Promise<LifeRoadSuggestLinksJson> {
  return agentAiRequest(`${AI_PREFIX}/life-road/suggest-links`, { method: 'POST', body });
}

// --- 我的页 P2：体重短评 / 履历短评 / 通知文案 / 季末回顾 ---

export type ProfileWeightCommentJson = {
  comment: string;
  caution: string | null;
};

export async function aiProfileWeightComment(body: {
  points: Array<{ ymd: string; kg: number }>;
  goal?: string;
  height_cm?: number;
}): Promise<ProfileWeightCommentJson> {
  return agentAiRequest(`${AI_PREFIX}/profile/weight-comment`, { method: 'POST', body });
}

export type ProfileCompletionLogCommentJson = {
  comment: string;
};

export async function aiProfileCompletionLogComment(body: {
  project_title: string;
  archive_summary?: string;
  duration_label?: string;
  points_delta?: number;
  source?: string;
}): Promise<ProfileCompletionLogCommentJson> {
  return agentAiRequest(`${AI_PREFIX}/profile/completion-log-comment`, {
    method: 'POST',
    body,
  });
}

export type ProfileNotificationCopyItemJson = {
  identifier: string;
  fingerprint: string;
  title: string;
  body: string;
};

export type ProfileNotificationCopyJson = {
  copies: ProfileNotificationCopyItemJson[];
};

export async function aiProfileNotificationCopy(body: {
  items: Array<{
    identifier: string;
    fingerprint: string;
    context_block: string;
    fallback_title?: string;
    fallback_body?: string;
  }>;
}): Promise<ProfileNotificationCopyJson> {
  return agentAiRequest(`${AI_PREFIX}/profile/notification-copy`, { method: 'POST', body });
}

export type LifeRoadPeriodReviewJson = {
  review: string;
  highlights: string[];
  next_theme_draft: string | null;
  open_hint: string | null;
};

export async function aiLifeRoadPeriodReview(body: {
  period: string;
  calendar_year?: number;
  quarter?: number;
  direction_body?: string;
  year_theme?: string;
  status_counts?: Record<string, number>;
  arrived_titles?: string[];
  node_summaries?: Array<Record<string, unknown>>;
}): Promise<LifeRoadPeriodReviewJson> {
  return agentAiRequest(`${AI_PREFIX}/life-road/period-review`, { method: 'POST', body });
}
