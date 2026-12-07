/**
 * HTTP 传输内核 · 请求入口（3.A.1）。
 *
 * 职责：路径规范化、Bearer 注入、队列、写蒙层、信封成功判定后返回 data。
 * 超时/退避 → cloud-fetch-retry；错误类型 → http-errors；鉴权 → http-auth。
 * 业务 endpoints / CRUD 由此调用；领域接口请放 api/endpoints/*。
 *
 * 边界文档见同目录 HTTP_KERNEL.md。
 */

import {
  clearApiAuthToken,
  getApiBaseUrl,
} from '@/lib/api-config';
import { mapTableRowForMysqlApiUpload } from '@/lib/api-mysql-column-map';
import { formatWallClockDatetimeLocal, normalizeRecordForMysqlApi } from '@/lib/api-mysql-datetime';
import {
  type ApiUploadSlimOptions,
  slimRecordForMysqlApi,
} from '@/lib/api-mysql-payload';
import { enqueueApiRequest, type ApiRequestPriority } from '@/lib/api-request-queue';
import { fetchWithTimeoutAndRetry, isAbortError, throwIfAborted } from '@/lib/cloud-fetch-retry';
import { PAGE_API_RETRY } from '@/lib/page-api-timeouts';

import { apiLogin, ensureApiLoggedIn } from '@/lib/api/http-auth';
import {
  ApiErrorCode,
  ApiRequestError,
  ApiUnauthorizedError,
  extractEnvelope,
  isApiResponseSuccess,
  parseResponseBody,
} from '@/lib/api/http-errors';

export {
  ApiErrorCode,
  ApiRequestError,
  ApiUnauthorizedError,
  extractEnvelope,
  formatApiErrorMessage,
  isApiErrorRetryable,
  isApiResponseSuccess,
  isDuplicateRecordApiError,
  isGenericWriteForbiddenApiError,
  isInsufficientBalanceApiError,
  isWishBoardBusinessApiError,
  parseResponseBody,
  serializeApiErrorForDiagnostic,
  type ApiEnvelope,
  type ApiErrorCodeValue,
} from '@/lib/api/http-errors';

export { apiLogin, ensureApiLoggedIn } from '@/lib/api/http-auth';

export function prepareRowBodyForApi(
  table: string,
  row: Record<string, unknown>,
  opts?: ApiUploadSlimOptions,
): Record<string, unknown> {
  const mapped = mapTableRowForMysqlApiUpload(table, row);
  const normalized = normalizeRecordForMysqlApi(mapped, table) as Record<string, unknown>;
  /**
   * 积分钱包服务端用 updated_at 乐观锁，库内多为会话时区墙上时钟。
   * 通用 normalize 会把时间收成 UTC，东八区下会固定「旧 8 小时」而被永久拒绝。
   */
  if (table === 'points_wallet') {
    normalized.updated_at = formatWallClockDatetimeLocal(new Date());
  }
  return slimRecordForMysqlApi(normalized, opts);
}

type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  skipAuth?: boolean;
  retryOnUnauthorized?: boolean;
  /** 单次请求超时毫秒数，bootstrap 等大响应用更大的值 */
  perAttemptTimeoutMs?: number;
  /** 覆盖默认重试次数（读默认 PAGE_API_RETRY；写超时不重试） */
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  /** 全局队列优先级：P1 用 high，P3 用 low */
  priority?: ApiRequestPriority;
  /**
   * 不触发全局「正在同步数据…」全屏蒙层（后台任务、页面内自有 loading 时使用）。
   * Agent `/api/v1/ai/*` 与备忘 `ai-review` 默认视为耗时长的非阻塞请求，也会跳过蒙层。
   */
  skipGlobalLoading?: boolean;
  /**
   * 绕过全局 API 并发队列（天气 / 星座等附属通道），避免占满槽位拖慢页面主数据请求。
   */
  skipQueue?: boolean;
};

/** App API 正式前缀。遗留 `/api/*`（非 `/api/admin`）在请求前改写到此前缀。 */
export const APP_API_PREFIX = '/api/app';

/**
 * 将遗留 App 路径 `/api/...` 规范为 `/api/app/...`。
 * 已是 `/api/app` / `/api/admin` 或绝对 URL 时原样返回。
 */
