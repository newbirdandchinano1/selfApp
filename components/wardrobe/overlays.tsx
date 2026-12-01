/**
 * 衣橱 overlays：布局菜单、创建菜单、Sheet、搜索层。
 * UI 区块见 `overlays/`；本文件为薄壳 re-export。
 */
export type {
  LayoutPopProps,
  CreatePopProps,
  SheetContent,
  WardrobeSheetClosetRow,
  WardrobeSheetOptionRow,
  WardrobeSheetProps,
  SearchOverlayProps,
} from '@/components/wardrobe/overlays/types';
export { LayoutPop } from '@/components/wardrobe/overlays/layout-pop';
export { CreatePop } from '@/components/wardrobe/overlays/create-pop';
export { WardrobeSheet } from '@/components/wardrobe/overlays/wardrobe-sheet';
export { SearchOverlay } from '@/components/wardrobe/overlays/search-overlay';
