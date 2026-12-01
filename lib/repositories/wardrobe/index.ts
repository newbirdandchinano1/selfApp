/**
 * wardrobe 域公共出口（3.C.6 / 3.C.7）。
 * 业务层优先 `from '@/lib/repositories/wardrobe'`；域内禁止经本 index 互引。
 * 屏类型 / collage 持久化已下沉本域，不再依赖 components。
 */

export type {
  WardrobeArt,
  WardrobeItem,
  WardrobeCategory,
  WardrobeOutfit,
  ClosetLayout,
  ClosetSort,
  WardrobeTab,
  SeasonFilter,
} from './wardrobe.types';
export {
  UNCATEGORIZED_CATEGORY_NAME,
  CLOSET_ORDER,
  isUncategorizedCategory,
} from './wardrobe.types';

export type {
  CollageRatio,
  CollagePhotoKind,
  CollageStickerType,
  CollagePhoto,
  CollageCaption,
  OutfitCollagePersisted,
} from './wardrobe-collage';
export {
  COLLAGE_RATIOS,
  defaultCollagePhoto,
  normalizeCollagePhoto,
  parseOutfitCollage,
} from './wardrobe-collage';

export {
  WARDROBE_DEFAULT_CLOSET_ID,
  normalizeWardrobeRowForLocal,
  loadWardrobeMineWearExtras,
  fetchWardrobeWearWeek,
  loadWardrobeScreenData,
  fetchAndCacheWardrobe,
  recordWardrobeItemWear,
  recordWardrobeOutfitWear,
  listLocalOutfitItemIds,
} from './wardrobe';
export type {
  WardrobeScreenData,
  WardrobeWearDay,
  WardrobeWearWeek,
  WardrobeMineWearExtras,
} from './wardrobe';

export type {
  WardrobeWriteResult,
  CreateWardrobeItemInput,
  BodyProfileInput,
} from './wardrobe-writes';
export {
  createWardrobeItem,
  updateWardrobeItem,
  deleteWardrobeItem,
  createWardrobeCategory,
  renameWardrobeCategory,
  deleteWardrobeCategory,
  createWardrobeOutfit,
  updateWardrobeOutfit,
  deleteWardrobeOutfit,
  createWardrobeOccasion,
  renameWardrobeOccasion,
  deleteWardrobeOccasion,
  createWardrobeCloset,
  setDefaultWardrobeCloset,
  deleteWardrobeCloset,
  createWardrobeOption,
  deleteWardrobeOption,
  saveWardrobeBodyProfile,
  resolveCategoryIdByName,
  listLocalCategoryMeta,
  listLocalOccasionMeta,
  listLocalClosetMeta,
  listLocalOptions,
  loadLocalBodyProfile,
  fetchItemWearHistory28,
  defaultArtKeyForCategoryName,
} from './wardrobe-writes';
