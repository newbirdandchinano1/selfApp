/**
 * 表级 CRUD 分派：appDomainCreateRecord / Update / Delete / Get / List（3.B.4 按域拆分）。
 *
 * 保持与原单文件一致的 switch(table) 表面，具体实现委托给各域模块。
 */

import { type ApiListQueryOpts, type ApiListResponse } from '@/lib/api/query';

import { AppDomainFallbackError } from './util';
import * as recipes from './recipes';
import * as memos from './memos';
import * as health from './health';
import * as finance from './finance';
import * as wish from './wish-board';
import * as wardrobe from './wardrobe';

async function appDomainCreateRecord<T = unknown>(
  table: string,
  row: Record<string, unknown>,
  opts?: { signal?: AbortSignal },
): Promise<T> {
  const signal = opts?.signal;
  switch (table) {
    case 'recipe_categories':
      return recipes.createRecipeCategory<T>(row, signal);
    case 'recipe_items':
      return recipes.createRecipeItem<T>(row, signal);
    case 'memos':
      return memos.createMemo<T>(row, signal);
    case 'health_records':
      return health.createHealthIntake<T>(row, signal);
    case 'weight_logs':
      return health.createWeightLog<T>(row, signal);
    case 'wish_board_items':
      return wish.createWishBoardItem<T>(row, signal);
    case 'finance_transactions':
      return finance.createFinanceTransaction<T>(row, signal);
    case 'wardrobe_closets':
      return wardrobe.createWardrobeCloset<T>(row, signal);
    case 'wardrobe_categories':
      return wardrobe.createWardrobeCategory<T>(row, signal);
    case 'wardrobe_items':
      return wardrobe.createWardrobeItem<T>(row, signal);
    case 'wardrobe_occasions':
      return wardrobe.createWardrobeOccasion<T>(row, signal);
    case 'wardrobe_outfits':
      return wardrobe.createWardrobeOutfit<T>(row, signal);
    case 'wardrobe_outfit_items':
      return wardrobe.createWardrobeOutfitItem<T>(row, signal);
    case 'wardrobe_wear_logs':
      return wardrobe.createWardrobeWearLog<T>(row, signal);
    case 'wardrobe_option_values':
      return wardrobe.createWardrobeOptionValue<T>(row, signal);
    case 'wardrobe_body_profile':
      return wardrobe.createWardrobeBodyProfile<T>(row, signal);
    default:
      throw new Error(`表「${table}」无 App 专用创建接口`);
  }
}

async function appDomainUpdateRecord<T = unknown>(
  table: string,
  id: string,
  row: Record<string, unknown>,
  opts?: { signal?: AbortSignal; method?: 'PUT' | 'PATCH' },
): Promise<T> {
  const signal = opts?.signal;
  switch (table) {
    case 'recipe_categories':
      return recipes.updateRecipeCategory<T>(id, row, { signal });
    case 'recipe_items':
      return recipes.updateRecipeItem<T>(id, row, { signal });
    case 'memos':
      return memos.updateMemo<T>(id, row, { signal });
    case 'wish_board_items':
      return wish.updateWishBoardItem<T>(id, row, { signal });
    case 'health_records':
      return health.updateHealthIntake<T>(id, row, opts);
    case 'weight_logs':
      return health.updateWeightLog<T>(id, row, { signal });
    case 'finance_transactions':
      return finance.updateFinanceTransaction<T>(id, row, opts);
    case 'wardrobe_closets':
      return wardrobe.updateWardrobeCloset<T>(id, row, { signal });
    case 'wardrobe_categories':
      return wardrobe.updateWardrobeCategory<T>(id, row, { signal });
    case 'wardrobe_items':
      return wardrobe.updateWardrobeItem<T>(id, row, opts);
    case 'wardrobe_occasions':
      return wardrobe.updateWardrobeOccasion<T>(id, row, { signal });
    case 'wardrobe_outfits':
      return wardrobe.updateWardrobeOutfit<T>(id, row, opts);
    case 'wardrobe_outfit_items':
      return wardrobe.updateWardrobeOutfitItem<T>(id, row, { signal });
    case 'wardrobe_option_values':
      return wardrobe.updateWardrobeOptionValue<T>(id, row, { signal });
    case 'wardrobe_body_profile':
      return wardrobe.updateWardrobeBodyProfile<T>(id, row, { signal });
    case 'wardrobe_wear_logs':
      throw new Error('穿着日志禁止直接更新，请走 /wardrobe/wear/* 或删除后重建');
    default:
      throw new Error(`表「${table}」无 App 专用更新接口`);
  }
}

