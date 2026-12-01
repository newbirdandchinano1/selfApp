import type { WardrobeItem, WardrobeOutfit } from '@/components/wardrobe/data';
import type React from 'react';

export type CollageEditorProps = {
  visible: boolean;
  closetId: string;
  items: WardrobeItem[];
  occasions: { id: string; name: string }[];
  outfit: WardrobeOutfit | null;
  seedItemIds?: string[];
  /** 新建时种子照片（本地 URI，优先抠图结果） */
  seedPhotoUri?: string;
  onClose: (opts?: { reopenOutfitId?: string }) => void;
  onSaved: (outfitId: string) => void | Promise<void>;
};

export type DragKey = 'photo' | 'caption' | `item:${string}` | `sticker:${string}`;

export type DragLayerProps = {
  dragKey: DragKey;
  x: number;
  y: number;
  rot: number;
  scale?: number;
  selected: boolean;
  boardW: number;
  boardH: number;
  onSelect: (key: DragKey | null) => void;
  onMove: (key: DragKey, x: number, y: number) => void;
  onScale?: (key: DragKey, scale: number) => void;
  onRemove: (key: DragKey) => void;
  style?: object;
  children: React.ReactNode;
  zIndex?: number;
  /** 抠图纯净层：去掉纸色底与重阴影，避免看起来像「还有背景」 */
  pure?: boolean;
};
