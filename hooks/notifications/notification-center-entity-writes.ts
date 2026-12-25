/**
 * 消息·提醒中心 / 已预约 / 收件箱数据门面（1.G.7）。
 * Screen 经此读写通知中心、习惯提醒元数据与收件箱，不再直连 repository / notification-center。
 */
import {
  formatDailyReviewReminderClock,
  getDailyReviewReminderSettings,
} from '@/lib/review/daily-review-reminder-settings';
import { prefetchProfileNotificationCopy } from '@/lib/notifications/notification-ai-copy';
import {
  deleteScheduledAppNotification,
  getNotificationPermissionSnapshot,
  listScheduledAppNotifications,
  openSystemNotificationSettings,
  requestAppNotificationPermission,
  resyncAppNotificationsAfterPreferenceChange,
  restoreMutedAppNotification,
  type NotificationPermissionSnapshot,
  type ScheduledAppNotificationItem,
} from '@/lib/notifications/notification-center';
import {
  getNotificationCenterSettings,
  patchNotificationCenterSettings,
  type NotificationCategoryPrefs,
  type NotificationCenterSettings,
} from '@/lib/notifications/notification-center-settings';
import {
  getNotificationBudgetSnapshot,
  type NotificationBudgetSnapshot,
} from '@/lib/notifications/notification-daily-budget';
import { subscribeNotificationInboxChanged } from '@/lib/notifications/notification-inbox-events';
import { getHabits } from '@/lib/repositories/habits/habit';
import {
  formatHabitReminderClock,
  parseHabitReminder,
} from '@/lib/repositories/habits/habit-reminder-meta';
import {
  clearInbox,
  deleteInboxById,
  getInboxByDedupeKey,
  listInbox,
  markAllRead,
  markReadByDedupeKey,
  markReadById,
  type NotificationInboxRow,
} from '@/lib/repositories/notifications/notification-inbox';

export type {
  NotificationBudgetSnapshot,
  NotificationCategoryPrefs,
  NotificationCenterSettings,
  NotificationInboxRow,
  NotificationPermissionSnapshot,
  ScheduledAppNotificationItem,
};

export {
  formatDailyReviewReminderClock,
  formatHabitReminderClock,
  openSystemNotificationSettings,
  parseHabitReminder,
  requestAppNotificationPermission,
  subscribeNotificationInboxChanged,
};

export async function loadNotificationCenterSettings(
  ...args: Parameters<typeof getNotificationCenterSettings>
) {
  return getNotificationCenterSettings(...args);
}

export async function patchNotificationCenterPrefs(
  ...args: Parameters<typeof patchNotificationCenterSettings>
) {
  return patchNotificationCenterSettings(...args);
}

export async function loadNotificationPermissionSnapshot(
  ...args: Parameters<typeof getNotificationPermissionSnapshot>
) {
  return getNotificationPermissionSnapshot(...args);
}

export async function loadScheduledAppNotifications(
  ...args: Parameters<typeof listScheduledAppNotifications>
) {
  return listScheduledAppNotifications(...args);
}

export async function deleteScheduledNotification(
  ...args: Parameters<typeof deleteScheduledAppNotification>
) {
  return deleteScheduledAppNotification(...args);
}

export async function restoreMutedNotification(
  ...args: Parameters<typeof restoreMutedAppNotification>
) {
  return restoreMutedAppNotification(...args);
}

export async function resyncNotificationPreferences(
  ...args: Parameters<typeof resyncAppNotificationsAfterPreferenceChange>
) {
  return resyncAppNotificationsAfterPreferenceChange(...args);
}

export async function loadDailyReviewReminderSettings(
  ...args: Parameters<typeof getDailyReviewReminderSettings>
) {
  return getDailyReviewReminderSettings(...args);
}

export async function loadNotificationBudgetSnapshot(
  ...args: Parameters<typeof getNotificationBudgetSnapshot>
) {
  return getNotificationBudgetSnapshot(...args);
}

export async function loadNotificationHabits(...args: Parameters<typeof getHabits>) {
  return getHabits(...args);
}

export async function prefetchNotificationCopy(
  ...args: Parameters<typeof prefetchProfileNotificationCopy>
) {
  return prefetchProfileNotificationCopy(...args);
}

export async function loadNotificationInbox(...args: Parameters<typeof listInbox>) {
  return listInbox(...args);
}

export async function loadInboxByDedupeKey(
  ...args: Parameters<typeof getInboxByDedupeKey>
) {
  return getInboxByDedupeKey(...args);
}

export async function markNotificationReadById(
  ...args: Parameters<typeof markReadById>
) {
  return markReadById(...args);
}

export async function markNotificationReadByDedupeKey(
  ...args: Parameters<typeof markReadByDedupeKey>
) {
  return markReadByDedupeKey(...args);
}

export async function markAllNotificationsRead(
  ...args: Parameters<typeof markAllRead>
) {
  return markAllRead(...args);
}

export async function clearAllNotifications(
  ...args: Parameters<typeof clearInbox>
) {
  return clearInbox(...args);
}

export async function deleteNotificationById(
  ...args: Parameters<typeof deleteInboxById>
) {
  return deleteInboxById(...args);
}
