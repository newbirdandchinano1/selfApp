/**
 * 备忘录纸色纯函数（Domain）。UI 组件 `components/memo/memo-paper` 再导出。
 */
import { BRAND_INK2_DARK, BRAND_INK_DARK } from '@/constants/brand-shared';

/** 便利贴上的墨水色 — 日间深松墨；夜间纸面变深后改用浅墨。 */
export const MEMO_INK = '#1E2A24';
export const MEMO_INK_SOFT = '#4E5A54';
export const MEMO_RULE = 'rgba(30,57,50,0.1)';
export const MEMO_WASH = 'rgba(30,57,50,0.08)';

export const MEMO_INK_DARK = BRAND_INK_DARK;
export const MEMO_INK_SOFT_DARK = BRAND_INK2_DARK;
export const MEMO_RULE_DARK = 'rgba(230,221,206,0.1)';
export const MEMO_WASH_DARK = 'rgba(169,199,185,0.14)';

export function memoInk(isDark: boolean): string {
  return isDark ? MEMO_INK_DARK : MEMO_INK;
}

export function memoInkSoft(isDark: boolean): string {
  return isDark ? MEMO_INK_SOFT_DARK : MEMO_INK_SOFT;
}

export function memoRule(isDark: boolean): string {
  return isDark ? MEMO_RULE_DARK : MEMO_RULE;
}

export function memoWash(isDark: boolean): string {
  return isDark ? MEMO_WASH_DARK : MEMO_WASH;
}

/**
 * 便利贴纸色：奶油 / sage / 琥珀浅洗，贴近健康页品牌，避免彩虹与牛皮纸棕。
 * 按 id 哈希取色，列表与详情一致且跨会话稳定。
 */
const MEMO_STICKY_PAPERS = [
  '#E4EDE7',
  '#F3EBD8',
  '#DDE6DF',
  '#EFE6D4',
  '#E8F0EB',
  '#F5EFE0',
  '#E2E9E4',
  '#F0E8D6',
] as const;

/** 夜间：同色相的松墨卡面，避免整墙白贴刺眼。 */
const MEMO_STICKY_PAPERS_DARK = [
  '#24332C',
  '#2A3226',
  '#22342E',
  '#2E2C22',
  '#263830',
  '#322E24',
  '#24362F',
  '#2C2A22',
] as const;

/** 同一条备忘在本次打开里保持同一张纸色，列表和详情共用。 */
const paperByMemoId = new Map<string, string>();

function stickyPaperIndex(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 33 + id.charCodeAt(i)) >>> 0;
  }
  return hash % MEMO_STICKY_PAPERS.length;
}

export function memoPaperColor(id: string, isDark = false): string {
  const key = `${isDark ? 'd' : 'l'}:${id}`;
  const cached = paperByMemoId.get(key);
  if (cached) return cached;
  const palette = isDark ? MEMO_STICKY_PAPERS_DARK : MEMO_STICKY_PAPERS;
  const paper = palette[stickyPaperIndex(id)]!;
  paperByMemoId.set(key, paper);
  return paper;
}

export function shiftPaper(hex: string, amount: number): string {
  const raw = hex.replace('#', '');
  const n = parseInt(raw, 16);
  const channel = (shift: number) => Math.max(0, Math.min(255, shift + amount)).toString(16).padStart(2, '0');
  return `#${channel((n >> 16) & 255)}${channel((n >> 8) & 255)}${channel(n & 255)}`;
}

/** 整页阅读纸。列表便利贴可略有色相，铺开后溶入健康页奶油纸 / 夜间卡面。 */
const PAGE_CREAM = '#F5F3E8';
const PAGE_CREAM_DARK = '#1B2420';

function mixToward(hex: string, target: string, amount: number): string {
  const parse = (value: string) => {
    const n = parseInt(value.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
  };
  const from = parse(hex);
  const to = parse(target);
  const channel = (index: number) =>
    Math.round(from[index] + (to[index] - from[index]) * amount)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

export function memoPagePaper(sticky: string, isDark = false): string {
  return mixToward(sticky, isDark ? PAGE_CREAM_DARK : PAGE_CREAM, isDark ? 0.72 : 0.82);
}

/** 列表骨架便利贴色。 */
export function memoSkeletonPapers(isDark: boolean): readonly string[] {
  return isDark ? MEMO_STICKY_PAPERS_DARK.slice(0, 5) : MEMO_STICKY_PAPERS.slice(0, 5);
}