export function normalizeAppApiPath(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const q = path.indexOf('?');
  const pathname = q >= 0 ? path.slice(0, q) : path;
  const query = q >= 0 ? path.slice(q) : '';
  if (pathname === '/api/app' || pathname.startsWith('/api/app/')) return path;
  if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) return path;
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    const rest = pathname === '/api' ? '' : pathname.slice('/api'.length);
    return `${APP_API_PREFIX}${rest}${query}`;
  }
  return path;
}

export async function apiRequest<T = unknown>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const baseUrl = await getApiBaseUrl();
  const normalizedPath = normalizeAppApiPath(path);
  const url = normalizedPath.startsWith('http')
    ? normalizedPath
    : `${baseUrl}${normalizedPath.startsWith('/') ? '' : '/'}${normalizedPath}`;
  const method = options.method ?? 'GET';
  const retryOnUnauthorized = options.retryOnUnauthorized ?? true;
  // 长耗时推理类 POST：不占 CRUD 写槽、不挂同步蒙层（场景 AI 已走 Agent；此处覆盖备忘落库点评等）
  const isLongAiStylePost =
    /\/api(?:\/app)?\/ai(?:\/|$)/.test(normalizedPath) ||
    /\/api\/v1\/ai(?:\/|$)/.test(normalizedPath) ||
    /\/memos\/[^/]+\/ai-review(?:\?|$)/.test(normalizedPath);
  const queueKind: 'read' | 'write' =
    method === 'GET' || isLongAiStylePost ? 'read' : 'write';

  const runOnce = async (token: string | null): Promise<T> => {
    throwIfAborted(options.signal);
    const started = Date.now();

    const headers: Record<string, string> = {};
    if (!options.skipAuth && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    try {
      const { getOrCreateDeviceId } = await import('@/lib/device-id');
      headers['X-Device-Id'] = await getOrCreateDeviceId();
    } catch {
      /* device id 非关键路径 */
    }

    let requestBody: string | undefined;
    if (options.body !== undefined && options.body !== null) {
      // 已是 JSON 文本则不再二次 stringify（否则服务端收到的是字符串而非对象）
      requestBody =
        typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      headers['Content-Type'] = 'application/json';
    }

    const isRead = method === 'GET' || isLongAiStylePost;
    const res = await fetchWithTimeoutAndRetry(
      url,
      {
        method,
        headers,
        ...(requestBody !== undefined ? { body: requestBody } : {}),
      },
      {
        signal: options.signal,
        perAttemptTimeoutMs: options.perAttemptTimeoutMs,
        maxAttempts: options.maxAttempts ?? PAGE_API_RETRY.maxAttempts,
        baseDelayMs: options.baseDelayMs ?? PAGE_API_RETRY.baseDelayMs,
        maxDelayMs: options.maxDelayMs ?? PAGE_API_RETRY.maxDelayMs,
        // 非幂等写：禁止因单次超时自动重试；429/503 仍可按 maxAttempts 退避
        retryOnTimeout: isRead,
      },
    );

    const { parsed, text } = await parseResponseBody(res);
    // Phase 0：DEV 慢请求 / 错误带 duration，便于和 [cloud-fetch] 对照（不刷成功快路径）
    // POST 409 = upsert 先建后改；PUT/PATCH 409 = OCC rebase（上层 applyPushOccConflict），勿 WARN 刷屏
    const isExpectedEmpty =
      (res.status === 404 &&
        (normalizedPath.includes('/app_settings/') ||
          normalizedPath.includes('/finance_accounts/') ||
          /\/pages\/tasks\/bootstrap-v2(?:\?|$)/.test(normalizedPath))) ||
      (res.status === 409 &&
        (method === 'POST' || method === 'PUT' || method === 'PATCH'));
    if (
      __DEV__ &&
      !isExpectedEmpty &&
      (res.status >= 400 || Date.now() - started >= 500)
    ) {
      console.warn('[api]', method, normalizedPath, {
        status: res.status,
        durationMs: Date.now() - started,
      });
    } else if (__DEV__ && isExpectedEmpty) {
      console.debug('[api]', method, normalizedPath, {
        status: res.status,
        durationMs: Date.now() - started,
        note: 'expected_empty_or_upsert',
      });
    }

    const envelope = extractEnvelope(parsed);

    if (res.status === 401) {
      await clearApiAuthToken();
      const message = envelope?.message?.trim() || '请先登录';
      throw new ApiUnauthorizedError(message);
    }

    if (res.status === 413 || /entity too large/i.test(text)) {
      throw new ApiRequestError(
        envelope?.message?.trim() || 'request entity too large',
        413,
        envelope?.code ?? -1,
      );
    }

    if (!envelope) {
      throw new ApiRequestError(
        `接口响应格式异常：HTTP ${res.status}`,
        res.status,
        -1,
        { retryable: res.status >= 500 },
      );
    }

    if (!isApiResponseSuccess(res.status, envelope.code)) {
      const retryable =
        res.status === 429 ||
        res.status === 500 ||
        res.status === 502 ||
        res.status === 503;
      let retryAfterSec: number | undefined;
      if (res.status === 429 || res.status === 503) {
        const ra = res.headers.get('Retry-After');
        if (ra != null && /^\d+$/.test(ra.trim())) {
          retryAfterSec = parseInt(ra.trim(), 10);
        } else if (res.status === 503) {
          retryAfterSec = 1;
        }
      }
      const requestError = new ApiRequestError(
        envelope.message || `请求失败：HTTP ${res.status}`,
        res.status,
        envelope.code,
        { retryable, retryAfterSec, data: envelope.data },
      );

      // PUT/PATCH/DELETE OCC：服务端永远最新。对齐本地后有行则当成功返回，禁止弹「其他设备」。
      // POST 409 仍留给上层走「先建后改 / 唯一冲突」分支，这里不吞。
      if (method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
        const looksOcc =
          envelope.code === ApiErrorCode.CONFLICT_OCC ||
          (res.status === 409 &&
            envelope.data &&
            typeof envelope.data === 'object' &&
            (envelope.data as { conflict?: boolean }).conflict === true) ||
          (res.status === 409 &&
            /tombstone|expected_rev|版本冲突|已删除（tombstone）/i.test(
              envelope.message || '',
            ));
        if (looksOcc) {
          try {
            const { takeServerOnOccConflict } = await import('@/lib/sync-occ-server-wins');
            const absorbed = await takeServerOnOccConflict(requestError);
            if (absorbed.handled) {
              if (method === 'DELETE') return null as T;
              if (!absorbed.tombstone && absorbed.row) return absorbed.row as T;
              // tombstone 或无 row：本地已对齐；抛静默错误，反馈层不 Toast
              const silent = new ApiRequestError(
                'OCC_SERVER_WINS',
                409,
                ApiErrorCode.CONFLICT_OCC,
                { data: { conflict: true, silentOcc: true, ...(absorbed.tombstone ? { kind: 'tombstone' } : {}) } },
              );
              silent.name = 'OccServerWinsError';
              throw silent;
            }
          } catch (absorbErr) {
            if (
              absorbErr instanceof ApiRequestError &&
              absorbErr.name === 'OccServerWinsError'
            ) {
              throw absorbErr;
            }
            // absorb 失败则回落原 409
          }
        }
      }

      throw requestError;
    }

    if (__DEV__ && text && res.status >= 400) {
      console.warn('[api]', method, normalizedPath, text);
    }

    return envelope.data as T;
  };

  const execute = async (): Promise<T> => {
    const runAuth = async (): Promise<T> => {
      try {
        // 已在外层队列内：登录不再入队，避免写队列重入死锁
        const token = options.skipAuth
          ? null
          : await ensureApiLoggedIn({ signal: options.signal, skipQueue: true });
        return await runOnce(token);
      } catch (e) {
        if (retryOnUnauthorized && e instanceof ApiUnauthorizedError && !options.skipAuth) {
          await clearApiAuthToken();
          const token = await apiLogin({ signal: options.signal, skipQueue: true });
          return runOnce(token);
        }
        if (isAbortError(e)) throw e;
        throw e;
      }
    };

    const skipOverlay =
      options.skipGlobalLoading === true || isLongAiStylePost;
    if (method !== 'GET' && !skipOverlay) {
      const { withApiWriteLoading, isApiWriteOverlaySuppressed } = await import(
        '@/lib/api-loading-tracker'
      );
      if (!isApiWriteOverlaySuppressed()) {
        return withApiWriteLoading(runAuth);
      }
    }
    return runAuth();
  };

  if (options.skipQueue) return execute();
  return enqueueApiRequest(execute, {
    kind: queueKind,
    priority: options.priority ?? 'normal',
  });
}
