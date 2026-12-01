import type { WardrobeTab } from '@/hooks/bridges/repositories/wardrobe/wardrobe.types';

export type WardrobeScreenProps = {
  onBack: () => void;
  /** 助手导航等：初始 Tab（closet / outfits / mine） */
  initialTab?: WardrobeTab;
};

export const TAB_META: Record<WardrobeTab, { title: string; sub: string }> = {
  closet: { title: '我的橱柜', sub: 'WARDROBE · 12 ITEMS' },
  outfits: { title: '搭配', sub: 'OUTFITS · 8 LOOKS' },
  mine: { title: '我的', sub: 'PROFILE · ATELIER' },
};

export const TABS: WardrobeTab[] = ['closet', 'outfits', 'mine'];
