import {
  formatApiErrorMessage,
  isApiErrorRetryable,
  isDuplicateRecordApiError,
} from '@/lib/api-client';
import {
  beginAppLoading,
  clearAppLoadingError,
  endAppLoading,
  forceResetAppLoading,
  getAppLoadingError,
  getAppLoadingPendingCount,
  invokeFocusedAppLoadingRetryTarget,
  isAppLoadingActive,
  registerAppLoadingRetryTarget,
  setAppLoadingError,
  subscribeAppLoading,
  type AppLoadingErrorState,
} from '@/lib/app-feedback/loading-shell';
import {
  isOccConflictFeedbackNoise,
  isServerBusyError,
} from '@/lib/app-feedback/to-user-message';
import { isPageApiAbortError, shouldReportPageApiError } from '@/lib/page-api-error-kind';

export type ApiLoadingErrorState = AppLoadingErrorState;

export const getApiLoadingPendingCount = getAppLoadingPendingCount;
export const isApiLoadingActive = isAppLoadingActive;
export const getApiLoadingError = getAppLoadingError;
export const subscribeApiLoading = subscribeAppLoading;
export const clearApiLoadingError = clearAppLoadingError;
export const beginApiLoading = beginAppLoading;
export const endApiLoading = endAppLoading;
export const forceResetApiLoading = forceResetAppLoading;
export const registerApiLoadingRetryTarget = registerAppLoadingRetryTarget;

export function reportApiLoadingError(err: unknown): void {
  // 阶段 D3：Abort 不报错；429/503 短退避；OCC 已按服务端对齐 —— 均勿刷屏
  if (
    isPageApiAbortError(err) ||
    !shouldReportPageApiError(err) ||
    isServerBusyError(err) ||
    isOccConflictFeedbackNoise(err)
  ) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[api-loading] suppressed:', formatApiErrorMessage(err));
    }
    return;
  }
  setAppLoadingError({
    message: formatApiErrorMessage(err),
    retryable: isApiErrorRetryable(err),
  });
}

export async function withApiLoading<T>(fn: () => Promise<T>): Promise<T> {
  beginApiLoading();
  try {
    const result = await fn();
    clearApiLoadingError();
    return result;
  } catch (e) {
    if (!isDuplicateRecordApiError(e)) {
      reportApiLoadingError(e);
    }
    throw e;
  } finally {
    endApiLoading();
  }
}

/** 不触发全局加载蒙层的 API 调用（如健康页骨架屏自行展示加载态） */
export async function withSilentApiLoading<T>(fn: () => Promise<T>): Promise<T> {
  return fn();
}

/** 增删改等写请求：与读请求共用全局蒙层与错误提示 */
export async function withApiWriteLoading<T>(fn: () => Promise<T>): Promise<T> {
  return withApiLoading(fn);
}

/** 后台脏表推送等：抑制 apiRequest 内逐条写蒙层，避免连闪/假死 */
let suppressWriteOverlayDepth = 0;

export function isApiWriteOverlaySuppressed(): boolean {
  return suppressWriteOverlayDepth > 0;
}

export async function withSuppressedApiWriteOverlay<T>(fn: () => Promise<T>): Promise<T> {
  suppressWriteOverlayDepth += 1;
  try {
    return await fn();
  } finally {
    suppressWriteOverlayDepth = Math.max(0, suppressWriteOverlayDepth - 1);
  }
}

/** 加载失败或超时后重试：重置计数、作废进行中的 REST 读、清空页面同步标记并触发当前聚焦页 reload */
export async function retryStuckApiLoading(): Promise<void> {
  clearApiLoadingError();
  forceResetApiLoading();
  const { invalidateAllInflightApiTableFetches } = await import('@/lib/api-read');
  invalidateAllInflightApiTableFetches();
  const { resetPageApiSession, clearPageLoadedInSession } = await import('@/lib/page-api-session');
  clearPageLoadedInSession();
  resetPageApiSession(undefined, { force: true });
  invokeFocusedAppLoadingRetryTarget();
}
