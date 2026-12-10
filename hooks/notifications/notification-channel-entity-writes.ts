/**
 * 提醒设置 · 页面频道详情的数据读写门面。
 * 页面与展示组件只通过此处访问通知中心/习惯提醒/复盘提醒相关仓库与 lib，不再直连。
 */
import {
  dailyReviewReminderTimeToDate,
  formatDailyReviewReminderClock,
  getDailyReviewReminderSettings,
  readDailyReviewReminderTimeFromDate,
  setDailyReviewReminderSettings,
} from '@/lib/review/daily-review-reminder-settings';
import { syncDailyReviewReminderNotification } from '@/lib/review/daily-review-reminder-notifications';
import {
  formatWeeklyReviewReminderClock,
  getWeeklyReviewReminderSettings,
  readWeeklyReviewReminderTimeFromDate,
  setWeeklyReviewReminderSettings,
  weeklyReviewReminderTimeToDate,
} from '@/lib/review/weekly-review-reminder-settings';
import { syncWeeklyReviewReminderNotification } from '@/lib/review/weekly-review-reminder-notifications';
import { syncHabitReminder } from '@/lib/services/habit-reminder';
import {
  getCategoriesForPage,
  getNotificationCategoryMeta,
  getNotificationPageChannelMeta,
  isNotificationPageEnabled,
  resolveNotificationPageChannelId,
  type NotificationCategoryId,
  type NotificationPageChannelId,
} from '@/lib/notifications/notification-catalog';
import { resyncAppNotificationsAfterPreferenceChange } from '@/lib/notifications/notification-center';
import {
  getNotificationCenterSettings,
  HEALTH_INTAKE_FOCUS_KEYS,
  healthFocusKeyLabel,
  healthPeriodsSummaryLine,
  healthReminderModeLabel,
  patchNotificationCenterSettings,
  type FinanceReminderPrefs,
  type HealthIntakeFocusKey,
  type HealthIntakeIntervalMinutes,
  type HealthIntakeReminderMode,
  type NotificationCategoryPrefs,
  type NotificationCenterSettings,
  type ScheduleSlotSubjectKind,
} from '@/lib/notifications/notification-center-settings';
import { getHabits, updateHabit } from '@/lib/repositories/habits/habit';
import {
  formatHabitReminderClock,
  mergeHabitReminderIntoExtraData,
  parseHabitReminder,
} from '@/lib/repositories/habits/habit-reminder-meta';

export {
  dailyReviewReminderTimeToDate,
  formatDailyReviewReminderClock,
  formatHabitReminderClock,
  formatWeeklyReviewReminderClock,
  getCategoriesForPage,
  getNotificationCategoryMeta,
  getNotificationPageChannelMeta,
  HEALTH_INTAKE_FOCUS_KEYS,
  healthFocusKeyLabel,
  healthPeriodsSummaryLine,
  healthReminderModeLabel,
  isNotificationPageEnabled,
  readDailyReviewReminderTimeFromDate,
  readWeeklyReviewReminderTimeFromDate,
  resolveNotificationPageChannelId,
  weeklyReviewReminderTimeToDate,
};
export type {
  FinanceReminderPrefs,
  HealthIntakeFocusKey,
  HealthIntakeIntervalMinutes,
  HealthIntakeReminderMode,
  NotificationCategoryId,
  NotificationCategoryPrefs,
  NotificationCenterSettings,
  NotificationPageChannelId,
  ScheduleSlotSubjectKind,
};

export type HabitReminderRowUi = {
  id: string;
  name: string;
  enabled: boolean;
  hour: number;
  minute: number;
};

export type ReviewReminderPrefs = {
  enabled: boolean;
  hour: number;
  minute: number;
};

export type NotificationChannelDetailData = {
  settings: NotificationCenterSettings;
  habits: HabitReminderRowUi[];
  review: ReviewReminderPrefs;
  weeklyReview: ReviewReminderPrefs;
};

export async function loadHabitReminderRows(): Promise<HabitReminderRowUi[]> {
  const rows = await getHabits().catch(() => []);
  return rows.map((h) => {
    const rem = parseHabitReminder(h.extra_data);
    return {
      id: h.id,
      name: h.name?.trim() || '习惯',
      enabled: rem.enabled,
      hour: rem.enabled ? rem.hour : 20,
      minute: rem.enabled ? rem.minute : 0,
    };
  });
}

