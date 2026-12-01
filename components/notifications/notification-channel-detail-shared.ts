/**
 * 提醒设置 · 页面频道详情的共享格式与时间选择器目标类型。
 * 纯展示侧引用；业务读写留给 hooks/profile/notification-channel-entity-writes。
 */
import type { HealthIntakeIntervalMinutes } from '@/hooks/notifications/notification-channel-entity-writes';

export const HEALTH_INTERVAL_OPTIONS: HealthIntakeIntervalMinutes[] = [30, 60, 120];

export const SCHEDULE_ADVANCE_OPTIONS = [5, 10, 15, 20, 30, 45, 60] as const;

export function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

export type NotificationChannelTimePickerKind =
  | 'health-wrap'
  | 'health-meal'
  | 'health-quiet-start'
  | 'health-quiet-end'
  | 'review'
  | 'weekly-review'
  | 'habit'
  | 'finance-scheduled-wrap'
  | 'finance-savings'
  | 'finance-ledger-wrap';

export type NotificationChannelTimePickerTarget = {
  kind: NotificationChannelTimePickerKind;
  habitId?: string;
  mealIndex?: number;
};
