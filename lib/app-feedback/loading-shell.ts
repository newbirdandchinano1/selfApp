/**
 * 全局加载壳计数与错误态（Shared）。
 * Data 层 api-loading-tracker 写入错误文案；UI 订阅展示。
 * 禁止本文件 import api-client / page-api。
 */

type AppLoadingListener = () => void;

export type AppLoadingErrorState = {
  message: string;
  retryable: boolean;
};

let pendingCount = 0;
let loadingError: AppLoadingErrorState | null = null;
const listeners = new Set<AppLoadingListener>();
let focusedRetryTarget: (() => void) | null = null;

function notifyAppLoadingListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getAppLoadingPendingCount(): number {
  return pendingCount;
}

export function isAppLoadingActive(): boolean {
  return pendingCount > 0;
}

export function getAppLoadingError(): AppLoadingErrorState | null {
  return loadingError;
}

export function subscribeAppLoading(listener: AppLoadingListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearAppLoadingError(): void {
  if (!loadingError) return;
  loadingError = null;
  notifyAppLoadingListeners();
}

/** Data 层格式化后再写入，Shared 不依赖 api-client */
export function setAppLoadingError(next: AppLoadingErrorState): void {
  loadingError = next;
  notifyAppLoadingListeners();
}

export function beginAppLoading(): void {
  pendingCount += 1;
  notifyAppLoadingListeners();
}

export function endAppLoading(): void {
  pendingCount = Math.max(0, pendingCount - 1);
  notifyAppLoadingListeners();
}

/** 加载超时或用户重试时强制清零，避免计数与 UI 卡住 */
export function forceResetAppLoading(): void {
  if (pendingCount === 0 && !loadingError) return;
  pendingCount = 0;
  notifyAppLoadingListeners();
}

export function registerAppLoadingRetryTarget(target: () => void): () => void {
  focusedRetryTarget = target;
  return () => {
    if (focusedRetryTarget === target) focusedRetryTarget = null;
  };
}

export function invokeFocusedAppLoadingRetryTarget(): void {
  if (!focusedRetryTarget) return;
  try {
    focusedRetryTarget();
  } catch (e) {
    if (__DEV__) console.warn('[api-loading] focused retry target failed', e);
  }
}
