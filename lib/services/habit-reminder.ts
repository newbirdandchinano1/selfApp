/**
 * 跨页习惯提醒同步 Service（2.H.2）。
 * Hook / entity-writes 经此调用；禁止散落直连 habit-reminder-notifications。
 * 本文件不 import hooks / components / screens。
 * 边界：IMPORT_RULES.md
 */
import {
  cancelScheduledHabitReminder,
  resyncAllHabitReminders as resyncAllHabitRemindersImpl,
  resyncHabitReminderForHabitId,
  syncHabitReminderNotification,
  type SyncHabitReminderParams,
} from '@/lib/tasks/habit-reminder-notifications';

export type { SyncHabitReminderParams };

/** 登记 / 取消单条习惯提醒 */
export async function syncHabitReminder(params: SyncHabitReminderParams) {
  return syncHabitReminderNotification(params);
}

/** 打卡/撤销后刷新该习惯下一次提醒 */
export async function resyncHabitReminder(habitId: string): Promise<void> {
  return resyncHabitReminderForHabitId(habitId);
}

/** 取消某习惯本地提醒（主提醒 + 收口） */
export async function cancelHabitReminder(habitId: string): Promise<void> {
  return cancelScheduledHabitReminder(habitId);
}

/** 全量重同步（偏好变更 / 通知渠道开关等） */
export async function resyncAllHabitReminders(): Promise<void> {
  return resyncAllHabitRemindersImpl();
}
