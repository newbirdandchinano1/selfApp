import { makeTimestampEntityId } from '@/lib/entity-id';
import { ensureLocalRowForWrite, requireLocalRowForWrite } from '@/lib/api-local-row';
import { formatWallClockDatetimeLocal } from '@/lib/api-mysql-datetime';
import { readApiRecord, readApiTable } from '@/lib/api-read';
import type { PageApiReadOpts } from '@/lib/page-api-session';
import { DEFAULT_WISH_BOARD_ICON_KEY } from '@/lib/constants/wish-board-icons';
import { notifyPointsMutation } from '@/lib/points-events';
import { assertNonNegativeCostPoints, asPoints } from '@/lib/reward-points';
import { getDatabase } from '../../database.native';
import {
  POINTS_WALLET_ID,
  createPointsLedgerId,
  getLocalPointsBalance,
  getPointsBalance,
  resetPointsBalance,
} from '@/lib/repositories/points/points';
import {
  assertWishDescriptionParts,
  parseWishDescription,
  WISH_DESCRIPTION_TOTAL_MAX,
} from '@/lib/wish-board/wish-description';
import {
  bindWishDescriptionImages,
  releaseRemovedWishImages,
  releaseWishDescriptionImages,
} from '@/lib/wish-board/wish-images';
import { mergeWishBoardLinkUrl, normalizeWishBoardLinkUrl } from '@/lib/wish-board/wish-link';
import {
  assertWishBoardRedeemEligible,
  emptyWishBoardRedeemConditions,
  mergeWishBoardRedeemConditions,
} from './wish-board-redeem-conditions';
import type {
  CreateWishBoardItemInput,
  PointsLedgerRow,
  UpdateWishBoardItemInput,
  WishBoardItemRow,
  WishBoardWishType,
  WishRedeemRecord,
} from './wish-board.types';

export {
  POINTS_WALLET_ID,
  createPointsLedgerId,
  getLocalPointsBalance,
  getPointsBalance,
  resetPointsBalance,
  adjustPointsBalance,
  deletePointsLedgerRecord,
} from '@/lib/repositories/points/points';

export function createWishBoardItemId(): string {
  return makeTimestampEntityId('wbi_', 8);
}

/** 积分钱包/流水审计时间：本地墙上时钟，与服务端 OCC 比较一致（勿用 UTC ISO） */
function pointsAuditNowIso(): string {
  return formatWallClockDatetimeLocal(new Date());
}

function normalizeWishType(raw: unknown): WishBoardWishType {
  return raw === 'repeat' ? 'repeat' : 'once';
}

function normalizeDescription(
  description: string | null | undefined,
  note: string | null | undefined,
): string | null {
  const d = description?.trim();
  if (d) return d;
  const n = note?.trim();
  return n || null;
}

function mapWishBoardRow(row: WishBoardItemRow): WishBoardItemRow {
  const description = normalizeDescription(row.description, row.note);
  return {
    ...row,
    description,
    note: row.note ?? description,
    icon_key: row.icon_key?.trim() || DEFAULT_WISH_BOARD_ICON_KEY,
    wish_type: normalizeWishType(row.wish_type),
    cost_points: asPoints(row.cost_points),
  };
}

function assertWishBoardPayload(input: CreateWishBoardItemInput | UpdateWishBoardItemInput) {
  if ('title' in input && input.title != null) {
    const title = input.title.trim();
    if (!title) throw new Error('请输入心愿名称');
    if (title.length > 80) throw new Error('心愿名称最多 80 字');
  }
  if ('cost_points' in input && input.cost_points != null) {
    assertNonNegativeCostPoints(input.cost_points);
  }
  if ('description' in input && input.description != null) {
    const raw = String(input.description);
    if ([...raw].length > WISH_DESCRIPTION_TOTAL_MAX) {
      throw new Error('描述内容过长');
    }
    assertWishDescriptionParts(parseWishDescription(raw));
  }
  if ('note' in input && input.note != null) {
    const raw = String(input.note);
    if ([...raw].length > WISH_DESCRIPTION_TOTAL_MAX) {
      throw new Error('描述内容过长');
    }
    assertWishDescriptionParts(parseWishDescription(raw));
  }
  if ('wish_type' in input && input.wish_type != null && input.wish_type !== 'once' && input.wish_type !== 'repeat') {
    throw new Error('心愿类型无效');
  }
  if ('link_url' in input && input.link_url != null && String(input.link_url).trim()) {
    normalizeWishBoardLinkUrl(input.link_url);
  }
}
export async function listWishBoardItems(opts?: PageApiReadOpts): Promise<WishBoardItemRow[]> {
  const rows = await readApiTable<WishBoardItemRow>('wish_board_items', {
    serverFallback: true,
    ...opts,
  });
  return rows
    .map(mapWishBoardRow)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      // 基线：一次性在前、重复性在后；同类型内保持 sort_order / updated_at
      // 页面层再按「能否兑换」整体提前，避免可兑的重复心愿排在兑不了的一次性心愿后面
      if (a.wish_type !== b.wish_type) return a.wish_type === 'once' ? -1 : 1;
      return a.sort_order - b.sort_order || b.updated_at.localeCompare(a.updated_at);
    });
}

