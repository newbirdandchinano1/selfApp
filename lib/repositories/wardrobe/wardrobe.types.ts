/**
 * 衣橱屏数据模型（3.C.7）。
 * 从 components/wardrobe/data 下沉，供 repository 组装；UI 经 data.ts 再导出兼容。
 */
import type { OutfitCollagePersisted } from './wardrobe-collage';

export type WardrobeArt =
  | 'hoodie'
  | 'knit'
  | 'shirt'
  | 'pants'
  | 'jeans'
  | 'skirt'
  | 'coat'
  | 'jacket'
  | 'dress'
  | 'suit'
  | 'sneaker'
  | 'bag';

export type WardrobeItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  season: string;
  color: string;
  brand: string;
  wear: number;
  warmth: string;
  code: string;
  fit: string;
  art: WardrobeArt;
  tint: string;
  tint2: string;
  line: string;
  tags: string[];
  date: string;
  /** 主图本地 / 远程 URI */
  image_uri?: string;
  /** Vision 抠图透明 PNG（统一库或本地） */
  cutout_uri?: string;
  /** 编辑表单用：原始购买日 YYYY-MM-DD */
  purchased_on?: string;
  note?: string;
  /** 收纳位置，存 extra_data.storage_location */
  storage_location?: string;
  /** 单品链接，存 extra_data.product_url */
  product_url?: string;
  /** 备注附图，存 extra_data.note_image_uri */
  note_image_uri?: string;
};

export type WardrobeCategory = {
  name: string;
  ids: string[];
  tint: string;
  tint2: string;
  tone: string;
};

export type WardrobeOutfit = {
  id: string;
  name: string;
  occasion: string;
  date: string;
  wear: number;
  items: string[];
  note: string;
  /** 拼图版式，来自 wardrobe_outfits.extra_data.collage */
  collage?: OutfitCollagePersisted | null;
};

export type ClosetLayout = 'card' | 'double' | 'single';
export type ClosetSort = 'recent' | 'category' | 'color' | 'price' | 'wear';
export type WardrobeTab = 'closet' | 'outfits' | 'mine';
export type SeasonFilter = 'all' | 'ss' | 'aw';

export const UNCATEGORIZED_CATEGORY_NAME = '未分类';

export const CLOSET_ORDER = [
  UNCATEGORIZED_CATEGORY_NAME,
  '上衣',
  '下装',
  '连衣裙',
  '外套',
  '运动装',
  '正装',
  '鞋履',
  '配饰',
] as const;

export function isUncategorizedCategory(name: string): boolean {
  return name === UNCATEGORIZED_CATEGORY_NAME;
}
