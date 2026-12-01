/**
 * 复盘设置业务 Hook（2.F.5）：无 JSX。
 * 纯规则 → review-settings-derived；装载/落库 → review-settings-persist。
 */
import { WEEKLY_REVIEW_WEEKDAY_LABELS } from '@/hooks/review/review-utils';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  buildStreakTierPoints,
  buildWeekRewardProgress,
  REVIEW_SETTINGS_PAGE_API_KEY,
  WEEK_CN,
  WEEK_EN,
  WEEK_ORDER,
  ymdToDate,
} from '@/hooks/review/review-settings-derived';
import {
  DEFAULT_REVIEW_POINTS_SETTINGS,
  loadReviewSettingsBundle,
  persistDailyReminderSettings,
  persistReviewPointsSettingsBundle,
  persistWeeklyReminderSettings,
  persistWeeklyReviewWeekday,
} from '@/hooks/review/review-settings-persist';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import {
  dailyReviewReminderTimeToDate,
  formatDailyReviewReminderClock,
  readDailyReviewReminderTimeFromDate,
} from '@/lib/review/daily-review-reminder-settings';
import { resetPageApiSession, shouldSkipPageFocusApiRefresh } from '@/lib/page-api-session';
import type { ReviewPointsSettings } from '@/lib/review/review-points-settings';
import { formatPoints, normalizeRewardPoints } from '@/lib/reward-points';
import {
  formatWeeklyReviewReminderClock,
  readWeeklyReviewReminderTimeFromDate,
  weeklyReviewReminderTimeToDate,
} from '@/lib/review/weekly-review-reminder-settings';
import type { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Platform, type RefreshControlProps } from 'react-native';

export type ReviewSettingsScreenModel = {
  isDark: boolean;
  loading: boolean;
  synced: boolean;
  configuredDow: number | null;
  weekRangeLabel: string;
  filledCount: number;
  editableCount: number;
  weekdayBusy: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: Date;
  dailyReminderTimePickerOpen: boolean;
  dailyReminderBusy: boolean;
  weeklyReminderEnabled: boolean;
  weeklyReminderTime: Date;
  weeklyReminderTimePickerOpen: boolean;
  weeklyReminderBusy: boolean;
  pointsSettings: ReviewPointsSettings;
  dailyRewardText: string;
  streak7BonusText: string;
  pointsBusy: boolean;
  todayWeekdayLabel: string;
  remainingDays: number;
  progressRatio: number;
  weekEarned: number;
  streakReached: boolean;
  tierPoints: { days: number; points: number }[];
  refreshControl: React.ReactElement<RefreshControlProps>;
  weekOrder: typeof WEEK_ORDER;
  weekCn: typeof WEEK_CN;
  weekEn: typeof WEEK_EN;
  weekdayLabels: typeof WEEKLY_REVIEW_WEEKDAY_LABELS;
  formatDailyClock: typeof formatDailyReviewReminderClock;
  formatWeeklyClock: typeof formatWeeklyReviewReminderClock;
  formatPoints: typeof formatPoints;
  setDailyRewardText: (text: string) => void;
  setStreak7BonusText: (text: string) => void;
  setDailyReminderTime: (date: Date) => void;
  setWeeklyReminderTime: (date: Date) => void;
  setDailyReminderTimePickerOpen: (open: boolean) => void;
  setWeeklyReminderTimePickerOpen: (open: boolean) => void;
  onPickWeekday: (d: number) => void;
  onToggleDailyReminder: () => void;
  onConfirmDailyReminderTime: () => void;
  onDailyReminderTimePickerChange: (event: DateTimePickerEvent, date?: Date) => void;
  onToggleWeeklyReminder: () => void;
  onConfirmWeeklyReminderTime: () => void;
  onWeeklyReminderTimePickerChange: (event: DateTimePickerEvent, date?: Date) => void;
  onTogglePointsEnabled: () => void;
  onBlurDailyReward: () => void;
  onBlurStreak7Bonus: () => void;
  systemSettings: () => void;
  openHub: () => void;
  openCalendar: () => void;
  openTemplate: () => void;
  onBack: () => void;
};