/**
 * 兑换记录列表：优先 `GET /api/app/wish-board/redeemed`；失败再回退本地流水。
 */
export async function listWishRedeemRecords(opts?: PageApiReadOpts): Promise<WishRedeemRecord[]> {
  if (!opts?.cacheOnly) {
    try {
      const { appWishBoardListRedeemed } = await import('@/lib/api-app-domain');
      const items = await appWishBoardListRedeemed();
      return items
        .map(row => {
          const costFromLedger = Math.abs(asPoints(row.delta));
          const costPoints = asPoints(row.cost_points) || costFromLedger;
          return {
            ledger_id: String(row.ledger_id),
            wish_id: String(row.wish_id),
            title: (row.title ?? '').trim() || '已删除的心愿',
            description: row.description ?? null,
            icon_key: row.icon_key ?? null,
            wish_type: row.wish_type === 'repeat' ? 'repeat' : 'once',
            cost_points: costPoints,
            redeemed_at: row.redeemed_at,
            item_exists: Boolean(row.title || row.status),
            is_fallback: false,
          } satisfies WishRedeemRecord;
        })
        .sort(
          (a, b) =>
            b.redeemed_at.localeCompare(a.redeemed_at) || b.ledger_id.localeCompare(a.ledger_id),
        );
    } catch {
      // fall through
    }
  }

  const [ledgers, items] = await Promise.all([
    readApiTable<PointsLedgerRow>('points_ledger', {
      serverFallback: true,
      ...opts,
    }),
    readApiTable<WishBoardItemRow>('wish_board_items', {
      serverFallback: true,
      ...opts,
    }),
  ]);
  const mappedItems = items.map(mapWishBoardRow);
  const itemMap = new Map(mappedItems.map(row => [row.id, row]));
  const fromLedger: WishRedeemRecord[] = ledgers
    .filter(
      row =>
        row.reason === 'wish_redeem' &&
        row.ref_type === 'wish_board_item' &&
        typeof row.ref_id === 'string' &&
        row.ref_id.trim().length > 0,
    )
    .map(row => {
      const wishId = String(row.ref_id).trim();
      const item = itemMap.get(wishId);
      const costFromLedger = Math.abs(asPoints(row.delta));
      return {
        ledger_id: row.id,
        wish_id: wishId,
        title: item?.title?.trim() || '已删除的心愿',
        description: item?.description ?? null,
        icon_key: item?.icon_key ?? null,
        wish_type: item?.wish_type ?? 'once',
        cost_points: costFromLedger > 0 ? costFromLedger : item?.cost_points ?? 0,
        redeemed_at: row.created_at,
        item_exists: Boolean(item),
        is_fallback: false,
      } satisfies WishRedeemRecord;
    });

  const coveredWishIds = new Set(fromLedger.map(r => r.wish_id));
  const fallbackOnce: WishRedeemRecord[] = mappedItems
    .filter(item => item.status === 'redeemed' && !coveredWishIds.has(item.id))
    .map(item => ({
      ledger_id: `fallback_${item.id}`,
      wish_id: item.id,
      title: item.title,
      description: item.description,
      icon_key: item.icon_key,
      wish_type: item.wish_type,
      cost_points: item.cost_points,
      redeemed_at: item.redeemed_at || item.updated_at,
      item_exists: true,
      is_fallback: true,
    }));

  return [...fromLedger, ...fallbackOnce].sort(
    (a, b) => b.redeemed_at.localeCompare(a.redeemed_at) || b.ledger_id.localeCompare(a.ledger_id),
  );
}

