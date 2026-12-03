/**
 * HTTP 传输内核 · 鉴权（3.A.1）。
 *
 * 边界：拿 / 刷新 Bearer Token；登录走 write 队列（可 skipQueue 防重入）。
 * 不负责业务 CRUD；401 清 token 后由 apiRequest 决定是否重登。
 */

import {
  getApiAuthToken,
  getApiBaseUrl,
  getApiPassword,
  getApiUsername,
  setApiAuthToken,
} from '@/lib/api-config';
import { enqueueApiRequest } from '@/lib/api-request-queue';
import { fetchWithTimeoutAndRetry, throwIfAborted } from '@/lib/cloud-fetch-retry';

import {
  ApiRequestError,
  extractEnvelope,
  isApiResponseSuccess,
  parseResponseBody,
} from '@/lib/api/http-errors';
import type { AuthLoginData } from '@/lib/api/types/auth-login';

/** 并发 ensureApiLoggedIn 共用一次登录，避免冷启动多请求各自打 /auth/login */
let loginInflight: Promise<string> | null = null;

export async function apiLogin(opts?: {
  signal?: AbortSignal;
  username?: string;
  password?: string;
  /**
   * 已在 apiRequest 队列内时跳过再入队，避免写队列重入死锁。
   * 独立调用登录仍走 write 队列。
   */
  skipQueue?: boolean;
}): Promise<string> {
  if (loginInflight) return loginInflight;

  const run = async (): Promise<string> => {
    const baseUrl = await getApiBaseUrl();
    const username = opts?.username ?? (await getApiUsername());
    const password = opts?.password ?? (await getApiPassword());

    throwIfAborted(opts?.signal);

    const res = await fetchWithTimeoutAndRetry(
      `${baseUrl}/api/app/auth/login`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      },
      { signal: opts?.signal, perAttemptTimeoutMs: 8_000, maxAttempts: 2 },
    );

    const { parsed } = await parseResponseBody(res);
    const envelope = extractEnvelope(parsed);

    if (!envelope || !isApiResponseSuccess(res.status, envelope.code)) {
      const message = envelope?.message || `登录失败：HTTP ${res.status}`;
      throw new ApiRequestError(message, res.status, envelope?.code ?? -1, {
        retryable: res.status >= 500,
      });
    }

    const token = (envelope.data as AuthLoginData | null)?.token;
    if (!token) {
      throw new ApiRequestError('登录响应缺少 token', res.status, envelope.code);
    }

    await setApiAuthToken(token);
    const { schedulePendingFlushAfterLogin } = await import('@/lib/pending-flush-gate');
    schedulePendingFlushAfterLogin();
    return token;
  };

  const queued = opts?.skipQueue ? run() : enqueueApiRequest(run, { kind: 'write' });
  loginInflight = queued.finally(() => {
    loginInflight = null;
  });
  return loginInflight;
}

export async function ensureApiLoggedIn(opts?: {
  signal?: AbortSignal;
  skipQueue?: boolean;
}): Promise<string> {
  const existing = await getApiAuthToken();
  if (existing) return existing;
  return apiLogin(opts);
}
