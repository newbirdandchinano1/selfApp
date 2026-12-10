/**
 * useNotificationChannelDetailScreen（2.G.7）：无 JSX。
 */
/**
 * 提醒设置 · 页面频道详情：健康 / 财务 / 任务 / 复盘。
 * 旧类别 id 深链会解析到对应页面。
 * 业务读写统一走 hooks/profile/notification-channel-entity-writes，展示组件在 components/notifications/。
 */
import type { NotificationChannelTimePickerTarget } from '@/components/notifications/notification-channel-detail-shared';
import { styles } from '@/hooks/notifications/notification-channel-detail.styles';
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { dailyReviewReminderTimeToDate, formatDailyReviewReminderClock, formatWeeklyReviewReminderClock, getNotificationPageChannelMeta, isNotificationPageEnabled, loadNotificationChannelDetail, patchFinancePreferences, patchHealthPreferences, patchScheduleAdvanceByKindPreferences, patchScheduleAdvancePreferences, patchSchedulePolicyPreferences, readDailyReviewReminderTimeFromDate, readWeeklyReviewReminderTimeFromDate, resolveNotificationPageChannelId, resyncNotificationPreferences, saveDailyReviewReminder, saveHabitReminder, saveWeeklyReviewReminder, toggleNotificationCategory, togglePageNotificationChannel, weeklyReviewReminderTimeToDate, type HabitReminderRowUi, type HealthIntakeFocusKey, type NotificationCategoryId, type NotificationCenterSettings, type NotificationPageChannelId, type ScheduleSlotSubjectKind } from '@/hooks/notifications/notification-channel-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type NotificationChannelDetailScreenProps = {
  /** 页面频道 id，或兼容旧类别 id */
  categoryId: string;
};

export type NotificationChannelDetailScreenModel = Record<string, any>;

