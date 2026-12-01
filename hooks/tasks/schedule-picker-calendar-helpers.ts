/**
 * schedule-picker 日历工具（1.G.3a / 4.B.1）
 * 格网纯函数：`@/lib/datetime/calendar-grid`；本文件留 UI 尺寸/动画常量。
 */
import { PixelRatio } from 'react-native';

export {
  WEEK_LABELS,
  getMonthInfo,
  startOfDay,
  isDateInLimit,
  buildCalendarCells,
  type MonthInfo,
  type CalendarCell,
  type DateLimit,
} from '@/lib/datetime/calendar-grid';

export type DateRange = {
  start: Date;
  end: Date;
};

export const MONTH_PAGE_SPAN = 481;
export const MONTH_PAGE_CENTER_INDEX = Math.floor(MONTH_PAGE_SPAN / 2);

/** 设计稿 anim-item：520ms / 42ms 错峰 */
export const PICK_RISE_MS = 520;
/** 月历按周错峰（6 行，避免 42 格同时驱动被 FlatList 冲掉） */
export const PICK_CAL_WEEK_STAGGER = 52;

/** 亚像素宽度会导致 paging/snap 停在两月之间（左右各露一半） */
export function roundCalendarWidth(width: number): number {
  return PixelRatio.roundToNearestPixel(width);
}
