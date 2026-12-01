/**
 * 任务日程时间线卡片多色浅底（4.A.2 自 components/tasks/timeline 下沉）。
 * 仅色板纯值；取色逻辑仍在 timeline-tone.ts。
 */

export type TimelineCardSwatch = {
  bar: string;
  /** RGB 分量字符串，供 rgba() 拼透明度 */
  light: string;
  title: string;
};

/** 多色浅底色板（bar / rgb 分量 / 标题色）；按 seed 取模 */
export const TIMELINE_CARD_PALETTE: readonly TimelineCardSwatch[] = [
  { bar: '#5B8A72', light: '91,138,114', title: '#2F4A3C' },
  { bar: '#C47A5A', light: '196,122,90', title: '#6B3E2E' },
  { bar: '#6A8EAE', light: '106,142,174', title: '#2F4A63' },
  { bar: '#B08968', light: '176,137,104', title: '#5C4030' },
  { bar: '#8B7BB8', light: '139,123,184', title: '#4A3D6B' },
  { bar: '#C9A227', light: '201,162,39', title: '#6B5410' },
  { bar: '#D6974B', light: '214,151,75', title: '#7A5B2D' },
  { bar: '#7FA695', light: '127,166,149', title: '#4B6048' },
  { bar: '#A66B8A', light: '166,107,138', title: '#5C3048' },
  { bar: '#5E9A9A', light: '94,154,154', title: '#2F5555' },
  { bar: '#35604A', light: '53,96,74', title: '#24402F' },
  { bar: '#87A566', light: '135,165,102', title: '#4C653F' },
] as const;

/** 已完成态浅色补充（深色走 TaskFoldPalette） */
export const TIMELINE_DONE_LIGHT = {
  bar: '#C9CFC2',
  title: '#9AA096',
  dot: '#B4BAAF',
  cardBorder: 'rgba(210,206,194,0.7)',
  cardBg: 'rgba(255,252,245,0.7)',
  meta: 'rgba(154,160,150,0.85)',
} as const;