export function useNotificationChannelDetailScreen({
  categoryId: rawId
}: NotificationChannelDetailScreenProps): NotificationChannelDetailScreenModel {
const router = useRouter();
const {
  fold
} = useFoldTheme();
const {
  animate: motionOn
} = useFoldMotionGate();
const pageId = resolveNotificationPageChannelId(rawId);
const pageMeta = pageId ? getNotificationPageChannelMeta(pageId) : null;
const [loading, setLoading] = useState(true);
const [busy, setBusy] = useState(false);
const [settings, setSettings] = useState<NotificationCenterSettings | null>(null);
const [habits, setHabits] = useState<HabitReminderRowUi[]>([]);
const [reviewEnabled, setReviewEnabled] = useState(false);
const [reviewTime, setReviewTime] = useState(() => dailyReviewReminderTimeToDate(21, 0));
const [weeklyReviewEnabled, setWeeklyReviewEnabled] = useState(false);
const [weeklyReviewTime, setWeeklyReviewTime] = useState(() => weeklyReviewReminderTimeToDate(20, 0));
const [timePicker, setTimePicker] = useState<NotificationChannelTimePickerTarget | null>(null);
const [draftTime, setDraftTime] = useState(() => dailyReviewReminderTimeToDate(20, 0));
const reload = useCallback(async () => {
  setLoading(true);
  try {
    const {
      settings: nextSettings,
      habits: habitRows,
      review,
      weeklyReview
    } = await loadNotificationChannelDetail();
    setSettings(nextSettings);
    setHabits(habitRows);
    setReviewEnabled(review.enabled);
    setWeeklyReviewEnabled(weeklyReview.enabled);
    setWeeklyReviewTime(weeklyReviewReminderTimeToDate(weeklyReview.hour, weeklyReview.minute));
    setReviewTime(dailyReviewReminderTimeToDate(review.hour, review.minute));
  } catch (e) {
    console.warn('加载频道详情失败', e);
  } finally {
    setLoading(false);
  }
}, []);
useFocusEffect(useCallback(() => {
  void reload();
}, [reload]));
const applySettings = useCallback(async (next: NotificationCenterSettings) => {
  setSettings(next);
  setBusy(true);
  try {
    await resyncNotificationPreferences(next);
  } catch (e) {
    console.warn('应用通知偏好失败', e);
    toast.error('通知偏好已保存，但重新登记提醒时出错，请稍后重试。');
  } finally {
    setBusy(false);
  }
}, []);
const onPageToggle = useCallback(async (enabled: boolean) => {
  if (!pageId) return;
  setBusy(true);
  try {
    const next = await togglePageNotificationChannel(pageId, enabled);
    await applySettings(next);
  } catch (e) {
    console.warn('切换页面频道失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings, pageId]);
const onCategoryToggle = useCallback(async (id: NotificationCategoryId, enabled: boolean) => {
  setBusy(true);
  try {
    const next = await toggleNotificationCategory(id, enabled);
    await applySettings(next);
  } catch (e) {
    console.warn('切换通知类别失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings]);
const patchHealth = useCallback(async (health: Partial<NotificationCenterSettings['health']>) => {
  setBusy(true);
  try {
    const next = await patchHealthPreferences(health);
    await applySettings(next);
  } catch (e) {
    console.warn('保存健康提醒偏好失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings]);
const patchFinance = useCallback(async (finance: Partial<NotificationCenterSettings['finance']>) => {
  setBusy(true);
  try {
    const next = await patchFinancePreferences(finance);
    await applySettings(next);
  } catch (e) {
    console.warn('保存财务提醒偏好失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings]);
const patchScheduleAdvance = useCallback(async (advanceMinutes: number) => {
  setBusy(true);
  try {
    const next = await patchScheduleAdvancePreferences(advanceMinutes);
    await applySettings(next);
  } catch (e) {
    console.warn('保存日程表提醒偏好失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings]);
const patchScheduleAdvanceByKind = useCallback(async (kind: ScheduleSlotSubjectKind, minutes: number) => {
  setBusy(true);
  try {
    const next = await patchScheduleAdvanceByKindPreferences(kind, minutes);
    await applySettings(next);
  } catch (e) {
    console.warn('保存分类型提前量失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings]);
const patchSchedulePolicy = useCallback(async (patch: Partial<NotificationCenterSettings['schedule']>) => {
  setBusy(true);
  try {
    const next = await patchSchedulePolicyPreferences(patch);
    await applySettings(next);
  } catch (e) {
    console.warn('保存任务提醒策略失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings]);
const persistReview = useCallback(async (next: {
  enabled: boolean;
  hour: number;
  minute: number;
}) => {
  setBusy(true);
  try {
    setReviewEnabled(next.enabled);
    setReviewTime(dailyReviewReminderTimeToDate(next.hour, next.minute));
    await saveDailyReviewReminder(next);
  } catch (e) {
    console.warn('保存复盘提醒失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
  } finally {
    setBusy(false);
  }
}, []);
const persistWeeklyReview = useCallback(async (next: {
  enabled: boolean;
  hour: number;
  minute: number;
}) => {
  setBusy(true);
  try {
    setWeeklyReviewEnabled(next.enabled);
    setWeeklyReviewTime(weeklyReviewReminderTimeToDate(next.hour, next.minute));
    await saveWeeklyReviewReminder(next);
  } catch (e) {
    console.warn('保存周复盘提醒失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
  } finally {
    setBusy(false);
  }
}, []);
const persistHabitReminder = useCallback(async (habitId: string, reminder: {
  enabled: false;
} | {
  enabled: true;
  hour: number;
  minute: number;
}) => {
  setBusy(true);
  try {
    const saved = await saveHabitReminder(habitId, reminder);
    if (!saved) return;
    setHabits(prev => prev.map(h => h.id === habitId ? {
      ...h,
      enabled: reminder.enabled,
      hour: reminder.enabled ? reminder.hour : h.hour,
      minute: reminder.enabled ? reminder.minute : h.minute
    } : h));
  } catch (e) {
    console.warn('保存习惯提醒失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
  } finally {
    setBusy(false);
  }
}, []);
const openTimePicker = (kind: NonNullable<NotificationChannelTimePickerTarget>['kind'], initial: Date, habitIdOrMealIndex?: string | number) => {
  setDraftTime(initial);
  if (typeof habitIdOrMealIndex === 'number') {
    setTimePicker({
      kind,
      mealIndex: habitIdOrMealIndex
    });
  } else {
    setTimePicker({
      kind,
      habitId: habitIdOrMealIndex
    });
  }
};
const applyHealthClock = (kind: NonNullable<NotificationChannelTimePickerTarget>['kind'], hour: number, minute: number, mealIndex?: number) => {
  if (kind === 'health-wrap') {
    void patchHealth({
      wrapHour: hour,
      wrapMinute: minute,
      fixedHour: hour,
      fixedMinute: minute
    });
    return;
  }
  if (kind === 'health-meal' && typeof mealIndex === 'number') {
    const periods = settings?.health.periods;
    if (!periods || mealIndex < 0 || mealIndex >= periods.length) return;
    const nextPeriods = periods.map((p, i) =>
      i === mealIndex ? { ...p, hour, minute, enabled: true } : p,
    );
    void patchHealth({ periods: nextPeriods });
    return;
  }
  if (kind === 'health-quiet-start') {
    void patchHealth({
      quietStartHour: hour,
      quietStartMinute: minute
    });
    return;
  }
  if (kind === 'health-quiet-end') {
    void patchHealth({
      quietEndHour: hour,
      quietEndMinute: minute
    });
  }
};
const applyFinanceClock = (kind: NonNullable<NotificationChannelTimePickerTarget>['kind'], hour: number, minute: number) => {
  if (kind === 'finance-scheduled-wrap') {
    void patchFinance({
      scheduledEveningWrapHour: hour,
      scheduledEveningWrapMinute: minute
    });
    return;
  }
  if (kind === 'finance-savings') {
    void patchFinance({
      savingsNudgeHour: hour,
      savingsNudgeMinute: minute
    });
    return;
  }
  if (kind === 'finance-ledger-wrap') {
    void patchFinance({
      ledgerWrapHour: hour,
      ledgerWrapMinute: minute
    });
  }
};
const commitTimePicker = () => {
  if (!timePicker || !settings) {
    setTimePicker(null);
    return;
  }
  const {
    hour,
    minute
  } = readDailyReviewReminderTimeFromDate(draftTime);
  const kind = timePicker.kind;
  const mealIndex = timePicker.mealIndex;
  const habitId = timePicker.habitId;
  setTimePicker(null);
  if (kind === 'health-wrap' || kind === 'health-meal' || kind === 'health-quiet-start' || kind === 'health-quiet-end') {
    applyHealthClock(kind, hour, minute, mealIndex);
  } else if (kind === 'finance-scheduled-wrap' || kind === 'finance-savings' || kind === 'finance-ledger-wrap') {
    applyFinanceClock(kind, hour, minute);
  } else if (kind === 'review') {
    void persistReview({
      enabled: reviewEnabled,
      hour,
      minute
    });
  } else if (kind === 'weekly-review') {
    void persistWeeklyReview({
      enabled: weeklyReviewEnabled,
      hour,
      minute
    });
  } else if (kind === 'habit' && habitId) {
    void persistHabitReminder(habitId, {
      enabled: true,
      hour,
      minute
    });
  }
};
const onTimeChange = (event: DateTimePickerEvent, date?: Date) => {
  if (Platform.OS === 'android') {
    if (event.type === 'dismissed') {
      setTimePicker(null);
      return;
    }
    if (date) {
      setDraftTime(date);
      const {
        hour,
        minute
      } = readDailyReviewReminderTimeFromDate(date);
      const kind = timePicker?.kind;
      const habitId = timePicker?.habitId;
      const mealIndex = timePicker?.mealIndex;
      setTimePicker(null);
      if (kind === 'health-wrap' || kind === 'health-meal' || kind === 'health-quiet-start' || kind === 'health-quiet-end') {
        applyHealthClock(kind, hour, minute, mealIndex);
      } else if (kind === 'finance-scheduled-wrap' || kind === 'finance-savings' || kind === 'finance-ledger-wrap') {
        applyFinanceClock(kind, hour, minute);
      } else if (kind === 'review') void persistReview({
        enabled: reviewEnabled,
        hour,
        minute
      });else if (kind === 'weekly-review') void persistWeeklyReview({
        enabled: weeklyReviewEnabled,
        hour,
        minute
      });else if (kind === 'habit' && habitId) void persistHabitReminder(habitId, {
        enabled: true,
        hour,
        minute
      });
    }
    return;
  }
  if (date) setDraftTime(date);
};
const toggleFocusKey = (key: HealthIntakeFocusKey) => {
  const current = settings?.health;
  if (!current) return;
  const on = current.focusKeys.includes(key);
  if (on && current.focusKeys.length <= 1) {
    toast.info('至少保留一项关注');
    return;
  }
  const next = on ? current.focusKeys.filter(k => k !== key) : [...current.focusKeys, key];
  void patchHealth({
    focusKeys: next
  });
};
const masterOn = settings?.masterEnabled !== false;
const health = settings?.health;
const advance = settings?.schedule.advanceMinutes ?? 15;
const advanceByKind = settings?.schedule.advanceByKind ?? {
  task: advance,
  project: Math.min(advance, 10),
  habit: advance
};
const pageOn = pageId && settings ? isNotificationPageEnabled(pageId, settings.categories) : false;
const deliveryOn = masterOn && pageOn;
const scheduleOn = settings?.categories['schedule-slot-reminder'] !== false;
const deadlineOn = settings?.categories['task-deadline-reminder'] !== false;
const projectProgressOn = settings?.categories['project-progress-reminder'] !== false;
const dueSoonWindowDays = settings?.schedule.dueSoonWindowDays ?? 1;
const projectStaleDays = settings?.schedule.projectStaleDays ?? 3;
const overdueStickyEnabled = settings?.schedule.overdueStickyEnabled !== false;
const habitChannelOn = settings?.categories['habit-reminder'] !== false;
const reviewClock = formatDailyReviewReminderClock(readDailyReviewReminderTimeFromDate(reviewTime).hour, readDailyReviewReminderTimeFromDate(reviewTime).minute);
const weeklyReviewClock = formatWeeklyReviewReminderClock(readWeeklyReviewReminderTimeFromDate(weeklyReviewTime).hour, readWeeklyReviewReminderTimeFromDate(weeklyReviewTime).minute);
const habitEnabledCount = useMemo(() => habits.filter(h => h.enabled).length, [habits]);
const pickerOpen = timePicker !== null;

  return {
    advance,
    advanceByKind,
    applyFinanceClock,
    applyHealthClock,
    applySettings,
    busy,
    commitTimePicker,
    deadlineOn,
    deliveryOn,
    draftTime,
    dueSoonWindowDays,
    fold,
    habitChannelOn,
    habitEnabledCount,
    habits,
    health,
    loading,
    masterOn,
    motionOn,
    onCategoryToggle,
    onPageToggle,
    onTimeChange,
    openTimePicker,
    overdueStickyEnabled,
    pageId,
    pageMeta,
    pageOn,
    patchFinance,
    patchHealth,
    patchScheduleAdvance,
    patchScheduleAdvanceByKind,
    patchSchedulePolicy,
    persistHabitReminder,
    persistReview,
    persistWeeklyReview,
    pickerOpen,
    projectProgressOn,
    projectStaleDays,
    rawId,
    reload,
    reviewClock,
    reviewEnabled,
    reviewTime,
    router,
    scheduleOn,
    setBusy,
    setDraftTime,
    setHabits,
    setLoading,
    setReviewEnabled,
    setReviewTime,
    setSettings,
    setTimePicker,
    setWeeklyReviewEnabled,
    setWeeklyReviewTime,
    settings,
    timePicker,
    toggleFocusKey,
    weeklyReviewClock,
    weeklyReviewEnabled,
    weeklyReviewTime,
  };
}
