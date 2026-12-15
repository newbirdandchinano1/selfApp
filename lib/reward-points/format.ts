/** 积分纯格式化 / 归一（4.B.2）。无仓库、无授予。 */

/** 角标渐变映射区间（含端点）；大于 MAX 统一红色 */
export const REWARD_BADGE_COLOR_MIN = 1;
export const REWARD_BADGE_COLOR_MAX = 100;

/** 积分最多保留小数位；绝对值上限 */
export const POINTS_DECIMAL_PLACES = 2;
export const POINTS_ABS_MAX = 99999;

/** 新建独立待办默认奖励积分 */
export const DEFAULT_NEW_TODO_REWARD_POINTS = 3;

/** 新建项目任务默认奖励积分 */
export const DEFAULT_NEW_TASK_REWARD_POINTS = 10;

/** 新建项目表单默认奖励积分 */
export const DEFAULT_NEW_PROJECT_REWARD_POINTS = 20;

/** 超过渐变上限后的统一红色 */
const REWARD_BADGE_OVER_MAX_LIGHT = '#dc2626';
const REWARD_BADGE_OVER_MAX_DARK = '#f87171';

type Rgb = { r: number; g: number; b: number };

function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: Rgb): string {
  const to = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = Math.min(1, Math.max(0, t));
  return {
    r: a.r + (b.r - a.r) * u,
    g: a.g + (b.g - a.g) * u,
    b: a.b + (b.b - a.b) * u,
  };
}

/**
 * 积分角标色带：低→高（天空 → 青 → 绿 → 紫 → 粉 → 橙 → 红）
 * 多色停点，使 1–100 内相邻积分色差更细
 */
const REWARD_BADGE_STOPS_LIGHT = [
  '#0284c7',
  '#0891b2',
  '#0d9488',
  '#16a34a',
  '#4d7c0f',
  '#7c3aed',
  '#9333ea',
  '#be185d',
  '#e11d48',
  '#ea580c',
  '#dc2626',
].map(hexToRgb);
const REWARD_BADGE_STOPS_DARK = [
  '#38bdf8',
  '#22d3ee',
  '#2dd4bf',
  '#4ade80',
  '#a3e635',
  '#c084fc',
  '#e879f9',
  '#f472b6',
  '#fb7185',
  '#fb923c',
  '#f87171',
].map(hexToRgb);

/** 四舍五入到 POINTS_DECIMAL_PLACES，消除浮点噪声 */
export function roundPoints(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(typeof raw === 'string' ? raw.trim() : raw);
  if (!Number.isFinite(n)) return NaN;
  const f = 10 ** POINTS_DECIMAL_PLACES;
  return Math.round(n * f) / f;
}

/** 钱包/流水用：非法值归一为 0（与后端 asPoints 对齐） */
export function asPoints(raw: unknown): number {
  const n = roundPoints(raw);
  return Number.isFinite(n) ? n : 0;
}

/** 展示用：去掉多余尾零（1.50 → 1.5，2.00 → 2） */
export function formatPoints(raw: unknown): string {
  const n = roundPoints(raw);
  if (!Number.isFinite(n)) return '0';
  return String(n);
}

export function normalizeRewardPoints(raw: unknown): number {
  const n = roundPoints(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.min(POINTS_ABS_MAX, Math.max(-POINTS_ABS_MAX, n));
}

/**
 * 按奖励积分大小返回角标背景色（1–100 细步进渐变；小于 1 按 1；大于 100 统一红色）
 * 负数用偏冷灰红，与正数角标区分。
 */
export function getRewardBadgeBackgroundColor(points: number, isDark = false): string {
  const n = roundPoints(points);
  if (!Number.isFinite(n) || n === 0) {
    return isDark ? '#f472b6' : '#be185d';
  }
  if (n < 0) {
    return isDark ? '#fb7185' : '#e11d48';
  }
  if (n > REWARD_BADGE_COLOR_MAX) {
    return isDark ? REWARD_BADGE_OVER_MAX_DARK : REWARD_BADGE_OVER_MAX_LIGHT;
  }
  const clamped = Math.max(REWARD_BADGE_COLOR_MIN, n);
  const t =
    (clamped - REWARD_BADGE_COLOR_MIN) / (REWARD_BADGE_COLOR_MAX - REWARD_BADGE_COLOR_MIN);
  const stops = isDark ? REWARD_BADGE_STOPS_DARK : REWARD_BADGE_STOPS_LIGHT;
  const last = stops.length - 1;
  const scaled = t * last;
  const i = Math.min(last - 1, Math.floor(scaled));
  const localT = scaled - i;
  return rgbToHex(mixRgb(stops[i], stops[i + 1], localT));
}
