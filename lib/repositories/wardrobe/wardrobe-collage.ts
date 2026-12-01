/**
 * 衣橱拼图持久化模型（3.C.7）。
 * 从 components/wardrobe/collage-model 下沉，供 repository 组装屏数据；
 * UI 编辑器仍可经 collage-model 再导出使用。
 */

export type CollageRatio = '1:1' | '9:16' | '2:3' | '3:2' | '3:4' | '4:3';
/** portrait/detail 为旧演示预设；custom 为用户导入照片 */
export type CollagePhotoKind = 'portrait' | 'detail' | 'none' | 'custom';
export type CollageStickerType = 'sparkle' | 'tape' | 'stamp' | 'label' | 'heart' | 'asterisk';

export type CollagePiecePersisted = {
  id: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
};

export type CollagePhoto = {
  kind: CollagePhotoKind;
  /** custom 时的本地 file URI 或统一库 `/uploads/images/...` */
  uri?: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
};

export type CollageCaption = {
  text: string;
  x: number;
  y: number;
  rot: number;
  tone: number;
};

export type CollageStickerPersisted = {
  type: CollageStickerType;
  x: number;
  y: number;
  rot: number;
};

/** 持久化到 wardrobe_outfits.extra_data.collage（无运行时 uid） */
export type OutfitCollagePersisted = {
  ratio: CollageRatio;
  bg: string;
  photo: CollagePhoto;
  caption: CollageCaption;
  items: CollagePiecePersisted[];
  stickers: CollageStickerPersisted[];
  seasons?: string[];
  tags?: string[];
};

export const COLLAGE_RATIOS: CollageRatio[] = ['1:1', '9:16', '2:3', '3:2', '3:4', '4:3'];

export function defaultCollagePhoto(kind: CollagePhotoKind = 'none', uri?: string): CollagePhoto {
  return {
    kind,
    ...(kind === 'custom' && uri?.trim() ? { uri: uri.trim() } : {}),
    x: 70,
    y: 32,
    rot: 2,
    scale: 1,
  };
}

export function normalizeCollagePhoto(raw: Partial<CollagePhoto> | null | undefined): CollagePhoto {
  const kindRaw = typeof raw?.kind === 'string' ? raw.kind : 'none';
  const kind = (
    ['portrait', 'detail', 'none', 'custom'].includes(kindRaw) ? kindRaw : 'none'
  ) as CollagePhotoKind;
  const uri = typeof raw?.uri === 'string' ? raw.uri.trim() : '';
  if (kind === 'custom' && !uri) {
    return defaultCollagePhoto('none');
  }
  return {
    kind,
    ...(kind === 'custom' ? { uri } : {}),
    x: Number(raw?.x) || 70,
    y: Number(raw?.y) || 32,
    rot: Number(raw?.rot) || 0,
    scale: Number(raw?.scale) || 1,
  };
}

export function parseOutfitCollage(extra: unknown): OutfitCollagePersisted | null {
  if (!extra || typeof extra !== 'object') return null;
  const collage = (extra as { collage?: unknown }).collage;
  if (!collage || typeof collage !== 'object') return null;
  const c = collage as Partial<OutfitCollagePersisted>;
  if (!c.ratio || !c.bg || !c.photo || !c.caption || !Array.isArray(c.items)) return null;
  return {
    ratio: (COLLAGE_RATIOS.includes(c.ratio as CollageRatio) ? c.ratio : '1:1') as CollageRatio,
    bg: String(c.bg),
    photo: normalizeCollagePhoto(c.photo),
    caption: {
      text: String(c.caption.text ?? ''),
      x: Number(c.caption.x) || 48,
      y: Number(c.caption.y) || 88,
      rot: Number(c.caption.rot) || -2,
      tone: Math.max(0, Math.min(3, Number(c.caption.tone) || 0)),
    },
    items: c.items.map((piece) => ({
      id: String(piece.id),
      x: Number(piece.x) || 50,
      y: Number(piece.y) || 50,
      rot: Number(piece.rot) || 0,
      scale: Number(piece.scale) || 1,
    })),
    stickers: Array.isArray(c.stickers)
      ? c.stickers.map((s) => ({
          type: s.type as CollageStickerType,
          x: Number(s.x) || 50,
          y: Number(s.y) || 50,
          rot: Number(s.rot) || 0,
        }))
      : [],
    seasons: Array.isArray(c.seasons) ? c.seasons.map(String) : undefined,
    tags: Array.isArray(c.tags) ? c.tags.map(String) : undefined,
  };
}
