/**
 * Agent AI 传输内核：鉴权、信封、超时重试。
 * 仅供 ai-api-client 域模块使用；业务层禁止深路径。
 */
import { getAgentApiKey, getAgentBaseUrl } from '@/lib/assistant/agent-config';
import { ApiRequestError } from '@/lib/api/http';
import { fetchWithTimeoutAndRetry } from '@/lib/cloud-fetch-retry';

export const AI_PREFIX = '/api/v1/ai';
export const AI_TIMEOUT_MS = 120_000;

type AgentEnvelope<T> = {
  code: number;
  message: string;
  data: T | null;
};

function extractEnvelope(parsed: unknown): AgentEnvelope<unknown> | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const o = parsed as Record<string, unknown>;
  if (typeof o.code !== 'number' || typeof o.message !== 'string') return null;
  return { code: o.code, message: o.message, data: (o.data ?? null) as unknown };
}

export async function agentAiRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<T> {
  const baseUrl = await getAgentBaseUrl();
  const apiKey = await getAgentApiKey();
  const method = options.method ?? 'GET';
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    'X-API-Key': apiKey,
  };
  let requestBody: string | undefined;
  if (options.body !== undefined && options.body !== null) {
    requestBody = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    headers['Content-Type'] = 'application/json';
  }

  // 503/繁忙在网络层静默多试几轮，避免场景 AI 把「服务器繁忙」弹到前台
  const res = await fetchWithTimeoutAndRetry(
    url,
    {
      method,
      headers,
      ...(requestBody !== undefined ? { body: requestBody } : {}),
    },
    { perAttemptTimeoutMs: AI_TIMEOUT_MS, maxAttempts: 4, baseDelayMs: 800, maxDelayMs: 8_000 },
  );

  let parsed: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = null;
    }
  }

  const envelope = extractEnvelope(parsed);
  if (!envelope) {
    throw new ApiRequestError(
      `Agent 响应格式异常：HTTP ${res.status}`,
      res.status,
      -1,
      { retryable: res.status >= 500 },
    );
  }

  if (!(res.status === 200 && envelope.code === 0)) {
    throw new ApiRequestError(
      envelope.message || `Agent 请求失败：HTTP ${res.status}`,
      res.status,
      envelope.code,
      {
        retryable: res.status === 500 || res.status === 502 || res.status === 503,
        data: envelope.data,
      },
    );
  }

  return envelope.data as T;
}

export type AiHealthData = {
  ok: boolean;
  model: string;
  latency_ms: number;
};

export async function aiGetHealth(): Promise<AiHealthData> {
  return agentAiRequest<AiHealthData>(`${AI_PREFIX}/health`, { method: 'GET' });
}
