/**
 * 把本机 life_road_nodes（含月达标清单 extra_data.acceptance_criteria）补传到服务端。
 * 新编辑已是 server-first；本模块清历史「只在本机」的债。
 */
import {
  ApiRequestError,
  apiGetRecord,
  ensureApiLoggedIn,
  isDuplicateRecordApiError,
} from '@/lib/api-client';
import { createViaApiThenCache, patchViaApiThenCache } from '@/lib/api-write-cache';
import { parseAcceptanceCriteria } from '@/lib/life-road/life-road-acceptance';
import { getLifeRoadNodesLocal } from '@/lib/repositories/life-road';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import { attachPushOccFields, newMutationId } from '@/lib/sync-write-meta';

const TABLE = 'life_road_nodes';

const KIND_PUSH_ORDER: Record<string, number> = {
  year: 0,
  quarter: 1,
  month: 2,
  multi: 3,
  farther: 4,
};

function acceptanceFp(extraData: string | null | undefined): string {
  try {
    return JSON.stringify(parseAcceptanceCriteria(extraData));
  } catch {
    return '';
  }
}

function hasAcceptance(extraData: string | null | undefined): boolean {
  return parseAcceptanceCriteria(extraData).length > 0;
}

function toCreatePayload(node: LifeRoadNodeRow): Record<string, unknown> {
  return attachPushOccFields({
    id: node.id,
    kind: node.kind,
    title: node.title,
    note: node.note,
    calendar_year: node.calendar_year,
    quarter: node.quarter,
    month: node.month,
    parent_id: node.parent_id,
    status: node.status,
    sort_order: node.sort_order,
    extra_data: node.extra_data,
    created_at: node.created_at,
    updated_at: node.updated_at,
    mutation_id: node.mutation_id ?? newMutationId(),
  });
}

function toPatchPayload(
  node: LifeRoadNodeRow,
  serverRev: number | null | undefined,
): Record<string, unknown> {
  return attachPushOccFields({
    title: node.title,
    note: node.note,
    status: node.status,
    sort_order: node.sort_order,
    parent_id: node.parent_id,
    extra_data: node.extra_data,
    updated_at: node.updated_at,
    server_rev: serverRev ?? node.server_rev,
    mutation_id: newMutationId(),
  });
}

function needsPush(
  local: LifeRoadNodeRow,
  server: Record<string, unknown> | null,
): 'create' | 'patch' | null {
  if (!server) return 'create';
  const status = String(local.sync_status ?? '');
  if (status === 'pending_create' || status === 'pending_update') return 'patch';
  const serverExtra =
    server.extra_data == null || server.extra_data === ''
      ? null
      : String(server.extra_data);
  if (hasAcceptance(local.extra_data) && acceptanceFp(local.extra_data) !== acceptanceFp(serverExtra)) {
    return 'patch';
  }
  return null;
}

async function fetchServerRow(id: string): Promise<Record<string, unknown> | null> {
  try {
    return await apiGetRecord<Record<string, unknown>>(TABLE, id);
  } catch (e) {
    if (e instanceof ApiRequestError && e.httpStatus === 404) return null;
    throw e;
  }
}

async function pushOne(node: LifeRoadNodeRow): Promise<boolean> {
  const server = await fetchServerRow(node.id);
  const action = needsPush(node, server);
  if (!action) return false;

  if (action === 'create') {
    try {
      await createViaApiThenCache(TABLE, toCreatePayload(node));
    } catch (e) {
      if (!isDuplicateRecordApiError(e)) throw e;
      await patchViaApiThenCache(TABLE, node.id, toPatchPayload(node, node.server_rev));
    }
    return true;
  }

  const serverRev =
    server && server.server_rev != null ? Number(server.server_rev) : node.server_rev;
  await patchViaApiThenCache(TABLE, node.id, toPatchPayload(node, serverRev));
  return true;
}

export type PushLocalLifeRoadNodesResult = {
  attempted: number;
  pushed: number;
  failed: number;
};

let inflight: Promise<PushLocalLifeRoadNodesResult> | null = null;

/**
 * 按年→季→月顺序补传本机道路节点。失败不抛，避免挡 Hub / 复盘。
 */
export async function pushLocalLifeRoadNodesToServer(): Promise<PushLocalLifeRoadNodesResult> {
  if (inflight) return inflight;
  inflight = (async (): Promise<PushLocalLifeRoadNodesResult> => {
    const result: PushLocalLifeRoadNodesResult = { attempted: 0, pushed: 0, failed: 0 };
    try {
      await ensureApiLoggedIn();
    } catch {
      return result;
    }

    let nodes: LifeRoadNodeRow[] = [];
    try {
      nodes = await getLifeRoadNodesLocal();
    } catch {
      return result;
    }

    const ordered = [...nodes].sort((a, b) => {
      const ka = KIND_PUSH_ORDER[a.kind] ?? 9;
      const kb = KIND_PUSH_ORDER[b.kind] ?? 9;
      if (ka !== kb) return ka - kb;
      return String(a.id).localeCompare(String(b.id));
    });

    for (const node of ordered) {
      if (!node.id?.trim()) continue;
      result.attempted += 1;
      try {
        if (await pushOne(node)) result.pushed += 1;
      } catch (e) {
        result.failed += 1;
        if (__DEV__) console.warn('[life-road] push node failed', node.id, e);
      }
    }
    return result;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}

/** 只确保指定年月的月节点（及清单）已在服务端 */
export async function ensureMonthLifeRoadNodeOnServer(
  year: number,
  month: number,
): Promise<boolean> {
  try {
    await ensureApiLoggedIn();
  } catch {
    return false;
  }
  const nodes = await getLifeRoadNodesLocal();
  const monthNode = nodes.find(
    (n) =>
      n.kind === 'month' &&
      n.calendar_year === year &&
      n.month === month &&
      n.status !== 'dropped',
  );
  if (!monthNode) return false;

  const quarter = Math.ceil(month / 3);
  const parents = nodes.filter((n) => {
    if (n.id === monthNode.parent_id) return true;
    if (n.kind === 'year' && n.calendar_year === year) return true;
    if (n.kind === 'quarter' && n.calendar_year === year && n.quarter === quarter) return true;
    return false;
  });
  const ordered = [...parents, monthNode].sort(
    (a, b) => (KIND_PUSH_ORDER[a.kind] ?? 9) - (KIND_PUSH_ORDER[b.kind] ?? 9),
  );

  let ok = true;
  const seen = new Set<string>();
  for (const node of ordered) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    try {
      await pushOne(node);
    } catch (e) {
      ok = false;
      if (__DEV__) console.warn('[life-road] ensure month node failed', node.id, e);
    }
  }
  return ok;
}
