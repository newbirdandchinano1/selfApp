/**
 * 页面 load 防抖 + inflight 去重（3.A.2）。
 * 只做调度，不决定是否 REST / cacheOnly；编排见 page-api-session + use-page-api-sync。
 * 契约：PAGE_API_CONTRACT.md —— 业务禁止私自复制本文件逻辑。
 */

const PAGE_FOCUS_DEBOUNCE_MS = 350;

const inflightPageLoads = new Map<string, Promise<unknown>>();
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

export type GuardedPageLoadOpts = {
  /** focus 触发时防抖（默认 true） */
  debounce?: boolean;
  /** 跳过去重，强制新请求（下拉刷新等） */
  force?: boolean;
};

function clearDebounceTimer(pageKey: string): void {
  const timer = debounceTimers.get(pageKey);
  if (timer) {
    clearTimeout(timer);
    debounceTimers.delete(pageKey);
  }
}

/**
 * 同一 pageKey 进行中的加载复用同一 Promise；focus 场景默认 350ms 防抖。
 */
export function runGuardedPageApiLoad<T>(
  pageKey: string,
  fn: () => Promise<T>,
  opts?: GuardedPageLoadOpts,
): Promise<T> {
  const key = pageKey.trim();
  if (!key) return fn();

  const debounce = opts?.debounce ?? false;
  const force = opts?.force ?? false;

  if (debounce && !force) {
    return new Promise<T>((resolve, reject) => {
      clearDebounceTimer(key);
      const timer = setTimeout(() => {
        debounceTimers.delete(key);
        void runGuardedPageApiLoad(key, fn, { force: false })
          .then(resolve)
          .catch(reject);
      }, PAGE_FOCUS_DEBOUNCE_MS);
      debounceTimers.set(key, timer);
    });
  }

  if (!force) {
    const existing = inflightPageLoads.get(key);
    if (existing) return existing as Promise<T>;
  } else {
    clearDebounceTimer(key);
  }

  const promise = fn().finally(() => {
    if (inflightPageLoads.get(key) === promise) {
      inflightPageLoads.delete(key);
    }
  });
  inflightPageLoads.set(key, promise);
  return promise;
}

export function cancelPendingPageApiLoad(pageKey: string): void {
  clearDebounceTimer(pageKey.trim());
}