/** 删除「已兑换」中的一条记录：优先专用接口；失败再本地软删。 */
export async function deleteWishRedeemRecord(record: WishRedeemRecord): Promise<void> {
  if (!record.is_fallback) {
    try {
      const { appWishBoardDeleteRedeemed } = await import('@/lib/api-app-domain');
      await appWishBoardDeleteRedeemed({ id: record.wish_id });
      // 本地对齐：软删流水；一次性已兑完则软删心愿行
      const db = await getDatabase();
      const { beginCloudSqliteDirtyIgnoreBatch, endCloudSqliteDirtyIgnoreBatch } = await import(
        '@/lib/cloud-sql-dirty-track'
      );
      beginCloudSqliteDirtyIgnoreBatch();
      try {
        await db.runAsync(`DELETE FROM points_ledger WHERE id = ?`, [record.ledger_id]);
        if (record.wish_type === 'once' && record.item_exists) {
          await db.runAsync(`DELETE FROM wish_board_items WHERE id = ? AND status = 'redeemed'`, [
            record.wish_id,
          ]);
        }
      } finally {
        endCloudSqliteDirtyIgnoreBatch();
      }
      return;
    } catch {
      // fall through to local
    }

    await requireLocalRowForWrite('points_ledger', record.ledger_id, '兑换记录');
    const db = await getDatabase();
    await db.runAsync(
      `UPDATE points_ledger SET
        sync_status = 'pending_delete',
        updated_at = datetime('now')
       WHERE id = ?`,
      [record.ledger_id],
    );
  }

  if (record.wish_type === 'once' && record.item_exists) {
    const item = await getWishBoardItemById(record.wish_id);
    if (item && item.status === 'redeemed') {
      await deleteWishBoardItem(record.wish_id);
    }
  }
}

export async function getWishBoardItemById(id: string): Promise<WishBoardItemRow | null> {
  const row = await readApiRecord<WishBoardItemRow>('wish_board_items', id, { serverFallback: true });
  return row ? mapWishBoardRow(row) : null;
}

function resolveWishBoardExtraData(
  currentExtra: string | null | undefined,
  input: Pick<CreateWishBoardItemInput, 'extra_data' | 'redeem_conditions' | 'link_url'>,
): string | null {
  let extra =
    input.extra_data !== undefined ? input.extra_data : (currentExtra ?? null);
  if (input.redeem_conditions !== undefined) {
    extra = mergeWishBoardRedeemConditions(
      extra,
      input.redeem_conditions ?? emptyWishBoardRedeemConditions(),
    );
  }
  if (input.link_url !== undefined) {
    extra = mergeWishBoardLinkUrl(extra, input.link_url);
  }
  return extra?.trim() ? extra : null;
}

