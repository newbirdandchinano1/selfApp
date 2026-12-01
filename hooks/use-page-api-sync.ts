/**
 * 页面级加载 React 门面（3.A.2）。
 *
 * 契约：cacheOnly / dirty / wrapLoad 语义见 `@/lib/PAGE_API_CONTRACT.md`。
 * 业务 Hook 只应使用本文件的 wrapLoad / usePagePullRefresh，禁止私自复制 guard+body+finalize。
 */

import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router/react-navigation';

import { useRegisterApiLoadingRetry } from '@/hooks/use-register-api-loading-retry';
import { usePullToRefresh, type UsePullToRefreshResult } from '@/hooks/use-pull-to-refresh';

import { clearActivePageApiKey, setActivePageApiKey } from '@/lib/page-api-active';
import {
  clearPageLoadedInSession,
  finalizePageLoadSession,
  hasPageLoadedInSession,
  hasPageLoadedFromServer,
  markPageLoadedFromServer,
  notifyPageDataChanged,
  resetPageApiSession,
  resolvePageApiReadOpts,
  runPageLoadBody,
} from '@/lib/page-api-session';
import { runGuardedPageApiLoad } from '@/lib/page-api-load-guard';

export type PageWrapLoadResult = {
  ok: boolean;
  restFailed: boolean;
  /** 契约上恒为 false；保留字段兼容旧调用方解构 */
  cacheOnly: boolean;
  fnResult: boolean | void | Record<string, unknown>;
};

/**
 * 页面数据加载：默认只读 SQLite。
 * 是否与服务器对齐由 cursor + bootstrap_done + 行字段 / SyncManager 决定，不由本 hook 的 cacheOnly。
 */
export function usePageApiSync(pageKey: string) {
  const [, setSynced] = useState(() => hasPageLoadedFromServer(pageKey));

  useFocusEffect(
    useCallback(() => {
      setActivePageApiKey(pageKey);
      return () => clearActivePageApiKey(pageKey);
    }, [pageKey]),
  );

  const getReadOpts = useCallback(
    (forceRefresh?: boolean) => resolvePageApiReadOpts(pageKey, forceRefresh),
    [pageKey],
  );

  const wrapLoad = useCallback(
    async (
      fn: () => Promise<boolean | void | Record<string, unknown>>,
      forceRefresh = false,
    ): Promise<PageWrapLoadResult> => {
      const readOpts = resolvePageApiReadOpts(pageKey, forceRefresh);

      const execute = async (): Promise<PageWrapLoadResult> => {
        const { ok, restFailed } = await runPageLoadBody(pageKey, fn, readOpts, forceRefresh);
        finalizePageLoadSession(pageKey, readOpts, ok, restFailed);
        if (ok !== false && !restFailed) {
          setSynced(true);
        }
        return {
          ok: ok !== false,
          restFailed,
          cacheOnly: readOpts.cacheOnly,
          fnResult: ok === false ? false : ok,
        };
      };

      // 一律经 guard：会话内 focus 防抖；forceRefresh 去重跳过
      return runGuardedPageApiLoad(pageKey, execute, {
        debounce: !forceRefresh && hasPageLoadedInSession(pageKey),
        force: forceRefresh,
      });
    },
    [pageKey],
  );

  const markSynced = useCallback(() => {
    markPageLoadedFromServer(pageKey);
    setSynced(true);
  }, [pageKey]);

  const resetSync = useCallback(() => {
    resetPageApiSession(pageKey);
    setSynced(false);
  }, [pageKey]);

  const readOpts = resolvePageApiReadOpts(pageKey);

  return {
    cacheOnly: readOpts.cacheOnly,
    getReadOpts,
    wrapLoad,
    markSynced,
    resetSync,
    /** 子页写入后通知祖先：清会话标记，下次聚焦重读本地 SQLite */
    notifyAncestorsDataChanged: () => notifyPageDataChanged(pageKey),
  };
}

/**
 * 下拉刷新：SyncManager pull / bootstrap 后重读 SQLite（不 forceRefresh 打 page REST）。
 */
export function usePagePullRefresh(
  pageKey: string,
  reload: (forceRefresh?: boolean) => Promise<void>,
): UsePullToRefreshResult {
  useRegisterApiLoadingRetry(reload);

  const refreshFromApi = useCallback(async () => {
    clearPageLoadedInSession(pageKey);
    const { refreshFromUser } = await import('@/lib/sync-manager');
    await refreshFromUser();
    await reload(false);
  }, [pageKey, reload]);

  return usePullToRefresh(refreshFromApi);
}
