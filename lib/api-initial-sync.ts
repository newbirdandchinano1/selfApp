import { Platform } from 'react-native';

import { REST_INITIAL_SYNC_META_KEY, writeAppMeta } from '@/lib/api-local-bootstrap';

export { REST_INITIAL_SYNC_META_KEY } from '@/lib/api-local-bootstrap';

export type InitialSyncProgress = {
  phase: 'preparing' | 'warming' | 'done';
  tableIndex: number;
  tableCount: number;
  tableLabel?: string;
};

export type InitialSyncResult = {
  ran: boolean;
  ok: boolean;
  skippedReason?: 'web';
  error?: string;
  /** Phase 4：仅 G1 就绪即放行时为 true；后台组仍可能继续 */
  coreOnly?: boolean;
};

/**
 * 首启 REST/bootstrap 闸门。
 * Phase 4+：首组（home/health，默认 Tab）灌完即可 resolve 放行开屏；其余组后台继续，全部成功后再写 REST_INITIAL_SYNC meta。
 */
export async function runInitialRestSyncIfNeeded(opts?: {
  signal?: AbortSignal;
  onProgress?: (progress: InitialSyncProgress) => void;
}): Promise<InitialSyncResult> {
  const report = (progress: InitialSyncProgress) => opts?.onProgress?.(progress);

  if (Platform.OS === 'web') {
    report({ phase: 'done', tableIndex: 0, tableCount: 0 });
    return { ran: false, ok: true, skippedReason: 'web' };
  }

  report({ phase: 'preparing', tableIndex: 0, tableCount: 0 });
  report({ phase: 'warming', tableIndex: 0, tableCount: 0 });

  return await new Promise<InitialSyncResult>((resolve) => {
    let settled = false;

    const settle = (result: InitialSyncResult) => {
      if (settled) return;
      settled = true;
      report({ phase: 'done', tableIndex: 0, tableCount: 0 });
      resolve(result);
    };

    void (async () => {
      try {
        const { bootstrapIfNeeded } = await import('@/lib/sync-bootstrap');
        const ok = await bootstrapIfNeeded({
          signal: opts?.signal,
          onCoreReady: () => {
            // home/health 首组完成：先放行 UI，不阻塞等任务/财务等后台组
            settle({ ran: true, ok: true, coreOnly: true });
          },
        });
        if (ok) {
          await writeAppMeta(REST_INITIAL_SYNC_META_KEY, '1');
        } else if (settled) {
          console.warn('[api-initial-sync] 后台 snapshot 未完成（UI 已放行），可稍后重试 bootstrap');
        }
        settle({ ran: true, ok });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn('[api-initial-sync] 首启同步失败', e);
        settle({ ran: true, ok: false, error: msg });
      }
    })();
  });
}
