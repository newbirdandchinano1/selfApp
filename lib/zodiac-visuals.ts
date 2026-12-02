/**
 * 星座视觉：中文名 / 拼音 → 码表 + 符号色。
 * 日间 / 夜间分色（对齐 `weather-visuals`），避免夜间仍用奶油 wash 发白。
 */

export type ZodiacCode =
  | 'baiyang'
  | 'jinniu'
  | 'shuangzi'
  | 'juxie'
  | 'shizi'
  | 'chunv'
  | 'tiancheng'
  | 'tianxie'
  | 'sheshou'
  | 'mojie'
  | 'shuiping'
  | 'shuangyu';

export type ZodiacScheme = 'light' | 'dark';

export type ZodiacVisual = {
  code: ZodiacCode;
  name: string;
  /** Unicode 星座符号 */
  glyph: string;
  accent: string;
  wash: string;
  /** 徽章渐变高光端（日间奶油 / 夜间深纸色） */
  highlight: string;
};

type ZodiacTone = {
  accent: string;
  wash: string;
  highlight: string;
};

type ZodiacMeta = {
  code: ZodiacCode;
  name: string;
  glyph: string;
};

const META: ZodiacMeta[] = [
  { code: 'baiyang', name: '白羊座', glyph: '♈' },
  { code: 'jinniu', name: '金牛座', glyph: '♉' },
  { code: 'shuangzi', name: '双子座', glyph: '♊' },
  { code: 'juxie', name: '巨蟹座', glyph: '♋' },
  { code: 'shizi', name: '狮子座', glyph: '♌' },
  { code: 'chunv', name: '处女座', glyph: '♍' },
  { code: 'tiancheng', name: '天秤座', glyph: '♎' },
  { code: 'tianxie', name: '天蝎座', glyph: '♏' },
  { code: 'sheshou', name: '射手座', glyph: '♐' },
  { code: 'mojie', name: '摩羯座', glyph: '♑' },
  { code: 'shuiping', name: '水瓶座', glyph: '♒' },
  { code: 'shuangyu', name: '双鱼座', glyph: '♓' },
];

const LIGHT_HIGHLIGHT = '#FFFCF5';
const DARK_HIGHLIGHT = '#1A221E';

const LIGHT_TONE: Record<ZodiacCode, ZodiacTone> = {
  baiyang: { accent: '#C96A4B', wash: '#F5DED6', highlight: LIGHT_HIGHLIGHT },
  jinniu: { accent: '#7FA695', wash: '#DDE8E0', highlight: LIGHT_HIGHLIGHT },
  shuangzi: { accent: '#D99A4E', wash: '#F4E5CC', highlight: LIGHT_HIGHLIGHT },
  juxie: { accent: '#6A8FA8', wash: '#D9E6EF', highlight: LIGHT_HIGHLIGHT },
  shizi: { accent: '#D99A4E', wash: '#F7E8C8', highlight: LIGHT_HIGHLIGHT },
  chunv: { accent: '#7FA695', wash: '#E2EDE6', highlight: LIGHT_HIGHLIGHT },
  tiancheng: { accent: '#C98B6E', wash: '#F3E2D8', highlight: LIGHT_HIGHLIGHT },
  tianxie: { accent: '#6B4E6E', wash: '#E8DEE8', highlight: LIGHT_HIGHLIGHT },
  sheshou: { accent: '#C96A4B', wash: '#F5DED6', highlight: LIGHT_HIGHLIGHT },
  mojie: { accent: '#4E6358', wash: '#DCE6E0', highlight: LIGHT_HIGHLIGHT },
  shuiping: { accent: '#5B8FA8', wash: '#D6E8F0', highlight: LIGHT_HIGHLIGHT },
  shuangyu: { accent: '#7A90B0', wash: '#DEE6F2', highlight: LIGHT_HIGHLIGHT },
};

/** 夜间：深墨洗底 + 略提亮 accent，避免奶油色块刺眼 */
const DARK_TONE: Record<ZodiacCode, ZodiacTone> = {
  baiyang: { accent: '#E08A6E', wash: '#2C201C', highlight: DARK_HIGHLIGHT },
  jinniu: { accent: '#9BB8A8', wash: '#1E2822', highlight: DARK_HIGHLIGHT },
  shuangzi: { accent: '#E0B06A', wash: '#2A2418', highlight: DARK_HIGHLIGHT },
  juxie: { accent: '#8AADC4', wash: '#1C262E', highlight: DARK_HIGHLIGHT },
  shizi: { accent: '#E0B06A', wash: '#2A2418', highlight: DARK_HIGHLIGHT },
  chunv: { accent: '#9BB8A8', wash: '#1E2822', highlight: DARK_HIGHLIGHT },
  tiancheng: { accent: '#D4A488', wash: '#2A221C', highlight: DARK_HIGHLIGHT },
  tianxie: { accent: '#A888AC', wash: '#261E28', highlight: DARK_HIGHLIGHT },
  sheshou: { accent: '#E08A6E', wash: '#2C201C', highlight: DARK_HIGHLIGHT },
  mojie: { accent: '#8AA090', wash: '#1C2620', highlight: DARK_HIGHLIGHT },
  shuiping: { accent: '#7EB0C8', wash: '#1A262E', highlight: DARK_HIGHLIGHT },
  shuangyu: { accent: '#9AADC8', wash: '#1E2430', highlight: DARK_HIGHLIGHT },
};

const BY_ALIAS = new Map<string, ZodiacMeta>();
for (const z of META) {
  BY_ALIAS.set(z.code, z);
  BY_ALIAS.set(z.name, z);
  BY_ALIAS.set(z.name.replace(/座$/, ''), z);
  BY_ALIAS.set(z.glyph, z);
}

function buildVisual(meta: ZodiacMeta, scheme: ZodiacScheme): ZodiacVisual {
  const tone = scheme === 'dark' ? DARK_TONE[meta.code] : LIGHT_TONE[meta.code];
  return { ...meta, ...tone };
}

export function listZodiacVisuals(scheme: ZodiacScheme = 'light'): ZodiacVisual[] {
  return META.map((m) => buildVisual(m, scheme));
}

export function resolveZodiacVisual(
  raw: string | null | undefined,
  scheme: ZodiacScheme = 'light',
): ZodiacVisual {
  const key = (raw ?? '').trim();
  const fallback = META[10]; // 默认水瓶
  if (!key) return buildVisual(fallback, scheme);
  const meta = BY_ALIAS.get(key) ?? BY_ALIAS.get(key.replace(/座$/, '')) ?? fallback;
  return buildVisual(meta, scheme);
}