async function appDomainDeleteRecord(
  table: string,
  id: string,
  opts?: { signal?: AbortSignal; expectedRev?: number | null; mutationId?: string | null },
): Promise<void> {
  const signal = opts?.signal;
  const qs = new URLSearchParams();
  if (opts?.mutationId) qs.set('mutation_id', opts.mutationId);
  if (opts?.expectedRev != null && Number.isFinite(opts.expectedRev)) {
    qs.set('expected_rev', String(opts.expectedRev));
  }
  const q = qs.toString() ? `?${qs.toString()}` : '';
  switch (table) {
    case 'recipe_categories':
      return recipes.deleteRecipeCategory(id, q, signal);
    case 'recipe_items':
      return recipes.deleteRecipeItem(id, q, signal);
    case 'memos':
      return memos.deleteMemo(id, q, signal);
    case 'wish_board_items':
      return wish.deleteWishBoardItem(id, q, signal);
    case 'health_records':
      return health.deleteHealthRecord(id, q, signal);
    case 'finance_transactions':
      return finance.deleteFinanceTransaction(id, q, signal);
    case 'wardrobe_closets':
      return wardrobe.deleteWardrobeCloset(id, q, signal);
    case 'wardrobe_categories':
      return wardrobe.deleteWardrobeCategory(id, q, signal);
    case 'wardrobe_items':
      return wardrobe.deleteWardrobeItem(id, q, signal);
    case 'wardrobe_occasions':
      return wardrobe.deleteWardrobeOccasion(id, q, signal);
    case 'wardrobe_outfits':
      return wardrobe.deleteWardrobeOutfit(id, q, signal);
    case 'wardrobe_outfit_items':
      return wardrobe.deleteWardrobeOutfitItem(id, q, signal);
    case 'wardrobe_wear_logs':
      return wardrobe.deleteWardrobeWearLog(id, q, signal);
    case 'wardrobe_option_values':
      return wardrobe.deleteWardrobeOptionValue(id, q, signal);
    case 'wardrobe_body_profile':
      throw new Error('身材档案无删除接口，请用 PUT 清空字段');
    default:
      throw new Error(`表「${table}」无 App 专用删除接口`);
  }
}

async function appDomainGetRecord<T extends Record<string, unknown>>(
  table: string,
  id: string,
  opts?: { signal?: AbortSignal },
): Promise<T> {
  const signal = opts?.signal;
  switch (table) {
    case 'recipe_items':
      return recipes.getRecipeItem<T>(id, signal);
    case 'memos':
      return memos.getMemo<T>(id, signal);
    case 'wardrobe_items':
      return wardrobe.getWardrobeItem<T>(id, signal);
    case 'wardrobe_outfits':
      return wardrobe.getWardrobeOutfit<T>(id, signal);
    case 'recipe_categories':
    case 'health_records':
    case 'wish_board_items':
    case 'wardrobe_closets':
    case 'wardrobe_categories':
    case 'wardrobe_occasions':
    case 'wardrobe_outfit_items':
    case 'wardrobe_wear_logs':
    case 'wardrobe_option_values':
    case 'wardrobe_body_profile':
      throw new AppDomainFallbackError(table, 'get');
    default:
      throw new Error(`表「${table}」无 App 专用详情接口`);
  }
}

async function appDomainListRecords<T extends Record<string, unknown>>(
  table: string,
  opts?: ApiListQueryOpts & { signal?: AbortSignal },
): Promise<ApiListResponse<T> | null> {
  switch (table) {
    case 'recipe_categories':
      return recipes.listRecipeCategories<T>(opts);
    case 'recipe_items':
      return recipes.listRecipeItems<T>(opts);
    case 'memos':
      return memos.listMemos<T>(opts);
    case 'health_records':
      return health.listHealthRecords<T>(opts);
    case 'weight_logs':
      return health.listWeightLogs<T>(opts);
    case 'wish_board_items':
      return wish.listWishBoardItems<T>(opts);
    case 'wardrobe_closets':
      return wardrobe.listWardrobeClosets<T>(opts);
    case 'wardrobe_categories':
      return wardrobe.listWardrobeCategories<T>(opts);
    case 'wardrobe_items':
      return wardrobe.listWardrobeItems<T>(opts);
    case 'wardrobe_occasions':
      return wardrobe.listWardrobeOccasions<T>(opts);
    case 'wardrobe_outfits':
      return wardrobe.listWardrobeOutfits<T>(opts);
    case 'wardrobe_option_values':
      return wardrobe.listWardrobeOptionValues<T>(opts);
    case 'wardrobe_body_profile':
      return wardrobe.listWardrobeBodyProfile<T>(opts);
    case 'wardrobe_outfit_items':
    case 'wardrobe_wear_logs':
      return null;
    default:
      return null;
  }
}

export {
  appDomainCreateRecord,
  appDomainUpdateRecord,
  appDomainDeleteRecord,
  appDomainGetRecord,
  appDomainListRecords,
};