export async function createWishBoardItem(input: CreateWishBoardItemInput): Promise<string> {
  assertWishBoardPayload(input);
  const id = input.id?.trim() || createWishBoardItemId();
  const title = input.title.trim();
  const cost = assertNonNegativeCostPoints(input.cost_points);
  const description = input.description?.trim() ? input.description.trim() : null;
  const iconKey = input.icon_key?.trim() || DEFAULT_WISH_BOARD_ICON_KEY;
  const wishType = normalizeWishType(input.wish_type);
  const sortOrder = input.sort_order ?? 1000;
  const extraData = resolveWishBoardExtraData(null, input);
  const nowLocal = pointsAuditNowIso();

  const { ensureApiLoggedIn } = await import('@/lib/api-client');
  const { appDomainCreateRecord } = await import('@/lib/api-app-domain');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');
  const { invalidateInflightApiTableFetch } = await import('@/lib/api-read');

  const payload = attachPushOccFields({
    id,
    title,
    description,
    note: description,
    icon_key: iconKey,
    wish_type: wishType,
    cost_points: cost,
    status: 'active',
    redeemed_at: null,
    sort_order: sortOrder,
    extra_data: extraData,
    created_at: nowLocal,
    updated_at: nowLocal,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    const serverRow = await appDomainCreateRecord<Record<string, unknown>>(
      'wish_board_items',
      payload,
    );
    assertCrudRowPersisted(serverRow, '心愿');
    await hydrateLocalFromServerRow('wish_board_items', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('心愿', e);
  }

  await bindWishDescriptionImages(id, description);
  invalidateInflightApiTableFetch('wish_board_items');
  return id;
}

export async function updateWishBoardItem(id: string, input: UpdateWishBoardItemInput): Promise<void> {
  assertWishBoardPayload(input);
  const current = await requireLocalRowForWrite<WishBoardItemRow>('wish_board_items', id, '心愿');
  const mapped = mapWishBoardRow(current);
  if (
    mapped.status === 'redeemed' &&
    (input.title != null || input.cost_points != null || input.redeem_conditions !== undefined)
  ) {
    throw new Error('已兑换的心愿不可再改名称、积分或兑换条件');
  }

  const title = input.title != null ? input.title.trim() : mapped.title;
  const cost =
    input.cost_points != null ? assertNonNegativeCostPoints(input.cost_points) : mapped.cost_points;
  const description =
    input.description !== undefined
      ? input.description?.trim()
        ? input.description.trim()
        : null
      : input.note !== undefined
        ? input.note?.trim()
          ? input.note.trim()
          : null
        : mapped.description;
  const iconKey =
    input.icon_key !== undefined
      ? input.icon_key?.trim() || DEFAULT_WISH_BOARD_ICON_KEY
      : mapped.icon_key;
  const wishType =
    input.wish_type !== undefined ? normalizeWishType(input.wish_type) : mapped.wish_type;
  const sortOrder = input.sort_order ?? mapped.sort_order;
  const status = input.status ?? mapped.status;
  const redeemedAt =
    input.redeemed_at !== undefined ? input.redeemed_at : mapped.redeemed_at;
  const extraData = resolveWishBoardExtraData(mapped.extra_data, input);
  const nowLocal = pointsAuditNowIso();

  const { ensureApiLoggedIn, ApiRequestError } = await import('@/lib/api-client');
  const { appDomainUpdateRecord, appDomainCreateRecord } = await import('@/lib/api-app-domain');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');
  const { invalidateInflightApiTableFetch } = await import('@/lib/api-read');

  const db = await getDatabase();
  const localOcc = db
    ? await db.getFirstAsync<{
        server_rev?: number | null;
        sync_status?: string | null;
      }>(`SELECT server_rev, sync_status FROM wish_board_items WHERE id = ? LIMIT 1`, [id])
    : null;

  const payload = attachPushOccFields({
    id,
    title,
    description,
    note: description,
    icon_key: iconKey,
    wish_type: wishType,
    cost_points: cost,
    status,
    redeemed_at: redeemedAt,
    sort_order: sortOrder,
    extra_data: extraData,
    created_at: mapped.created_at,
    updated_at: nowLocal,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    const neverSynced = localOcc?.sync_status === 'pending_create';
    if (neverSynced) {
      serverRow = await appDomainCreateRecord<Record<string, unknown>>('wish_board_items', payload);
    } else {
      try {
        serverRow = await appDomainUpdateRecord<Record<string, unknown>>(
          'wish_board_items',
          id,
          payload,
        );
      } catch (updateErr) {
        if (!(updateErr instanceof ApiRequestError) || updateErr.httpStatus !== 404) {
          throw updateErr;
        }
        serverRow = await appDomainCreateRecord<Record<string, unknown>>(
          'wish_board_items',
          payload,
        );
      }
    }
    assertCrudRowPersisted(serverRow, '心愿');
    await hydrateLocalFromServerRow('wish_board_items', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('心愿', e);
  }

  if (input.description !== undefined || input.note !== undefined) {
    await releaseRemovedWishImages(mapped.description, description);
    await bindWishDescriptionImages(id, description);
  }
  invalidateInflightApiTableFetch('wish_board_items');
}

export async function deleteWishBoardItem(id: string): Promise<void> {
  const wishId = id.trim();
  if (!wishId) throw new Error('缺少心愿 id');
  const existing = await getWishBoardItemById(wishId);
  const local = await ensureLocalRowForWrite('wish_board_items', wishId);
  const neverSynced =
    local &&
    typeof local === 'object' &&
    (local as { sync_status?: string }).sync_status === 'pending_create';

  if (!neverSynced) {
    const { appWishBoardDeleteItem } = await import('@/lib/api-app-domain');
    const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
    const { ApiRequestError } = await import('@/lib/api-client');
    try {
      await appWishBoardDeleteItem(wishId);
    } catch (e) {
      if (!(e instanceof ApiRequestError) || e.httpStatus !== 404) {
        throw formatServerFirstWriteError('心愿删除', e);
      }
    }
  }

  const db = await getDatabase();
  const { beginCloudSqliteDirtyIgnoreBatch, endCloudSqliteDirtyIgnoreBatch } = await import(
    '@/lib/cloud-sql-dirty-track'
  );
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.runAsync(`DELETE FROM wish_board_items WHERE id = ?`, [wishId]);
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
  if (existing?.description) {
    await releaseWishDescriptionImages(existing.description);
  }
  const { invalidateInflightApiTableFetch } = await import('@/lib/api-read');
  invalidateInflightApiTableFetch('wish_board_items');
}

/**
 * 兑换心愿：`POST /api/app/wish-board/redeem` 成功后再刷新本地钱包/心愿状态。
 * 失败直接抛错，禁止本地 pending 假成功。
 */
export async function redeemWishBoardItem(id: string): Promise<{ balance: number }> {
  // 本地先校验绑定条件，避免服务端未支持多重条件时误兑
  const preItem = mapWishBoardRow(
    await requireLocalRowForWrite<WishBoardItemRow>('wish_board_items', id, '心愿'),
  );
  if (preItem.wish_type === 'once' && preItem.status === 'redeemed') {
    throw new Error('该心愿已兑换');
  }
  const preBalance = await getLocalPointsBalance();
  await assertWishBoardRedeemEligible(preItem, preBalance);
  const costPoints = asPoints(preItem.cost_points);

  const { appWishBoardRedeem } = await import('@/lib/api-app-domain');
  const { formatServerFirstWriteError } = await import('@/lib/api/server-first-write');
  let result: { balance?: number; item?: Record<string, unknown> };
  try {
    result = await appWishBoardRedeem(id);
  } catch (e) {
    const { isWishBoardBusinessApiError } = await import('@/lib/api/http-errors');
    if (isWishBoardBusinessApiError(e)) throw e;
    if (
      e instanceof Error &&
      /积分不足|已兑换|不存在|无效|未完成|兑换条件|绑定/.test(e.message)
    ) {
      throw e;
    }
    throw formatServerFirstWriteError('心愿兑换', e);
  }

  const balance = asPoints(result.balance);
  const nowIso = pointsAuditNowIso();
  const db = await getDatabase();
  const { beginCloudSqliteDirtyIgnoreBatch, endCloudSqliteDirtyIgnoreBatch } = await import(
    '@/lib/cloud-sql-dirty-track'
  );
  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await db.runAsync(
      `INSERT OR IGNORE INTO points_wallet (id, balance, created_at, updated_at, sync_status)
       VALUES (?, ?, ?, ?, 'synced')`,
      [POINTS_WALLET_ID, balance, nowIso, nowIso],
    );
    await db.runAsync(
      `UPDATE points_wallet SET balance = ?, updated_at = ?, sync_status = 'synced' WHERE id = ?`,
      [balance, nowIso, POINTS_WALLET_ID],
    );

    const serverItem = result.item;
    if (serverItem && typeof serverItem === 'object') {
      const status = serverItem.status === 'redeemed' ? 'redeemed' : 'active';
      const redeemedAt =
        typeof serverItem.redeemed_at === 'string' ? serverItem.redeemed_at : nowIso;
      await db.runAsync(
        `UPDATE wish_board_items SET
          status = ?,
          redeemed_at = ?,
          updated_at = ?,
          sync_status = 'synced'
         WHERE id = ?`,
        [status, redeemedAt, nowIso, id],
      );
    } else if (preItem.wish_type === 'repeat') {
      await db.runAsync(
        `UPDATE wish_board_items SET
          status = 'active', redeemed_at = ?, updated_at = ?, sync_status = 'synced'
         WHERE id = ?`,
        [nowIso, nowIso, id],
      );
    } else {
      await db.runAsync(
        `UPDATE wish_board_items SET
          status = 'redeemed', redeemed_at = ?, updated_at = ?, sync_status = 'synced'
         WHERE id = ?`,
        [nowIso, nowIso, id],
      );
    }
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }
  const appliedDelta = asPoints(balance - preBalance);
  notifyPointsMutation({
    balance,
    delta: appliedDelta !== 0 ? appliedDelta : costPoints !== 0 ? -costPoints : undefined,
  });
  return { balance };
}

/** 兑换语义别名：与 grant/adjust 并列的 PointsService 入口 */
export const redeemPoints = redeemWishBoardItem;
