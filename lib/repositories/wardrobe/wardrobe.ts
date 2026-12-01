/**
 * 衣橱仓库兼容门面（3.C.6）。
 * 实现已拆到 wardrobe-normalize / wardrobe-wear / wardrobe-reads；writes 见 wardrobe-writes。
 * 调用方继续 `from '@/lib/repositories/wardrobe/wardrobe'`。
 */
export { WARDROBE_DEFAULT_CLOSET_ID, normalizeWardrobeRowForLocal } from './wardrobe-normalize';
export type {
  WardrobeWearDay,
  WardrobeWearWeek,
  WardrobeMineWearExtras,
} from './wardrobe-wear';
export {
  loadWardrobeMineWearExtras,
  fetchWardrobeWearWeek,
} from './wardrobe-wear';
export type { WardrobeScreenData } from './wardrobe-reads';
export {
  loadWardrobeScreenData,
  fetchAndCacheWardrobe,
  recordWardrobeItemWear,
  recordWardrobeOutfitWear,
  listLocalOutfitItemIds,
} from './wardrobe-reads';
