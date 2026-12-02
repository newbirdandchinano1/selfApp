/**
 * Cloud API 调用的网络层：超时、指数退避重试、AbortSignal（进入后台中止）。
 *
 * Phase 0：DEV 下仅对超时 / 429 / 503 / 重试与慢请求打轻量日志（path、status、attempt、durationMs）。
 */

/** Phase 1：常规默认总 attempt ≤ 3；AI 等长请求由调用方覆盖 */
const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 500;
/** page 路径短退避；长请求可显式传更大 maxDelayMs */
const DEFAULT_MAX_DELAY_MS = 3_000;
/**
 * 默认单次超时 15s；页面 core/habits/heatmap 等由 PAGE_API_TIMEOUTS_MS 覆盖。
 */
const DEFAULT_PER_ATTEMPT_TIMEOUT_MS = 15_000;
/** DEV 慢请求日志阈值，避免刷屏 */
const DEV_SLOW_REQUEST_MS = 500;

function shortPath(url: string): string {
  try {
    const u = new URL(url);
    return `${u.pathname}${u.search}`;
  } catch {
    const q = url.indexOf('?');
    const bare = q >= 0 ? url.slice(0, q) : url;
    const slash = bare.indexOf('/', bare.indexOf('://') >= 0 ? bare.indexOf('://') + 3 : 0);
    return (slash >= 0 ? bare.slice(slash) : bare).slice(0, 160);
  }
}

