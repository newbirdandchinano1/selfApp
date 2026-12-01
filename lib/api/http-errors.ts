/**
 * HTTP 传输内核 · 错误类型与信封解析（3.A.1）。
 *
 * 边界：只描述「请求结果长什么样 / 怎么判失败」；不含鉴权、不含 fetch。
 * 超时与重试在 cloud-fetch-retry；业务文案映射经 toUserMessage。
 */

import { toUserMessage } from '@/lib/app-feedback/to-user-message';
import { isAbortError } from '@/lib/cloud-fetch-retry';

export type ApiEnvelope<T> = {
  code: number;
  message: string;
  data: T | null;
};

export class ApiUnauthorizedError extends Error {
  constructor(message = '未登录或 Token 已过期') {
    super(message);
    this.name = 'ApiUnauthorizedError';
  }
}

export class ApiRequestError extends Error {
  readonly httpStatus: number;
  readonly apiCode: number;
  readonly retryable: boolean;
  readonly retryAfterSec?: number;
  readonly data: unknown;

  constructor(
    message: string,
    httpStatus: number,
    apiCode: number,
    opts?: { retryable?: boolean; retryAfterSec?: number; data?: unknown },
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.httpStatus = httpStatus;
    this.apiCode = apiCode;
    this.retryable = opts?.retryable ?? false;
    this.retryAfterSec = opts?.retryAfterSec;
    this.data = opts?.data ?? null;
  }
}

/** 按规范：HTTP 200 且 body.code === 0 为成功 */
export function isApiResponseSuccess(httpStatus: number, apiCode: number): boolean {
  return httpStatus === 200 && apiCode === 0;
}

export function formatApiErrorMessage(err: unknown): string {
  return toUserMessage(err, '操作失败，请稍后重试');
}

export function isApiErrorRetryable(err: unknown): boolean {
  if (err instanceof ApiRequestError) return err.retryable;
  if (err instanceof ApiUnauthorizedError) return true;
  if (isAbortError(err)) return true;
  return true;
}

/** upsert 流程中 POST 409 / 唯一约束冲突，上层会改走 PUT，不应弹全局错误 */
export function isDuplicateRecordApiError(err: unknown): boolean {
  if (!(err instanceof ApiRequestError)) return false;
  if (err.httpStatus === 409) {
    const data = err.data;
    if (data && typeof data === 'object' && (data as { conflict?: boolean }).conflict === true) {
      return false;
    }
    if (/tombstone|expected_rev|版本冲突|已删除（tombstone）/.test(err.message)) return false;
    return true;
  }
  return /已存在|duplicate|唯一字段冲突/.test(err.message);
}

function serializeUnknownError(err: unknown): string {
  if (err instanceof Error) {
    const lines = [`${err.name}: ${err.message}`];
    if (typeof err.stack === 'string' && err.stack.trim()) lines.push(err.stack);
    return lines.join('\n');
  }
  try {
    return JSON.stringify(err, null, 2);
  } catch {
    return String(err);
  }
}

export function serializeApiErrorForDiagnostic(err: unknown): string {
  return serializeUnknownError(err);
}

export async function parseResponseBody(res: Response): Promise<{ parsed: unknown; text: string }> {
  const text = await res.text().catch(() => '');
  if (!text.trim()) return { parsed: null, text: '' };

  // 诊断日志：记录大响应的大小，帮助排查截断问题
  if (text.length > 50_000) {
    const contentLength = res.headers.get('Content-Length');
    console.log(
      `[api] 响应体大小: ${text.length} 字符` +
        (contentLength != null ? ` (Content-Length: ${contentLength})` : '') +
        ` ${res.url?.slice(-60)}`,
    );
  }

  try {
    return { parsed: JSON.parse(text) as unknown, text };
  } catch {
    // 首字符非 JSON（HTML/网关页/明文）或响应被截断
    const contentLength = res.headers.get('Content-Length');
    const head = text.trim().slice(0, 80).replace(/\s+/g, ' ');
    console.warn('[api] JSON 解析失败', {
      status: res.status,
      textLength: text.length,
      contentLength: contentLength ?? 'unknown',
      textHead: head,
      textTail: text.slice(-200),
    });
    const looksHtml = /^\s*</.test(text);
    throw new ApiRequestError(
      looksHtml
        ? `接口返回了非 JSON（疑似 HTML/网关错误，HTTP ${res.status}）`
        : `JSON 解析失败（HTTP ${res.status}，${text.length} 字符）：${head || '(空)'}`,
      res.status,
      -1,
      { retryable: true },
    );
  }
}

export function extractEnvelope(parsed: unknown): ApiEnvelope<unknown> | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const o = parsed as Record<string, unknown>;
  if (typeof o.code !== 'number') return null;
  return {
    code: o.code,
    message: typeof o.message === 'string' ? o.message : '',
    data: (o.data ?? null) as unknown,
  };
}
