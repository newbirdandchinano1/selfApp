/**
 * 系统级探针。
 */
import { getApiBaseUrl } from '@/lib/api-config';
import { fetchWithTimeoutAndRetry, throwIfAborted } from '@/lib/cloud-fetch-retry';
import {
  extractEnvelope,
  isApiResponseSuccess,
  parseResponseBody,
} from '@/lib/api/http';

/** 成功后拉长探测间隔，避免根/health 慢日志与读槽挤兑 */
const HEALTH_OK_COOLDOWN_MS = 60_000;
let lastHealthOkAt = 0;
let healthInflight: Promise<boolean> | null = null;

export async function apiHealthCheck(opts?: { signal?: AbortSignal }): Promise<boolean> {
  throwIfAborted(opts?.signal);
  if (Date.now() - lastHealthOkAt < HEALTH_OK_COOLDOWN_MS) {
    return true;
  }
  if (healthInflight) return healthInflight;

  const run = (async (): Promise<boolean> => {
    const baseUrl = await getApiBaseUrl();
    throwIfAborted(opts?.signal);
    const res = await fetchWithTimeoutAndRetry(
      `${baseUrl}/health`,
      { method: 'GET' },
      { signal: opts?.signal, maxAttempts: 1 },
    );
    const { parsed } = await parseResponseBody(res);
    const envelope = extractEnvelope(parsed);
    const ok = isApiResponseSuccess(res.status, envelope?.code ?? -1);
    if (ok) lastHealthOkAt = Date.now();
    return ok;
  })();

  healthInflight = run.finally(() => {
    healthInflight = null;
  });
  return healthInflight;
}
