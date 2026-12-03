/**
 * POST /api/app/wardrobe/items body。
 * 与 self_app_back/src/schemas/wardrobe-create-item.ts（S7）手写对齐。
 */
export type WardrobeCreateItemBody = {
  id?: string;
  closet_id?: string;
  category_id?: string;
  name: string;
  brand?: string;
  color?: string;
  season?: string;
  price_cents?: number;
  currency?: string;
  fit?: string;
  warmth?: string;
  sku_code?: string;
  art_key?: string;
  tint?: string;
  tint2?: string;
  line?: string;
  tags_json?: unknown;
  image_uri?: string;
  cutout_uri?: string;
  purchased_on?: string;
  status?: string;
  note?: string;
  extra_data?: unknown;
  mutation_id?: string;
  mutationId?: string;
  expected_rev?: number;
  expectedRev?: number;
};