export async function loadNotificationChannelDetail(): Promise<NotificationChannelDetailData> {
  const [settings, habits, review, weeklyReview] = await Promise.all([
    getNotificationCenterSettings(),
    loadHabitReminderRows(),
    getDailyReviewReminderSettings(),
    getWeeklyReviewReminderSettings(),
  ]);
  return { settings, habits, review, weeklyReview };
}

export async function resyncNotificationPreferences(
  ...args: Parameters<typeof resyncAppNotificationsAfterPreferenceChange>
) {
  return resyncAppNotificationsAfterPreferenceChange(...args);
}

/** 默认关闭的可选频道：整页「开启」时不强制打开，保持用户原选择 */
const OPT_IN_CATEGORY_IDS = new Set<NotificationCategoryId>([
  'health-ai-supplement-nudge',
  'finance-savings-nudge-reminder',
  'finance-ledger-wrap-reminder',
]);

export async function togglePageNotificationChannel(
  pageId: NotificationPageChannelId,
  enabled: boolean,
): Promise<NotificationCenterSettings> {
  const patch: Partial<NotificationCategoryPrefs> = {};
  for (const id of getCategoriesForPage(pageId)) {
    if (enabled && OPT_IN_CATEGORY_IDS.has(id)) {
      // 整页开启：不强制打开默认关的可选类
      continue;
    }
    patch[id] = enabled;
  }
  return patchNotificationCenterSettings({ categories: patch });
}

export async function toggleNotificationCategory(
  id: NotificationCategoryId,
  enabled: boolean,
): Promise<NotificationCenterSettings> {
  const next = await patchNotificationCenterSettings({ categories: { [id]: enabled } });
  return next;
}

export async function patchHealthPreferences(
  health: Partial<NotificationCenterSettings['health']>,
): Promise<NotificationCenterSettings> {
  const next = await patchNotificationCenterSettings({ health });
  return next;
}

export async function patchFinancePreferences(
  finance: Partial<FinanceReminderPrefs>,
): Promise<NotificationCenterSettings> {
  const next = await patchNotificationCenterSettings({ finance });
  return next;
}

export async function patchScheduleAdvancePreferences(
  advanceMinutes: number,
): Promise<NotificationCenterSettings> {
  const next = await patchNotificationCenterSettings({ schedule: { advanceMinutes } });
  return next;
}

export async function patchScheduleAdvanceByKindPreferences(
  kind: ScheduleSlotSubjectKind,
  minutes: number,
): Promise<NotificationCenterSettings> {
  const next = await patchNotificationCenterSettings({
    schedule: { advanceByKind: { [kind]: minutes } },
  });
  return next;
}

export async function patchSchedulePolicyPreferences(
  patch: Partial<NotificationCenterSettings['schedule']>,
): Promise<NotificationCenterSettings> {
  const next = await patchNotificationCenterSettings({ schedule: patch });
  return next;
}

export async function saveDailyReviewReminder(next: ReviewReminderPrefs) {
  await setDailyReviewReminderSettings(next);
  await syncDailyReviewReminderNotification(next);
  await resyncAppNotificationsAfterPreferenceChange();
}

export async function saveWeeklyReviewReminder(next: ReviewReminderPrefs) {
  await setWeeklyReviewReminderSettings(next);
  await syncWeeklyReviewReminderNotification(next);
  await resyncAppNotificationsAfterPreferenceChange();
}

export async function saveHabitReminder(
  habitId: string,
  reminder: { enabled: false } | { enabled: true; hour: number; minute: number },
): Promise<boolean> {
  const habit = (await getHabits()).find((h) => h.id === habitId);
  if (!habit) return false;
  const extra = mergeHabitReminderIntoExtraData(habit.extra_data, reminder);
  await updateHabit(habitId, { extra_data: extra });
  if (!reminder.enabled) {
    await syncHabitReminder({
      habitId,
      enabled: false,
      hour: 20,
      minute: 0,
      title: habit.name,
      extraData: extra,
    });
  } else {
    await syncHabitReminder({
      habitId,
      enabled: true,
      hour: reminder.hour,
      minute: reminder.minute,
      title: habit.name,
      extraData: extra,
    });
  }
  await resyncAppNotificationsAfterPreferenceChange();
  return true;
}
