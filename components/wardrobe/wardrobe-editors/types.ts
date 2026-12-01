import type { BodyProfileInput } from '@/hooks/bridges/repositories/wardrobe/wardrobe-writes';
import type { WardrobeItem, WardrobeOutfit } from '@/components/wardrobe/data';

export type WardrobeEditor =
  | {
      type: 'item';
      mode: 'create' | 'edit';
      closetId: string;
      categoryId?: string;
      categoryHint?: string;
      categories: { id: string; name: string }[];
      /** 衣橱设置里的颜色 / 季节 / 版型等词条 */
      options?: { id: string; kind: string; value: string }[];
      item?: WardrobeItem & { category_id?: string; price_yuan?: number };
      /** FAB 拍照 / 相册导入后的种子主图 */
      seedImageUri?: string;
      /** FAB 导入后已抠好的透明图 */
      seedCutoutUri?: string;
    }
  | {
      type: 'outfit';
      mode: 'create' | 'edit';
      closetId: string;
      occasions: { id: string; name: string }[];
      items: WardrobeItem[];
      outfit?: WardrobeOutfit;
      occasionId?: string | null;
      seedItemIds?: string[];
    }
  | {
      type: 'category';
      mode: 'create' | 'rename';
      closetId: string;
      categoryId?: string;
      name?: string;
    }
  | { type: 'occasion'; mode: 'create'; name?: string }
  | { type: 'closet'; mode: 'create' }
  | {
      type: 'option';
      kind: 'color' | 'brand' | 'season' | 'fit';
      closetId?: string;
    }
  | {
      type: 'body';
      closetId: string;
      profile: BodyProfileInput;
    }
  | {
      type: 'confirm-delete';
      target: 'item' | 'outfit' | 'category' | 'occasion' | 'closet' | 'option';
      id: string;
      label: string;
    };

export type WardrobeEditorHostProps = {
  editor: WardrobeEditor | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

export type WardrobeFormBusyProps = {
  busy: boolean;
  setBusy: (v: boolean) => void;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};
