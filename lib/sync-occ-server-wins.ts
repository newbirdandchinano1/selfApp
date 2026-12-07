/**
 * OCC（expected_rev / tombstone）统一策略：服务端永远最新，本地 SERVER_WINS 对齐。
 * 供 http 写路径与增量 push 共用；勿再对用户弹「其他设备更新」。
 */

import {
  isSyncOccConflictApiError,
  occPayloadOf,
} from '@/lib/sync-write-meta';

/** Push/写遇 OCC：强制按服务端 rebase/ack */
export async function applyPushOccConflict(
  table: string,
  pk: string,
  err: unknown,
): Promise<boolean> {
  if (!isSyncOccConflictApiError(err)) return false;
  const payload = occPayloadOf(err);
  const { applyOneEvent, decide, readLocalRowState } = await import('@/lib/sync-apply');
  const event = {
    id: 0,
    table,
    pk,
    op: (payload?.kind === 'tombstone' ? 'delete' : 'upsert') as 'upsert' | 'delete',
    serverRev: payload?.serverRev ?? null,
    mutationId: payload?.mutationId ?? null,
    row: payload?.row ?? null,
  };
  const local = await readLocalRowState(table, pk);
  let decision = decide(local, event);
  // Push 409：本地 server_rev 虚高时 decide 会 IGNORE，pending 永不收敛 → 强制对齐服务端
  if (decision === 'IGNORE' && (event.row || event.op === 'delete')) {
    decision = 'SERVER_WINS';
  }
  await applyOneEvent(table, pk, event, decision);
  return true;
}

export type OccServerWinsResult = {
  handled: boolean;
  row: Record<string, unknown> | null;
  tombstone: boolean;
};

/**
 * 识别 OCC 后按服务端对齐本地。
 * handled=true 且带 row 时，写路径可直接当作成功返回该行。
 */
export async function takeServerOnOccConflict(
  err: unknown,
  fallbackTable?: string,
  fallbackPk?: string,
): Promise<OccServerWinsResult> {
  if (!isSyncOccConflictApiError(err)) {
    return { handled: false, row: null, tombstone: false };
  }
  const payload = occPayloadOf(err);
  const table = String(payload?.table ?? fallbackTable ?? '').trim();
  const pk = String(payload?.pk ?? fallbackPk ?? '').trim();
  if (!table || !pk) {
    return { handled: false, row: null, tombstone: false };
  }

  const ok = await applyPushOccConflict(table, pk, err);
  if (!ok) return { handled: false, row: null, tombstone: false };

  const tombstone = payload?.kind === 'tombstone';
  const row =
    payload?.row && typeof payload.row === 'object' && !Array.isArray(payload.row)
      ? (payload.row as Record<string, unknown>)
      : null;

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.debug('[occ] server-wins absorbed', { table, pk, tombstone, hasRow: Boolean(row) });
  }

  return { handled: true, row, tombstone };
}
