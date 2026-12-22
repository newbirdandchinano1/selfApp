/**
 * 复盘设置装载 / 落库门面（2.F.5）：无 React UI。
 */
import {
  countEditableDailyEntries,
  countFilledDailyEntries,
  loadReviewPeriodSnapshot,
} from '@/hooks/review/review-utils';
import {
  dailyReviewReminderTimeToDate,
  getDailyReviewReminderSettings,
  setDailyReviewReminderSettings,
} from '@/lib/review/daily-review-reminder-settings';
import { syncDailyReviewReminderNotification } from '@/lib/review/daily-review-reminder-notifications';
import {
  DEFAULT_REVIEW_POINTS_SETTINGS,
  loadReviewPointsSettings,
  saveReviewPointsSettings,
  type ReviewPointsSettings,
} from '@/lib/review/review-points-settings';
import { formatPoints } from '@/lib/reward-points';
import { setWeeklyReviewConfiguredWeekday } from '@/lib/review/weekly-review-settings';
import {
  getWeeklyReviewReminderSettings,
  setWeeklyReviewReminderSettings,
  weeklyReviewReminderTimeToDate,
} from '@/lib/review/weekly-review-reminder-settings';
import { syncWeeklyReviewReminderNotification } from '@/lib/review/weekly-review-reminder-notifications';

export type ReviewSettingsLoaded = {
  configuredDow: number | null;
  weekRangeLabel: string;
  filledCount: number;
  editableCount: number;
  dailyReminderEnabled: boolean;
  dailyReminderTime: Date;
  weeklyReminderEnabled: boolean;
  weeklyReminderTime: Date;
  pointsSettings: ReviewPointsSettings;
  dailyRewardText: string;
  streak7BonusText: string;
};

export async function loadReviewSettingsBundle(todayYmd: string): Promise<ReviewSettingsLoaded> {
  const [snapshot, reminderSettings, weeklyReminderSettings, reviewPoints] = await Promise.all([
    loadReviewPeriodSnapshot(todayYmd),
    getDailyReviewReminderSettings(),
    getWeeklyReviewReminderSettings(),
    loadReviewPointsSettings(),
  ]);
  return {
    configuredDow: snapshot.configuredDow,
    weekRangeLabel: snapshot.weekRangeLabel,
    filledCount: countFilledDailyEntries(
      snapshot.dailyEntries,
      snapshot.reviewCycleEndYmd,
      snapshot.configuredDow,
    ),
    editableCount: countEditableDailyEntries(
      snapshot.dailyEntries,
      snapshot.reviewCycleEndYmd,
      snapshot.configuredDow,
      todayYmd,
      { openClock: { hour: reminderSettings.hour, minute: reminderSettings.minute } },
    ),
    dailyReminderEnabled: reminderSettings.enabled,
    dailyReminderTime: dailyReviewReminderTimeToDate(reminderSettings.hour, reminderSettings.minute),
    weeklyReminderEnabled: weeklyReminderSettings.enabled,
    weeklyReminderTime: weeklyReviewReminderTimeToDate(
      weeklyReminderSettings.hour,
      weeklyReminderSettings.minute,
    ),
    pointsSettings: reviewPoints,
    dailyRewardText: formatPoints(reviewPoints.dailyRewardPoints),
    streak7BonusText: formatPoints(reviewPoints.streak7BonusPoints),
  };
}

export async function persistDailyReminderSettings(next: {
  enabled: boolean;
  hour: number;
  minute: number;
}) {
  await setDailyReviewReminderSettings(next);
  return syncDailyReviewReminderNotification(next);
}

export async function persistWeeklyReminderSettings(next: {
  enabled: boolean;
  hour: number;
  minute: number;
}) {
  await setWeeklyReviewReminderSettings(next);
  return syncWeeklyReviewReminderNotification(next);
}

export async function persistReviewPointsSettingsBundle(next: ReviewPointsSettings) {
  return saveReviewPointsSettings(next);
}

export async function persistWeeklyReviewWeekday(d: number) {
  await setWeeklyReviewConfiguredWeekday(d);
  void syncDailyReviewReminderNotification();
  void syncWeeklyReviewReminderNotification();
}

export { DEFAULT_REVIEW_POINTS_SETTINGS };
