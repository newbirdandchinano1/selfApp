import type {
  ClosetLayout,
  ClosetSort,
  SeasonFilter,
  WardrobeCategory,
  WardrobeItem,
  WardrobeOutfit,
  WardrobeTab,
} from '@/components/wardrobe/data';

export type LayoutPopProps = {
  visible: boolean;
  layout: ClosetLayout;
  onLayout: (layout: ClosetLayout) => void;
  onSort: () => void;
  onManageCategories: () => void;
  onClose: () => void;
};

export type CreatePopProps = {
  visible: boolean;
  tab: WardrobeTab;
  categoryHint?: string | null;
  onClose: () => void;
  /** 选中创建入口；由页面打开对应编辑器 */
  onSelect?: (label: string) => void;
};

export type SheetContent =
  | { kind: 'item'; item: WardrobeItem }
  | { kind: 'outfit'; outfit: WardrobeOutfit; items: WardrobeItem[] }
  | { kind: 'sort'; sort: ClosetSort }
  | { kind: 'categories'; categories: WardrobeCategory[] }
  | { kind: 'category'; name: string; categories: WardrobeCategory[] }
  | {
      kind: 'generic';
      key: string;
      season?: SeasonFilter;
      categories?: WardrobeCategory[];
      items?: WardrobeItem[];
      outfits?: WardrobeOutfit[];
    }
  | {
      kind: 'context';
      tab: WardrobeTab;
      sort: ClosetSort;
      categories: WardrobeCategory[];
      itemCount?: number;
      outfitCount?: number;
    }
  | null;

export type WardrobeSheetClosetRow = {
  id: string;
  name: string;
  is_default: number;
  item_count?: number;
};

export type WardrobeSheetOptionRow = {
  id: string;
  kind: string;
  value: string;
};

export type WardrobeSheetProps = {
  content: SheetContent;
  onClose: () => void;
  /** 含「全部」的场合名列表；缺省用演示 OCCASIONS */
  occasions?: readonly string[];
  closets?: WardrobeSheetClosetRow[];
  optionRows?: WardrobeSheetOptionRow[];
  bodyPairs?: [string, string][];
  aboutPairs?: [string, string][];
  wearHistory28?: boolean[] | null;
  onSortPick?: (sort: ClosetSort) => void;
  onSeason?: (season: SeasonFilter) => void;
  onOpenItem?: (id: string) => void;
  onWearItem?: (id: string) => void;
  onWearOutfit?: (id: string) => void;
  onOpenGeneric?: (key: string) => void;
  onCategoryAction?: (action: string, name?: string) => void;
  onCreateItem?: (categoryHint?: string) => void;
  onEditItem?: (id: string) => void;
  onDeleteItem?: (id: string) => void;
  onCreateOutfit?: (seedItemIds?: string[]) => void;
  /** 单品详情：AI 用它出一套 */
  onSuggestOutfitFromItem?: (itemId: string) => void;
  /** 单品详情：库内找相似 */
  onFindSimilarItem?: (itemId: string) => void;
  /** 穿搭统计：闲置洞察 */
  onIdleInsights?: () => void;
  onEditOutfit?: (id: string) => void;
  onDeleteOutfit?: (id: string) => void;
  onCreateCategory?: () => void;
  onRenameCategory?: (name: string) => void;
  onDeleteCategory?: (name: string) => void;
  onCreateOccasion?: () => void;
  onDeleteOccasion?: (name: string) => void;
  onCreateCloset?: () => void;
  onSelectCloset?: (id: string) => void;
  onDeleteCloset?: (id: string) => void;
  onCreateOption?: (kind: 'color' | 'brand' | 'season' | 'fit') => void;
  onDeleteOption?: (id: string, label: string) => void;
  onEditBody?: () => void;
  onOutfitSort?: (mode: 'recent' | 'wear' | 'occasion') => void;
};

export type SearchOverlayProps = {
  visible: boolean;
  items: WardrobeItem[];
  onClose: () => void;
  onOpenItem: (id: string) => void;
};