function isDevPerfLogEnabled(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

function logCloudFetch(
  event: string,
  detail: {
    path: string;
    attempt: number;
    maxAttempts: number;
    durationMs: number;
    status?: number;
    waitMs?: number;
    reason?: string;
  },
): void {
  if (!isDevPerfLogEnabled()) return;
  console.warn('[cloud-fetch]', event, detail);
}

export function isAbortError(e: unknown): boolean {
  if (typeof DOMException !== 'undefined' && e instanceof DOMException && e.name === 'AbortError') return true;
  if (e instanceof Error && e.name === 'AbortError') return true;
  return false;
}

export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  throwIfAborted(signal);
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(t);
      if (signal) signal.removeEventListener('abort', onAbort);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const t = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) {
      if (signal.aborted) {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function clampDelay(base: number, attempt: number, maxDelay: number): number {
  const raw = base * 2 ** Math.max(0, attempt - 1);
  const jitter = 0.85 + Math.random() * 0.3;
  return Math.min(Math.round(raw * jitter), maxDelay);
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function isTransientNetworkFailure(e: unknown): boolean {
  if (isAbortError(e)) return false;
  if (e instanceof TypeError) return true;
  if (e instanceof Error) {
    const m = `${e.message} ${e.cause ?? ''}`.toLowerCase();
    if (
      m.includes('network') ||
      m.includes('failed to fetch') ||
      m.includes('network request failed') ||
      m.includes('timeout') ||
      m.includes('econnreset') ||
      m.includes('enotfound') ||
      m.includes('etimedout') ||
      m.includes('eai_again') ||
      m.includes('tls') ||
      m.includes('ssl')
    ) {
      return true;
    }
  }
  return false;
}

export type CloudFetchRetryOptions = {
  signal?: AbortSignal;
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  perAttemptTimeoutMs?: number;
  /**
   * 单次 perAttempt 超时是否可重试。
   * 写请求应传 false（非幂等写禁止因超时自动重试）。
   * 429/503 等状态码重试不受此开关影响。
   */
  retryOnTimeout?: boolean;
};

/**
 * 带单次请求超时与可重试状态/网络错误的 fetch。
 * 不重试 4xx（除 408/429 等）与 2xx；429/503 会尊重 `Retry-After`（秒）上限 120s。
 */
export async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit,
  options: CloudFetchRetryOptions = {},
): Promise<Response> {
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  const perAttemptTimeoutMs = options.perAttemptTimeoutMs ?? DEFAULT_PER_ATTEMPT_TIMEOUT_MS;
  const retryOnTimeout = options.retryOnTimeout !== false;
  const outerSignal = options.signal;
  const path = shortPath(url);
  const totalStarted = Date.now();

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    throwIfAborted(outerSignal);

    const combined = new AbortController();
    const onOuterAbort = () => combined.abort();
    if (outerSignal) {
      if (outerSignal.aborted) throw new DOMException('Aborted', 'AbortError');
      outerSignal.addEventListener('abort', onOuterAbort);
    }
    const timeoutId = setTimeout(() => combined.abort(), perAttemptTimeoutMs);
    const attemptStarted = Date.now();

    try {
      const res = await fetch(url, {
        ...init,
        signal: combined.signal,
      });
      clearTimeout(timeoutId);
      if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);
      const durationMs = Date.now() - attemptStarted;

      if (isRetryableHttpStatus(res.status) && attempt < maxAttempts) {
        let retryAfterMs = 0;
        // 429 限流 + 503 并发繁忙（业务后端会带 Retry-After: 1）均静默退避，不把瞬时繁忙立刻抛给 UI
        if (res.status === 429 || res.status === 503) {
          const ra = res.headers.get('Retry-After');
          if (ra != null && /^\d+$/.test(ra.trim())) {
            retryAfterMs = Math.min(120_000, Number(ra.trim()) * 1000);
          } else if (res.status === 503) {
            retryAfterMs = 1000;
          }
        }
        await res.text().catch(() => '');
        const wait = Math.max(retryAfterMs, clampDelay(baseDelayMs, attempt, maxDelayMs));
        logCloudFetch(res.status === 429 || res.status === 503 ? 'retry_backoff' : 'retry_http', {
          path,
          attempt,
          maxAttempts,
          durationMs,
          status: res.status,
          waitMs: wait,
        });
        await sleep(wait, outerSignal);
        continue;
      }

      const method = String(init.method ?? 'GET').toUpperCase();
      const isExpectedAppSettingsMiss =
        res.status === 404 && /\/app_settings\//i.test(path);
      // 本地有引用、服务端尚无的账户：GET 404 是 ensure/upsert 预期路径（与 http.ts 对齐）
      const isExpectedFinanceAccountMiss =
        res.status === 404 && /\/finance_accounts\//i.test(path);
      // 后端 TASKS_BOOTSTRAP_V2_ENABLED 未开时探针 404，客户端自动回退分批加载
      const isExpectedBootstrapV2Miss =
        res.status === 404 && /\/pages\/tasks\/bootstrap-v2(?:\?|$)/i.test(path);
      // POST 409：upsert 先建后改；PUT/PATCH 409：OCC rebase —— 均属预期，勿当 response_error 刷屏
      const isExpectedUpsertDuplicate =
        res.status === 409 &&
        (method === 'POST' || method === 'PUT' || method === 'PATCH');
      const isExpectedMiss =
        isExpectedAppSettingsMiss ||
        isExpectedFinanceAccountMiss ||
        isExpectedBootstrapV2Miss;
      // 根路径 / health 探测常因 RTT ≥500ms 误报 slow；单独抬阈值
      const isHealthRootProbe =
        path === '/' ||
        path.startsWith('/?') ||
        path === '/health' ||
        path.startsWith('/health?');
      // AI 推理接口常需数秒，500ms 阈值会误报；抬到 15s
      const isAiInferencePath = /\/api\/v1\/ai\//i.test(path);
      const slowThresholdMs = isHealthRootProbe
        ? Math.max(DEV_SLOW_REQUEST_MS, 3000)
        : isAiInferencePath
          ? Math.max(DEV_SLOW_REQUEST_MS, 15_000)
          : DEV_SLOW_REQUEST_MS;
      if (isExpectedMiss) {
        if (isDevPerfLogEnabled()) {
          console.debug('[cloud-fetch]', 'expected_miss', {
            path,
            attempt,
            maxAttempts,
            durationMs,
            status: res.status,
          });
        }
      } else if (isExpectedUpsertDuplicate) {
        if (isDevPerfLogEnabled()) {
          console.debug('[cloud-fetch]', 'upsert_duplicate', {
            path,
            attempt,
            maxAttempts,
            durationMs,
            status: res.status,
          });
        }
      } else if (res.status >= 400 || durationMs >= slowThresholdMs) {
        logCloudFetch(res.status >= 400 ? 'response_error' : 'slow', {
          path,
          attempt,
          maxAttempts,
          durationMs,
          status: res.status,
        });
      } else if (attempt > 1) {
        logCloudFetch('recovered', {
          path,
          attempt,
          maxAttempts,
          durationMs: Date.now() - totalStarted,
          status: res.status,
        });
      }

      return res;
    } catch (e) {
      clearTimeout(timeoutId);
      if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);
      const durationMs = Date.now() - attemptStarted;

      if (isAbortError(e)) {
        if (outerSignal?.aborted) throw new DOMException('Aborted', 'AbortError');
        lastError = e;
        logCloudFetch('timeout', {
          path,
          attempt,
          maxAttempts,
          durationMs,
          reason: `perAttemptTimeoutMs=${perAttemptTimeoutMs}`,
        });
        if (!retryOnTimeout || attempt >= maxAttempts) {
          throw e;
        }
        const wait = clampDelay(baseDelayMs, attempt, maxDelayMs);
        await sleep(wait, outerSignal);
        continue;
      }

      if (isTransientNetworkFailure(e) && attempt < maxAttempts) {
        lastError = e;
        const wait = clampDelay(baseDelayMs, attempt, maxDelayMs);
        logCloudFetch('retry_network', {
          path,
          attempt,
          maxAttempts,
          durationMs,
          waitMs: wait,
          reason: e instanceof Error ? e.message : String(e),
        });
        await sleep(wait, outerSignal);
        continue;
      }

      throw e;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
