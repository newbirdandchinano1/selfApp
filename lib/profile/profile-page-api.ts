/**
 * 我的 Tab / 画像子页编排（3.B.3）：专用 REST → 灌入本地 SQLite。
 * 心愿 / 备忘 / 菜谱走 endpoints/profile；道路首版仍用通用表 REST（readApiTable）。
 * 边界：只做拉数 + upsert + 必要本地修复；不含 UI 状态。
 * profile-hub-stats 属本地聚合（非 page-api），经 hooks/profile aggregation 消费。
 */
import {
  apiGetProfileMemoList,
  apiGetProfileRecipes,
  apiGetProfileWishBoard,
} from '@/lib/api/endpoints/profile';
import { readApiTable } from '@/lib/api-read';
import {
  asRecordArray,
  fetchPage,
  shouldFetchPageFromApi,
  upsertPageRows,
} from '@/lib/page-api-fetch';

/** @deprecated 请用 shouldFetchPageFromApi */
export function shouldFetchProfileFromApi(): boolean {
  return shouldFetchPageFromApi();
}

/**
 * 备忘录列表子页（memos + memo 域 tags + tag_links）。
 * tags / tag_links 拼盘是子集（仅 memo），禁止 reconcileSnapshot，否则会误删任务侧标签。
 */
export async function fetchProfileMemoList(opts?: {
  signal?: AbortSignal;
  forceRefresh?: boolean;
}): Promise<{ fromApi: boolean }> {
  return fetchPage({
    domain: 'profile',
    op: 'memo-list',
    opts,
    // 子页常不在 PAGE_SCOPE；备忘管理页需软同步覆盖本地
    fetch: (signal) => apiGetProfileMemoList({ signal }),
    apply: async (payload) => {
      await Promise.all([
        upsertPageRows('memos', asRecordArray(payload.memos), { reconcileSnapshot: true }),
        upsertPageRows('tags', asRecordArray(payload.tags)),
        upsertPageRows('tag_links', asRecordArray(payload.tagLinks)),
      ]);
      // 服务端历史缺 domain / 被默认成 task 时，按关联把仅备忘录标签纠正为 memo
      // 缺列 / 启动迁移未完成时不得阻断列表打开
      try {
        const { repairTagDomainsFromLinks } = await import('@/lib/repositories/tags/tag');
        await repairTagDomainsFromLinks();
      } catch (e) {
        if (__DEV__) console.warn('[profile-page-api] repairTagDomainsFromLinks skipped', e);
      }
      return { fromApi: true };
    },
  });
}

/** 心愿板子页 */
export async function fetchProfileWishBoard(opts?: {
  signal?: AbortSignal;
}): Promise<{ fromApi: boolean }> {
  return fetchPage({
    domain: 'profile',
    op: 'wish-board',
    opts,
    fetch: (signal) => apiGetProfileWishBoard({ signal }),
    apply: async (payload) => {
      await Promise.all([
        upsertPageRows('points_wallet', asRecordArray(payload.pointsWallet ?? payload.wallet)),
        upsertPageRows('wish_board_items', asRecordArray(payload.items ?? payload.wishBoardItems)),
        upsertPageRows('points_ledger', asRecordArray(payload.pointsLedger ?? payload.ledger)),
      ]);
      return { fromApi: true };
    },
  });
}

/** 我的菜谱子页 */
export async function fetchProfileRecipes(opts?: {
  signal?: AbortSignal;
  serverFallback?: boolean;
}): Promise<{ fromApi: boolean }> {
  return fetchPage({
    domain: 'profile',
    op: 'recipes',
    opts,
    fetch: (signal) => apiGetProfileRecipes({ signal }),
    apply: async (payload) => {
      await Promise.all([
        upsertPageRows('recipe_categories', asRecordArray(payload.categories)),
        upsertPageRows('recipe_items', asRecordArray(payload.items ?? payload.recipes)),
      ]);
      return { fromApi: true };
    },
  });
}

/**
 * 我的道路：首版用通用表 REST 灌缓存（无专用 page API）。
 * 供 tabs/profile 与道路子页进入时调用。
 */
export async function fetchProfileLifeRoad(opts?: {
  serverFallback?: boolean;
}): Promise<{ fromApi: boolean }> {
  const serverFallback = opts?.serverFallback ?? true;
  await Promise.all([
    readApiTable('life_directions', { serverFallback }),
    readApiTable('life_road_nodes', { serverFallback }),
    readApiTable('life_bets', { serverFallback }).catch(() => undefined),
  ]);
  return { fromApi: true };
}
