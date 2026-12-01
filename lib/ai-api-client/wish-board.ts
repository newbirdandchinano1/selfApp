/**
 * Agent AI endpoints：心愿板 / wish-board
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';
import type {
  WishBoardAiCandidate,
  WishBoardAiSummaryItem,
  WishBoardCoachUnlockJson,
  WishBoardDraftFromImageJson,
  WishBoardDraftFromTextJson,
  WishBoardIncentiveStrength,
  WishBoardInsightsJson,
  WishBoardSuggestConditionsJson,
  WishBoardSuggestCostJson,
  WishBoardSuggestNextJson,
} from '@/lib/assistant/ai-types';

/** 心愿板：草稿 / 估分 / 解锁文案（确认后再 create；兑换永不经 Agent） */
export async function aiWishBoardDraftFromText(body: {
  text: string;
  balance?: number;
  icon_keys?: string[];
  recent_titles?: string[];
}): Promise<WishBoardDraftFromTextJson> {
  return agentAiRequest(`${AI_PREFIX}/wish-board/draft-from-text`, { method: 'POST', body });
}

export async function aiWishBoardSuggestCost(body: {
  title: string;
  description_text?: string;
  wish_type?: 'once' | 'repeat';
  balance?: number;
  month_earned?: number;
  existing_costs?: number[];
  incentive_strength?: WishBoardIncentiveStrength;
  recent_redeem_count?: number;
}): Promise<WishBoardSuggestCostJson> {
  return agentAiRequest(`${AI_PREFIX}/wish-board/suggest-cost`, { method: 'POST', body });
}

export async function aiWishBoardCoachUnlock(body: {
  wish_title: string;
  eligibility?: {
    points_ok?: boolean;
    cost_points?: number;
    balance?: number;
    pending?: { kind: string; id: string; title: string; missing?: boolean }[];
    checks_summary?: string;
  };
}): Promise<WishBoardCoachUnlockJson> {
  return agentAiRequest(`${AI_PREFIX}/wish-board/coach-unlock`, { method: 'POST', body });
}

export async function aiWishBoardSuggestConditions(body: {
  title: string;
  description_text?: string;
  wish_type?: 'once' | 'repeat';
  cost_points?: number;
  projects?: WishBoardAiCandidate[];
  tasks?: WishBoardAiCandidate[];
  todos?: WishBoardAiCandidate[];
  habits?: WishBoardAiCandidate[];
  current_net_worth?: number;
}): Promise<WishBoardSuggestConditionsJson> {
  return agentAiRequest(`${AI_PREFIX}/wish-board/suggest-conditions`, { method: 'POST', body });
}

export async function aiWishBoardDraftFromImage(body: {
  image_base64: string;
  image_mime_type?: string;
  supplement_text?: string;
  balance?: number;
  icon_keys?: string[];
}): Promise<WishBoardDraftFromImageJson> {
  return agentAiRequest(`${AI_PREFIX}/wish-board/draft-from-image`, { method: 'POST', body });
}

export async function aiWishBoardSuggestNext(body: {
  active?: WishBoardAiSummaryItem[];
  redeemed?: WishBoardAiSummaryItem[];
  balance?: number;
  month_earned?: number;
  preference?: string;
  icon_keys?: string[];
  limit?: number;
}): Promise<WishBoardSuggestNextJson> {
  return agentAiRequest(`${AI_PREFIX}/wish-board/suggest-next`, { method: 'POST', body });
}

/** 心愿板健康度洞察（只读 tips；不改分、不改心愿） */
export async function aiWishBoardInsights(body: {
  balance?: number;
  month_earned?: number;
  active?: WishBoardAiSummaryItem[];
  redeemed?: WishBoardAiSummaryItem[];
  waiting_gap_avg?: number;
  repeat_ratio?: number;
  period_label?: string;
}): Promise<WishBoardInsightsJson> {
  return agentAiRequest(`${AI_PREFIX}/wish-board/insights`, { method: 'POST', body });
}