export function useReviewSettingsScreen(): ReviewSettingsScreenModel {
  const router = useRouter();
  const { isDark } = useAppTheme();
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const { wrapLoad } = usePageApiSync(REVIEW_SETTINGS_PAGE_API_KEY);

  const [loading, setLoading] = useState(true);
  const [synced, setSynced] = useState(false);
  const [configuredDow, setConfiguredDow] = useState<number | null>(null);
  const [weekRangeLabel, setWeekRangeLabel] = useState('');
  const [filledCount, setFilledCount] = useState(0);
  const [editableCount, setEditableCount] = useState(0);
  const [weekdayBusy, setWeekdayBusy] = useState(false);
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(false);
  const [dailyReminderTime, setDailyReminderTime] = useState(() =>
    dailyReviewReminderTimeToDate(21, 0),
  );
  const [dailyReminderTimePickerOpen, setDailyReminderTimePickerOpen] = useState(false);
  const [dailyReminderBusy, setDailyReminderBusy] = useState(false);
  const [weeklyReminderEnabled, setWeeklyReminderEnabled] = useState(false);
  const [weeklyReminderTime, setWeeklyReminderTime] = useState(() =>
    weeklyReviewReminderTimeToDate(20, 0),
  );
  const [weeklyReminderTimePickerOpen, setWeeklyReminderTimePickerOpen] = useState(false);
  const [weeklyReminderBusy, setWeeklyReminderBusy] = useState(false);
  const [pointsSettings, setPointsSettings] = useState<ReviewPointsSettings>(
    DEFAULT_REVIEW_POINTS_SETTINGS,
  );
  const [dailyRewardText, setDailyRewardText] = useState(
    formatPoints(DEFAULT_REVIEW_POINTS_SETTINGS.dailyRewardPoints),
  );
  const [streak7BonusText, setStreak7BonusText] = useState(
    formatPoints(DEFAULT_REVIEW_POINTS_SETTINGS.streak7BonusPoints),
  );
  const [pointsBusy, setPointsBusy] = useState(false);

  const reload = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      try {
        await wrapLoad(async () => {
          const bundle = await loadReviewSettingsBundle(todayYmd);
          setConfiguredDow(bundle.configuredDow);
          setWeekRangeLabel(bundle.weekRangeLabel);
          setFilledCount(bundle.filledCount);
          setEditableCount(bundle.editableCount);
          setDailyReminderEnabled(bundle.dailyReminderEnabled);
          setDailyReminderTime(bundle.dailyReminderTime);
          setWeeklyReminderEnabled(bundle.weeklyReminderEnabled);
          setWeeklyReminderTime(bundle.weeklyReminderTime);
          setPointsSettings(bundle.pointsSettings);
          setDailyRewardText(bundle.dailyRewardText);
          setStreak7BonusText(bundle.streak7BonusText);
          setSynced(true);
        }, forceRefresh);
      } finally {
        setLoading(false);
      }
    },
    [todayYmd, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(REVIEW_SETTINGS_PAGE_API_KEY, reload);

  useFocusEffect(
    useCallback(() => {
      if (shouldSkipPageFocusApiRefresh(REVIEW_SETTINGS_PAGE_API_KEY)) {
        setLoading(false);
        return;
      }
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    return () => resetPageApiSession(REVIEW_SETTINGS_PAGE_API_KEY);
  }, []);

  const persistDailyReminder = useCallback(
    async (next: { enabled: boolean; hour: number; minute: number }) => {
      setDailyReminderBusy(true);
      try {
        const { permissionDenied, scheduled } = await persistDailyReminderSettings(next);
        setDailyReminderEnabled(next.enabled);
        setDailyReminderTime(dailyReviewReminderTimeToDate(next.hour, next.minute));
        if (next.enabled && permissionDenied) {
          Alert.alert(
            '需要通知权限',
            '已保存提醒设置，但系统未授予通知权限，提醒将无法送达。请在系统设置中为本应用开启通知。',
          );
        } else if (next.enabled && !scheduled && Platform.OS !== 'web') {
          Alert.alert('提醒未生效', '请稍后再试，或检查系统通知设置。');
        }
      } catch (e) {
        console.warn('daily review reminder', e);
        toast.error(toUserMessage(e, '保存失败，请稍后重试'));
      } finally {
        setDailyReminderBusy(false);
      }
    },
    [],
  );

  const persistWeeklyReminder = useCallback(
    async (next: { enabled: boolean; hour: number; minute: number }) => {
      setWeeklyReminderBusy(true);
      try {
        const { permissionDenied, scheduled } = await persistWeeklyReminderSettings(next);
        setWeeklyReminderEnabled(next.enabled);
        setWeeklyReminderTime(weeklyReviewReminderTimeToDate(next.hour, next.minute));
        if (next.enabled && permissionDenied) {
          Alert.alert(
            '需要通知权限',
            '已保存提醒设置，但系统未授予通知权限，提醒将无法送达。请在系统设置中为本应用开启通知。',
          );
        } else if (next.enabled && !scheduled && Platform.OS !== 'web') {
          Alert.alert(
            '提醒未生效',
            configuredDow === null
              ? '请先选定每周复盘日，再开启周复盘提醒。'
              : '请稍后再试，或检查系统通知设置。',
          );
        }
      } catch (e) {
        console.warn('weekly review reminder', e);
        toast.error(toUserMessage(e, '保存失败，请稍后重试'));
      } finally {
        setWeeklyReminderBusy(false);
      }
    },
    [configuredDow],
  );

  const persistPointsSettings = useCallback(async (next: ReviewPointsSettings) => {
    setPointsBusy(true);
    try {
      const saved = await persistReviewPointsSettingsBundle(next);
      setPointsSettings(saved);
      setDailyRewardText(formatPoints(saved.dailyRewardPoints));
      setStreak7BonusText(formatPoints(saved.streak7BonusPoints));
    } catch (e) {
      console.warn('review points settings', e);
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setPointsBusy(false);
    }
  }, []);

  const onTogglePointsEnabled = useCallback(() => {
    const nextEnabled = !pointsSettings.enabled;
    const next: ReviewPointsSettings = {
      ...pointsSettings,
      enabled: nextEnabled,
      dailyRewardPoints: normalizeRewardPoints(dailyRewardText),
      streak7BonusPoints: normalizeRewardPoints(streak7BonusText),
    };
    setPointsSettings(next);
    void persistPointsSettings(next);
  }, [dailyRewardText, persistPointsSettings, pointsSettings, streak7BonusText]);

  const onBlurDailyReward = useCallback(() => {
    const dailyRewardPoints = normalizeRewardPoints(dailyRewardText);
    setDailyRewardText(formatPoints(dailyRewardPoints));
    if (dailyRewardPoints === pointsSettings.dailyRewardPoints) return;
    void persistPointsSettings({ ...pointsSettings, dailyRewardPoints });
  }, [dailyRewardText, persistPointsSettings, pointsSettings]);

  const onBlurStreak7Bonus = useCallback(() => {
    const streak7BonusPoints = normalizeRewardPoints(streak7BonusText);
    setStreak7BonusText(formatPoints(streak7BonusPoints));
    if (streak7BonusPoints === pointsSettings.streak7BonusPoints) return;
    void persistPointsSettings({ ...pointsSettings, streak7BonusPoints });
  }, [persistPointsSettings, pointsSettings, streak7BonusText]);

  const onToggleDailyReminder = useCallback(() => {
    const nextEnabled = !dailyReminderEnabled;
    const { hour, minute } = readDailyReviewReminderTimeFromDate(dailyReminderTime);
    setDailyReminderEnabled(nextEnabled);
    void persistDailyReminder({ enabled: nextEnabled, hour, minute });
  }, [dailyReminderEnabled, dailyReminderTime, persistDailyReminder]);

  const onConfirmDailyReminderTime = useCallback(() => {
    const { hour, minute } = readDailyReviewReminderTimeFromDate(dailyReminderTime);
    setDailyReminderTimePickerOpen(false);
    void persistDailyReminder({ enabled: dailyReminderEnabled, hour, minute });
  }, [dailyReminderEnabled, dailyReminderTime, persistDailyReminder]);

  const onDailyReminderTimePickerChange = useCallback(
    (event: DateTimePickerEvent, date?: Date) => {
      if (Platform.OS === 'android') {
        setDailyReminderTimePickerOpen(false);
      }
      if (event.type === 'dismissed') return;
      if (!date) return;
      const { hour, minute } = readDailyReviewReminderTimeFromDate(date);
      const normalized = dailyReviewReminderTimeToDate(hour, minute);
      setDailyReminderTime(normalized);
      if (Platform.OS === 'android') {
        void persistDailyReminder({ enabled: dailyReminderEnabled, hour, minute });
      }
    },
    [dailyReminderEnabled, persistDailyReminder],
  );

  const onPickWeekday = useCallback(
    async (d: number) => {
      if (weekdayBusy || configuredDow === d) return;
      setWeekdayBusy(true);
      try {
        await persistWeeklyReviewWeekday(d);
        setConfiguredDow(d);
        toast.success(`周复盘日已设为每${WEEKLY_REVIEW_WEEKDAY_LABELS[d]}`);
        void reload();
      } catch (e) {
        toast.error(toUserMessage(e, '保存失败，请稍后重试'));
      } finally {
        setWeekdayBusy(false);
      }
    },
    [configuredDow, reload, weekdayBusy],
  );

  const onToggleWeeklyReminder = useCallback(() => {
    const nextEnabled = !weeklyReminderEnabled;
    const { hour, minute } = readWeeklyReviewReminderTimeFromDate(weeklyReminderTime);
    void persistWeeklyReminder({ enabled: nextEnabled, hour, minute });
  }, [persistWeeklyReminder, weeklyReminderEnabled, weeklyReminderTime]);

  const onConfirmWeeklyReminderTime = useCallback(() => {
    const { hour, minute } = readWeeklyReviewReminderTimeFromDate(weeklyReminderTime);
    setWeeklyReminderTimePickerOpen(false);
    void persistWeeklyReminder({ enabled: weeklyReminderEnabled, hour, minute });
  }, [persistWeeklyReminder, weeklyReminderEnabled, weeklyReminderTime]);

  const onWeeklyReminderTimePickerChange = useCallback(
    (event: DateTimePickerEvent, date?: Date) => {
      if (Platform.OS === 'android') {
        setWeeklyReminderTimePickerOpen(false);
      }
      if (event.type === 'dismissed') return;
      if (!date) return;
      const { hour, minute } = readWeeklyReviewReminderTimeFromDate(date);
      const normalized = weeklyReviewReminderTimeToDate(hour, minute);
      setWeeklyReminderTime(normalized);
      if (Platform.OS === 'android') {
        void persistWeeklyReminder({ enabled: weeklyReminderEnabled, hour, minute });
      }
    },
    [persistWeeklyReminder, weeklyReminderEnabled],
  );

  const todayDow = useMemo(() => ymdToDate(todayYmd).getDay(), [todayYmd]);
  const todayWeekdayLabel = WEEKLY_REVIEW_WEEKDAY_LABELS[todayDow] ?? '';
  const { remainingDays, progressRatio, weekEarned, streakReached } = buildWeekRewardProgress({
    filledCount,
    editableCount,
    pointsSettings,
  });
  const tierPoints = useMemo(
    () => buildStreakTierPoints(pointsSettings.streak7BonusPoints),
    [pointsSettings.streak7BonusPoints],
  );

  const systemSettings = useCallback(() => {
    if (Platform.OS === 'web') return;
    void Linking.openSettings().catch(() => {
      toast.error('无法打开系统设置，请手动前往');
    });
  }, []);

  return {
    isDark,
    loading,
    synced,
    configuredDow,
    weekRangeLabel,
    filledCount,
    editableCount,
    weekdayBusy,
    dailyReminderEnabled,
    dailyReminderTime,
    dailyReminderTimePickerOpen,
    dailyReminderBusy,
    weeklyReminderEnabled,
    weeklyReminderTime,
    weeklyReminderTimePickerOpen,
    weeklyReminderBusy,
    pointsSettings,
    dailyRewardText,
    streak7BonusText,
    pointsBusy,
    todayWeekdayLabel,
    remainingDays,
    progressRatio,
    weekEarned,
    streakReached,
    tierPoints,
    refreshControl,
    weekOrder: WEEK_ORDER,
    weekCn: WEEK_CN,
    weekEn: WEEK_EN,
    weekdayLabels: WEEKLY_REVIEW_WEEKDAY_LABELS,
    formatDailyClock: formatDailyReviewReminderClock,
    formatWeeklyClock: formatWeeklyReviewReminderClock,
    formatPoints,
    setDailyRewardText,
    setStreak7BonusText,
    setDailyReminderTime,
    setWeeklyReminderTime,
    setDailyReminderTimePickerOpen,
    setWeeklyReminderTimePickerOpen,
    onPickWeekday: (d) => {
      void onPickWeekday(d);
    },
    onToggleDailyReminder,
    onConfirmDailyReminderTime,
    onDailyReminderTimePickerChange,
    onToggleWeeklyReminder,
    onConfirmWeeklyReminderTime,
    onWeeklyReminderTimePickerChange,
    onTogglePointsEnabled,
    onBlurDailyReward,
    onBlurStreak7Bonus,
    systemSettings,
    openHub: () => router.navigate('/review'),
    openCalendar: () => router.push('/review-calendar'),
    openTemplate: () => router.push('/review-template-settings'),
    onBack: () => router.back(),
  };
}
