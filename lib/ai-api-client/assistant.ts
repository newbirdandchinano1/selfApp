/**
 * Agent AI endpoints：全局助手 / assistant
 * 路径对齐 AI_API.md；仅 HTTP+DTO，无页面编排。
 */
import { AI_PREFIX, agentAiRequest } from './transport';

/** 全局助手 L2：单轮万能路由 */
export type AssistantRouteResult = {
  reply_text?: string;
  cards: unknown[];
  routed_domains: string[];
};

export async function aiAssistantRoute(body: {
  text?: string;
  image_base64?: string;
  image_mime_type?: string;
  brief_context?: unknown;
  locale?: string;
}): Promise<AssistantRouteResult> {
  return agentAiRequest<AssistantRouteResult>(`${AI_PREFIX}/assistant/route`, {
    method: 'POST',
    body,
  });
}

/** 全局助手 L2：多轮改草稿 / 澄清 */
export type AssistantTurnResult = {
  session_id: string;
  reply_text?: string;
  cards: unknown[];
};

export async function aiAssistantTurn(body: {
  session_id?: string;
  message: string;
  history?: unknown[];
  brief_context?: unknown;
  pending_cards?: unknown[];
  locale?: string;
}): Promise<AssistantTurnResult> {
  return agentAiRequest<AssistantTurnResult>(`${AI_PREFIX}/assistant/turn`, {
    method: 'POST',
    body,
  });
}

/** 全局助手 L2：跨域编排（P2-1） */
export type AssistantComposeResult = {
  reply_text?: string;
  cards: unknown[];
  composed_domains: string[];
};

export async function aiAssistantCompose(body: {
  goal: string;
  brief_context: unknown;
  allowed_domains?: string[];
  locale?: string;
}): Promise<AssistantComposeResult> {
  return agentAiRequest<AssistantComposeResult>(`${AI_PREFIX}/assistant/compose`, {
    method: 'POST',
    body,
  });
}
