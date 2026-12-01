/**
 * 衣橱行规范化：服务端行灌入本地前的字段清洗（3.C.6）。
 * 无 UI 类型依赖；reads/writes 共用。
 */

export const WARDROBE_DEFAULT_CLOSET_ID = 'wcloset_default';

function normalizeJsonText(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

/** 服务端行灌入本地前：JSON 字段统一成字符串 */
export function normalizeWardrobeRowForLocal(
  table: string,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...row };
  if (table === 'wardrobe_items') {
    if ('tags_json' in out) out.tags_json = normalizeJsonText(out.tags_json);
    if ('extra_data' in out) out.extra_data = normalizeJsonText(out.extra_data);
  }
  if (
    table === 'wardrobe_closets' ||
    table === 'wardrobe_categories' ||
    table === 'wardrobe_occasions' ||
    table === 'wardrobe_outfits' ||
    table === 'wardrobe_outfit_items' ||
    table === 'wardrobe_wear_logs' ||
    table === 'wardrobe_option_values' ||
    table === 'wardrobe_body_profile'
  ) {
    if ('extra_data' in out) out.extra_data = normalizeJsonText(out.extra_data);
  }
  delete out.version;
  delete out.deleted_at;
  delete out.category;
  delete out.occasion;
  delete out.outfit_items;
  delete out.items;
  delete out.wear_history_28d;
  return out;
}
