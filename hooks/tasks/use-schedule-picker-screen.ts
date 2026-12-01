/**
 * 日程选择器业务 Hook（1.G.3c）：状态、派生标签、选择/提醒/重复逻辑与导航。
 * 页层不再直连 repository / page-api / SQL（本页本就无直连）；View 只消费 model。
 */
import { FOLD_MOTION_EASE, useFoldMotionGate } from '@/hooks/fold-motion';
import {
  clampDateInLimit,
  clampRangeInLimit,
  DATE_QUICK_CHIPS,
  formatLimitLabel,
  formatRepeatSummary,
  formatSelectedDayLabel,
  formatTime,
  getCurrentWeekStart,
  getLocalWeekdayMon1,
  getMonthDiff,
  getTimeRange,
  getUpcomingWeekday,
  parseDateFromYMD,
  parseDateLimit,
  parseDateTime,
  REMINDER_ADVANCED,
  REMINDER_OPTIONS,
  REMINDER_PRIMARY,
  REPEAT_OPTIONS,
  SLOT_ADVANCE_OPTIONS,
  TIME_QUICK_CHIPS,
  toLocalYMD,
  type ReminderOption,
  type RepeatOption,
  type SchedulePickerInitialValue,
  type SchedulePickerReturnParams,
  type SettingModalStage,
  type SettingPickerType,
  type TabMode,
  type TimeRangeKey,
} from '@/hooks/tasks/schedule-picker-helpers';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import type { SchedulePickerOverlayColors } from '@/components/tasks/schedule-picker-overlays';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import type { TaskAiScheduleDraft, TaskParseScheduleJson } from '@/lib/ai-api-client';
import { toast, Alert } from '@/lib/app-feedback';
import { addDays } from '@/lib/date';
import {
  normalizeRouteParam,
  setSchedulePickerResult,
  type SchedulePickerResult,
} from '@/lib/tasks/schedule-picker-bridge';
import { formatScheduleLocalDateTime } from '@/lib/schedule/meta';
import { clampAdvanceMinutesOverride, formatTaskReminderOptionLabel } from '@/lib/tasks/task-reminder-schedule';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  isDateInLimit,
  startOfDay,
  type DateLimit,
  type DateRange,
} from '@/hooks/tasks/schedule-picker-calendar-helpers';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

export type SchedulePickerScreenModel = {
  // 主题
  tf: ReturnType<typeof useTaskFoldTheme>['tf'];
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  isDark: boolean;
  colors: SchedulePickerOverlayColors & {
    background: string;
    headerScrim: string;
    surface: string;
    capsule: string;
    primary: string;
    onPrimary: string;
    text: string;
    textSecondary: string;
    outline: string;
    input: string;
    primaryMuted: string;
    primaryRing: string;
    danger: string;
    overlay: string;
  };
  // 动画 / 入场
  enterAnimate: boolean;
  holdEntrance: boolean;
  showContent: boolean;
  tabSlide: Animated.Value;
  pickTabWidth: number;
  onPickTabLayout: (width: number) => void;
  calBloomArmed: boolean;
  calBloomMonthOffset: number | null;
  riseStaggerMs: number;
  // 尺寸
  insetsTop: number;
  footPad: number;
  // 顶栏
  dateLimitSub: string;
  onClose: () => void;
  onClear: () => void;
  // 日期/时刻 Tab
  tab: TabMode;
  onSelectDateTab: () => void;
  onSelectTimeTab: () => void;
  isSingleDayLimit: boolean;
  quickChips: string[];
  selectedQuickChip: string;
  onQuickChipPress: (chip: string) => void;
  // 日历
  today: Date;
  todayStart: Date;
  monthOffset: number;
  onMonthOffsetChange: (next: number | ((prev: number) => number)) => void;
  selectedDate: Date | null;
  activeRange: DateRange | null;
  dateLimit: DateLimit | null;
  onDayPress: (year: number, month: number, day: number) => void;
  foldCardBg: string;
  // 设置面板
  hasExactTime: boolean;
  allDay: boolean;
  onToggleExactOrAllDay: (next: boolean) => void;
  selectedDayLabel: string;
  startTimeLabel: string;
  endTimeLabel: string;
  onOpenStartTime: () => void;
  onOpenEndTime: () => void;
  onOpenAi: () => void;
  onOpenReminder: () => void;
  reminderSettingHint: string;
  showReminderTimeRow: boolean;
  reminderTimeLabel: string;
  onOpenReminderTime: () => void;
  advanceLabel: string;
  onOpenAdvance: () => void;
  onOpenRepeat: () => void;
  repeatSummary: string;
  // 页脚
  onCancel: () => void;
  onConfirm: () => void;
  // 弹层 · AI
  aiOpen: boolean;
  onCloseAi: () => void;
  currentDueYmd: string | null;
  currentSchedule: TaskAiScheduleDraft | Record<string, unknown> | null;
  onApplyAi: (draft: TaskParseScheduleJson) => void;
  // 弹层 · 时间
  timePickerVisible: boolean;
  timePickerTitle: string;
  timeDraft: Date;
  onChangeTimeDraft: (date: Date) => void;
  onCancelTimePicker: () => void;
  onConfirmTimePicker: () => void;
  // 弹层 · 提醒时刻
  reminderTimePickerVisible: boolean;
  reminderTimeDraft: Date;
  onChangeReminderTimeDraft: (date: Date) => void;
  onCancelReminderTimePicker: () => void;
  onConfirmReminderTimePicker: () => void;
  // 弹层 · 设置（提醒 / 重复 / 每年）
  settingPickerVisible: boolean;
  onRequestCloseSettingPicker: () => void;
  settingPickerTitle: string;
  settingModalStage: SettingModalStage;
  settingPickerOptions: string[];
  settingPickerValue: string;
  displaySettingType: SettingPickerType;
  showAdvancedReminder: boolean;
  onSelectSettingOption: (option: string) => void;
  onShowAdvancedReminder: () => void;
  repeatOption: RepeatOption;
  weeklyDays: number[];
  monthlyDays: number[];
  onToggleWeeklyDay: (day: number) => void;
  onToggleMonthlyDay: (day: number) => void;
  yearlyDate: Date;
  yearlyDatePickerVisible: boolean;
  onOpenYearlyDatePicker: () => void;
  onCloseYearlyDatePicker: () => void;
  onChangeYearlyDate: (date: Date) => void;
  yearlyPickerMinDate: Date;
  yearlyPickerMaxDate: Date;
  onCompleteRepeatDetail: () => void;
};

export function useSchedulePickerScreen(): SchedulePickerScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<SchedulePickerReturnParams>();
  const sourceKey = React.useMemo(
    () => normalizeRouteParam(params.source as string | string[] | undefined),
    [params.source],
  );
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const { animate: foldAnimate, motionReduced, motionReady } = useFoldMotionGate();
  const enterReady = motionReady;
  const showContent = enterReady || (motionReady && motionReduced);
  const enterAnimate = foldAnimate && enterReady;
  const holdEntrance = !motionReduced;
  /** 只给入场时那一页月历播周错峰，换月/邻页不重播 */
  const calBloomMonthRef = React.useRef<number | null>(null);
  /** FlatList 量宽/定位完成后再解锁，否则入场动画会被 scrollToIndex 打断成「瞬出」 */
  const [calBloomArmed, setCalBloomArmed] = React.useState(false);
  const tabSlide = React.useRef(new Animated.Value(0)).current;
  const [pickTabWidth, setPickTabWidth] = React.useState(0);
  /** 折页令牌 → 旧 colors 形状，弹层与月历格子复用 */
  const colors = React.useMemo(
    () => ({
      background: tf.paper,
      headerScrim: tf.paper,
      surface: isDark ? 'rgba(255,252,245,0.08)' : tf.card,
      capsule: tf.track,
      primary: tf.pond,
      onPrimary: tf.onPond,
      text: tf.ink,
      textSecondary: tf.muted,
      outline: tf.line2,
      input: isDark ? tf.paper2 : 'rgba(255,252,245,0.72)',
      primaryMuted: tf.lily2,
      primaryRing: tf.sage,
      danger: tf.clay,
      overlay: tf.dim,
      timePickerCardBg: isDark ? tf.paper2 : tf.card,
      settingCardBg: isDark ? 'rgba(255,252,245,0.08)' : tf.card,
    }),
    [isDark, tf],
  );

  const { logicalTodayDate } = usePageDayBoundary('tasks');
  const today = React.useMemo(() => startOfDay(logicalTodayDate), [logicalTodayDate]);
  const todayStart = today;
  const dateLimit = React.useMemo(
    () => parseDateLimit(typeof params.dateLimit === 'string' ? params.dateLimit : undefined),
    [params.dateLimit],
  );
  const isSingleDayLimit = React.useMemo(() => {
    if (!dateLimit?.start || !dateLimit.end) return false;
    return dateLimit.start.getTime() === dateLimit.end.getTime();
  }, [dateLimit]);
  const [tab, setTab] = React.useState<TabMode>('date');
  React.useEffect(() => {
    Animated.timing(tabSlide, {
      toValue: tab === 'time' ? 1 : 0,
      duration: foldAnimate ? TaskFoldMotion.pickTabInd : 120,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    }).start();
  }, [foldAnimate, tab, tabSlide]);
  const [selectedDate, setSelectedDate] = React.useState<Date | null>(null);
  const [selectedQuickChip, setSelectedQuickChip] = React.useState<string>('');
  const [timeRangeKey, setTimeRangeKey] = React.useState<TimeRangeKey | null>(null);
  React.useEffect(() => {
    void timeRangeKey;
  }, [timeRangeKey]);
  const [timeRange, setTimeRange] = React.useState<DateRange | null>(null);
  const [timeSelectingEnd, setTimeSelectingEnd] = React.useState(false);
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [allDay, setAllDay] = React.useState(true);
  const [hasExactTime, setHasExactTime] = React.useState(false);
  const [startTime, setStartTime] = React.useState<Date>(() => {
    const initial = new Date(todayStart);
    initial.setHours(13, 0, 0, 0);
    return initial;
  });
  const [endTime, setEndTime] = React.useState<Date>(() => {
    const initial = new Date(todayStart);
    initial.setHours(14, 0, 0, 0);
    return initial;
  });
  const [timePickerVisible, setTimePickerVisible] = React.useState(false);
  const [yearlyDatePickerVisible, setYearlyDatePickerVisible] = React.useState(false);
  const yearlyPickerOpenTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [settingPickerType, setSettingPickerType] = React.useState<SettingPickerType>(null);
  // 缓存弹窗关闭动画期间的类型，避免 UI 因为 state 先置空而闪烁
  const lastSettingPickerType = React.useRef<SettingPickerType>(null);
  if (settingPickerType !== null) {
    lastSettingPickerType.current = settingPickerType;
  }
  const displaySettingType = settingPickerType || lastSettingPickerType.current;
  const [reminderOption, setReminderOption] = React.useState<ReminderOption>('不提前');
  const [showAdvancedReminder, setShowAdvancedReminder] = React.useState(false);
  const [advanceMinutesOverride, setAdvanceMinutesOverride] = React.useState<number | null>(null);
  const defaultReminderTime = React.useMemo(() => {
    const t = new Date(todayStart);
    t.setHours(9, 0, 0, 0);
    return t;
  }, [todayStart]);
  const [reminderTime, setReminderTime] = React.useState<Date>(() => defaultReminderTime);
  const [reminderTimePickerVisible, setReminderTimePickerVisible] = React.useState(false);
  const [reminderTimeDraft, setReminderTimeDraft] = React.useState<Date>(() => defaultReminderTime);
  const reminderTimeUserSetRef = React.useRef(false);
  const [repeatOption, setRepeatOption] = React.useState<RepeatOption>('不重复');
  const [aiScheduleOpen, setAiScheduleOpen] = React.useState(false);
  const [settingModalStage, setSettingModalStage] = React.useState<SettingModalStage>('options');
  const [weeklyDays, setWeeklyDays] = React.useState<number[]>([1]);
  const [monthlyDays, setMonthlyDays] = React.useState<number[]>([1]);
  const [yearlyDate, setYearlyDate] = React.useState<Date>(() => new Date(todayStart));
  const [timeDraft, setTimeDraft] = React.useState<Date>(startTime);
  const [timePickerTarget, setTimePickerTarget] = React.useState<'start' | 'end'>('start');
  const hasAppliedInitialRef = React.useRef(false);

  const showToast = React.useCallback((message: string) => {
    toast.warn(message);
  }, []);

  const handleQuickChipPress = (chip: string) => {
    setSelectedQuickChip(chip);

    if (chip === '今天' || chip === '今晚') {
      const target = clampDateInLimit(todayStart, dateLimit);
      setTab('date');
      setTimeRangeKey(null);
      setTimeRange(null);
      setTimeSelectingEnd(false);
      setSelectedDate(target);
      setMonthOffset(getMonthDiff(todayStart, target));

      if (chip === '今晚') {
        setAllDay(false);
        setHasExactTime(true);
        const start = new Date(todayStart);
        start.setHours(20, 0, 0, 0);
        const end = new Date(todayStart);
        end.setHours(21, 0, 0, 0);
        setStartTime(start);
        setEndTime(end);
      } else {
        setAllDay(true);
        setHasExactTime(false);
      }
      if (!isDateInLimit(todayStart, dateLimit)) {
        showToast('已自动限制在父任务/项目允许的时间范围内');
      }
      return;
    }

    if (chip === '明天') {
      const origin = addDays(todayStart, 1);
      const target = clampDateInLimit(origin, dateLimit);
      setTab('date');
      setTimeRangeKey(null);
      setTimeRange(null);
      setTimeSelectingEnd(false);
      setSelectedDate(target);
      setMonthOffset(getMonthDiff(todayStart, target));
      setAllDay(true);
      setHasExactTime(false);
      if (!isDateInLimit(origin, dateLimit)) {
        showToast('已自动限制在父任务/项目允许的时间范围内');
      }
      return;
    }

    if (chip === '本周六') {
      const origin = getUpcomingWeekday(todayStart, 6);
      const target = clampDateInLimit(origin, dateLimit);
      setTab('date');
      setTimeRangeKey(null);
      setTimeRange(null);
      setTimeSelectingEnd(false);
      setSelectedDate(target);
      setMonthOffset(getMonthDiff(todayStart, target));
      setAllDay(true);
      setHasExactTime(false);
      if (!isDateInLimit(origin, dateLimit)) {
        showToast('已自动限制在父任务/项目允许的时间范围内');
      }
      return;
    }

    if (chip === '下周一') {
      const origin = addDays(getCurrentWeekStart(todayStart), 7);
      const target = clampDateInLimit(origin, dateLimit);
      setTab('date');
      setTimeRangeKey(null);
      setTimeRange(null);
      setTimeSelectingEnd(false);
      setSelectedDate(target);
      setMonthOffset(getMonthDiff(todayStart, target));
      setAllDay(true);
      setHasExactTime(false);
      if (!isDateInLimit(origin, dateLimit)) {
        showToast('已自动限制在父任务/项目允许的时间范围内');
      }
      return;
    }

    const rangeKey = chip as TimeRangeKey;
    const nextRange = clampRangeInLimit(getTimeRange(rangeKey, todayStart), dateLimit);
    if (nextRange.start.getTime() === nextRange.end.getTime()) {
      showToast('当前父任务/项目时间范围不足以设置“时刻”区间');
      return;
    }
    setTab('time');
    setSelectedQuickChip(chip);
    setTimeRangeKey(rangeKey);
    setTimeRange(nextRange);
    setTimeSelectingEnd(false);
    setSelectedDate(nextRange.start);
    setMonthOffset(getMonthDiff(todayStart, nextRange.start));
    setAllDay(true);
    setHasExactTime(false);
  };

  const handleDayPress = (year: number, month: number, day: number) => {
    const picked = new Date(year, month, day);
    if (!isDateInLimit(picked, dateLimit)) return;

    if (tab === 'time') {
      if (picked.getTime() < todayStart.getTime()) return;

      setSelectedQuickChip('');
      setTimeRangeKey(null);

      if (!timeRange || !timeSelectingEnd) {
        const nextRange = clampRangeInLimit({ start: picked, end: addDays(picked, 1) }, dateLimit);
        if (nextRange.start.getTime() === nextRange.end.getTime()) {
          showToast('当前父任务/项目时间范围不足以设置“时刻”区间');
          setTab('date');
          setTimeRange(null);
          setTimeSelectingEnd(false);
          setSelectedDate(nextRange.start);
          setMonthOffset(getMonthDiff(todayStart, nextRange.start));
          return;
        }
        setTimeRange(nextRange);
        setTimeSelectingEnd(true);
      } else {
        const start = startOfDay(timeRange.start);
        const end = startOfDay(picked);
        if (end.getTime() === start.getTime()) {
          showToast('时刻模式下开始和结束日期不能是同一天');
          return;
        }
        const nextRange = end.getTime() < start.getTime() ? { start: end, end: start } : { start, end };
        const clampedRange = clampRangeInLimit(nextRange, dateLimit);
        if (clampedRange.start.getTime() === clampedRange.end.getTime()) {
          showToast('当前父任务/项目时间范围不足以设置“时刻”区间');
          setTab('date');
          setTimeRange(null);
          setTimeSelectingEnd(false);
          setSelectedDate(clampedRange.start);
          setMonthOffset(getMonthDiff(todayStart, clampedRange.start));
          return;
        }
        setTimeRange(clampedRange);
        setTimeSelectingEnd(false);
      }

      setSelectedDate(picked);
      return;
    }

    setSelectedDate(picked);
    setTab('date');
    setTimeRangeKey(null);
    setTimeRange(null);
    setTimeSelectingEnd(false);
    if (picked.getTime() === todayStart.getTime()) setSelectedQuickChip('今天');
    else if (picked.getTime() === addDays(todayStart, 1).getTime()) setSelectedQuickChip('明天');
    else if (picked.getTime() === getUpcomingWeekday(todayStart, 6).getTime()) setSelectedQuickChip('本周六');
    else if (picked.getTime() === addDays(getCurrentWeekStart(todayStart), 7).getTime()) setSelectedQuickChip('下周一');
    else setSelectedQuickChip('');
  };

  // “日期”分页选了某一天时，确保开始/结束时间的日期部分也落在该天（只保留时分）。
  React.useEffect(() => {
    if (tab !== 'date' || !selectedDate) return;
    setStartTime((prev) => {
      const next = new Date(selectedDate);
      next.setHours(prev.getHours(), prev.getMinutes(), 0, 0);
      return next;
    });
    setEndTime((prev) => {
      const next = new Date(selectedDate);
      next.setHours(prev.getHours(), prev.getMinutes(), 0, 0);
      return next;
    });
  }, [selectedDate, tab]);

  React.useEffect(() => {
    if (selectedDate) {
      const clampedDate = clampDateInLimit(selectedDate, dateLimit);
      if (clampedDate.getTime() !== selectedDate.getTime()) {
        setSelectedDate(clampedDate);
        setMonthOffset(getMonthDiff(todayStart, clampedDate));
      }
    }
    if (timeRange) {
      const clampedRange = clampRangeInLimit(timeRange, dateLimit);
      if (
        clampedRange.start.getTime() !== timeRange.start.getTime() ||
        clampedRange.end.getTime() !== timeRange.end.getTime()
      ) {
        setTimeRange(clampedRange);
      }
    }
  }, [dateLimit, selectedDate, timeRange, todayStart]);

  React.useEffect(() => {
    if (!isSingleDayLimit || tab !== 'time') return;
    setTab('date');
    setTimeRangeKey(null);
    setTimeRange(null);
    setTimeSelectingEnd(false);
  }, [isSingleDayLimit, tab]);

  const activeRange = tab === 'time' ? timeRange : null;

  const openTimePicker = (target: 'start' | 'end') => {
    // 仅在“日期分页”的“具体时间”关闭时禁止打开；“时刻分页”应始终允许选择开始/结束时间。
    if (tab === 'date' && !hasExactTime) return;
    setTimePickerTarget(target);
    setTimeDraft(target === 'start' ? startTime : endTime);
    setTimePickerVisible(true);
  };

  const resetToDefaultState = () => {
    if (yearlyPickerOpenTimerRef.current) {
      clearTimeout(yearlyPickerOpenTimerRef.current);
      yearlyPickerOpenTimerRef.current = null;
    }
    setSettingModalStage('options');
    setSelectedDate(null);
    setSelectedQuickChip('');
    setTimeRangeKey(null);
    setTimeRange(null);
    setTimeSelectingEnd(false);
    setMonthOffset(0);
    setAllDay(true);
    setHasExactTime(false);
    const defaultStart = new Date(todayStart);
    defaultStart.setHours(13, 0, 0, 0);
    const defaultEnd = new Date(todayStart);
    defaultEnd.setHours(14, 0, 0, 0);
    setStartTime(defaultStart);
    setEndTime(defaultEnd);
    setTimePickerVisible(false);
    setSettingPickerType(null);
    setReminderOption('不提前');
    reminderTimeUserSetRef.current = false;
    setReminderTime(new Date(defaultReminderTime));
    setReminderTimeDraft(new Date(defaultReminderTime));
    setReminderTimePickerVisible(false);
    setRepeatOption('不重复');
    setWeeklyDays([1]);
    setMonthlyDays([1]);
    setYearlyDate(new Date(todayStart));
    setYearlyDatePickerVisible(false);
    setTimeDraft(defaultStart);
    setTimePickerTarget('start');
  };

  const confirmClearSchedule = () => {
    Alert.alert('清除日程设置', '将清除已选日期、时间区间、提醒与重复等设置，是否继续？', [
      { text: '取消', style: 'cancel' },
      { text: '清除', style: 'destructive', onPress: resetToDefaultState },
    ]);
  };

  const buildReturnPayload = React.useCallback((): SchedulePickerResult => {
    const currentRepeatSummary = formatRepeatSummary(repeatOption, weeklyDays, monthlyDays, yearlyDate);
    /**
     * 设置了重复规则时，不把日历/时刻区间带回（date/range 无效）。
     * 仍保留「具体时间」：有时刻则定点入格，否则全天入格。
     */
    const repeatLocksSchedule = repeatOption !== '不重复';
    const basePayload = {
      source: sourceKey,
      quickChip: selectedQuickChip,
      allDay: repeatLocksSchedule ? !hasExactTime : allDay,
      hasExactTime,
      reminderOption,
      ...(reminderOption !== '不提前' && reminderTimeUserSetRef.current
        ? { reminderHour: reminderTime.getHours(), reminderMinute: reminderTime.getMinutes() }
        : {}),
      ...(advanceMinutesOverride != null ? { advanceMinutesOverride } : {}),
      repeatOption,
      repeatSummary: currentRepeatSummary,
      weeklyDays: [...weeklyDays],
      monthlyDays: [...monthlyDays],
      yearlyDate: toLocalYMD(yearlyDate),
      startTime: hasExactTime ? formatScheduleLocalDateTime(startTime) : '',
      endTime: hasExactTime ? formatScheduleLocalDateTime(endTime) : '',
    };

    if (tab === 'time') {
      if (repeatLocksSchedule) {
        return {
          mode: 'time',
          ...basePayload,
        };
      }
      const resolvedRange =
        timeRange ??
        (selectedDate
          ? {
              start: startOfDay(selectedDate),
              end: addDays(startOfDay(selectedDate), 1),
            }
          : null);
      if (!resolvedRange) {
        return {
          mode: 'time',
          ...basePayload,
        };
      }
      return {
        mode: 'time',
        ...basePayload,
        range: {
          start: toLocalYMD(resolvedRange.start),
          end: toLocalYMD(resolvedRange.end),
        },
      };
    }

    if (repeatLocksSchedule) {
      return {
        mode: 'date',
        ...basePayload,
      };
    }

    return {
      mode: 'date',
      ...basePayload,
      ...(selectedDate ? { date: toLocalYMD(selectedDate) } : {}),
    };
  }, [
    advanceMinutesOverride,
    allDay,
    endTime,
    hasExactTime,
    monthlyDays,
    reminderOption,
    reminderTime,
    repeatOption,
    selectedDate,
    selectedQuickChip,
    sourceKey,
    startTime,
    tab,
    timeRange,
    weeklyDays,
    yearlyDate,
  ]);

  const applyTimeSelection = (target: 'start' | 'end', selected: Date) => {
    const normalized = new Date(selected);
    normalized.setSeconds(0, 0);
    const allowToast = tab === 'time';

    if (target === 'start') {
      setStartTime(normalized);
      setEndTime((prev) => {
        const minEnd = new Date(normalized.getTime() + 60 * 1000);
        if (prev.getTime() < minEnd.getTime()) {
          if (allowToast) showToast('结束时间已自动调整，且需至少晚于开始时间 1 分钟');
          return minEnd;
        }
        return prev;
      });
      return;
    }

    const minEnd = new Date(startTime.getTime() + 60 * 1000);
    const safeEnd = normalized.getTime() < minEnd.getTime() ? minEnd : normalized;
    setEndTime(safeEnd);
    if (allowToast && safeEnd.getTime() !== normalized.getTime()) {
      showToast('结束时间不能早于开始时间，且至少晚于开始时间 1 分钟');
    }
  };

  React.useEffect(() => {
    setEndTime((prev) => (prev.getTime() < startTime.getTime() ? new Date(startTime) : prev));
  }, [startTime]);

  const openSettingPicker = (type: Exclude<SettingPickerType, null>) => {
    setSettingModalStage('options');
    if (yearlyPickerOpenTimerRef.current) {
      clearTimeout(yearlyPickerOpenTimerRef.current);
      yearlyPickerOpenTimerRef.current = null;
    }
    setYearlyDatePickerVisible(false);

    setSettingPickerType(type);
  };
  const closeSettingPicker = React.useCallback(() => {
    setSettingModalStage('options');
    setYearlyDatePickerVisible(false);
    setSettingPickerType(null);
  }, []);
  const openYearlyDatePicker = React.useCallback(() => {
    if (yearlyPickerOpenTimerRef.current) {
      clearTimeout(yearlyPickerOpenTimerRef.current);
      yearlyPickerOpenTimerRef.current = null;
    }
    setYearlyDatePickerVisible(true);
  }, []);

  React.useEffect(() => {
    return () => {
      if (yearlyPickerOpenTimerRef.current) {
        clearTimeout(yearlyPickerOpenTimerRef.current);
      }
    };
  }, []);

  const settingPickerTitle =
    settingModalStage === 'repeatDetail'
      ? repeatOption === '每周'
        ? '选择每周重复日'
        : repeatOption === '每月'
          ? '选择每月重复日期'
          : '选择每年重复日期'
      : displaySettingType === 'reminder'
        ? '截止提醒'
        : '重复设置';
  const settingPickerOptions =
    displaySettingType === 'reminder'
      ? showAdvancedReminder
        ? [...REMINDER_PRIMARY, ...REMINDER_ADVANCED]
        : REMINDER_PRIMARY
      : REPEAT_OPTIONS;
  const settingPickerValue = displaySettingType === 'reminder' ? reminderOption : repeatOption;
  const startTimeLabel = formatTime(startTime);
  const endTimeLabel = formatTime(endTime);
  const timePickerTitle = timePickerTarget === 'start' ? '选择开始时间' : '选择结束时间';
  const repeatSummary = formatRepeatSummary(repeatOption, weeklyDays, monthlyDays, yearlyDate);
  const reminderTimeLabel = formatTime(reminderTime);
  const reminderOptionLabel = formatTaskReminderOptionLabelLocal(reminderOption);
  const reminderSettingHint =
    reminderOption === '不提前' ? reminderOptionLabel : `${reminderOptionLabel} · ${reminderTimeLabel}`;

  const openReminderTimePicker = () => {
    setReminderTimeDraft(reminderTime);
    setReminderTimePickerVisible(true);
  };
  const yearlyPickerMinDate = React.useMemo(() => {
    const base = new Date(yearlyDate);
    base.setHours(0, 0, 0, 0);
    return new Date(base.getFullYear() - 100, 0, 1);
  }, [yearlyDate]);
  const yearlyPickerMaxDate = React.useMemo(() => {
    const base = new Date(yearlyDate);
    base.setHours(0, 0, 0, 0);
    return new Date(base.getFullYear() + 100, 11, 31);
  }, [yearlyDate]);

  const toggleWeeklyDay = (day: number) => {
    setWeeklyDays((prev) => {
      if (prev.includes(day)) return prev.filter((d) => d !== day);
      return [...prev, day];
    });
  };

  const toggleMonthlyDay = (day: number) => {
    setMonthlyDays((prev) => {
      if (prev.includes(day)) return prev.filter((d) => d !== day);
      return [...prev, day];
    });
  };

  const applyDefaultSelectedDate = React.useCallback(() => {
    const target = clampDateInLimit(todayStart, dateLimit);
    setSelectedDate(target);
    setMonthOffset(getMonthDiff(todayStart, target));
    setSelectedQuickChip(target.getTime() === todayStart.getTime() ? '今天' : '');
    setTimeRangeKey(null);
    setTimeRange(null);
    setTimeSelectingEnd(false);
  }, [dateLimit, todayStart]);

  React.useEffect(() => {
    if (hasAppliedInitialRef.current) return;
    hasAppliedInitialRef.current = true;
    const raw = typeof params.initial === 'string' ? params.initial : '';
    if (!raw) {
      applyDefaultSelectedDate();
      return;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<SchedulePickerInitialValue>;
      const mode: TabMode = parsed.mode === 'time' ? 'time' : 'date';
      setTab(mode);
      setSelectedQuickChip(typeof parsed.quickChip === 'string' ? parsed.quickChip : '');

      const selectedReminder = parsed.reminderOption;
      if (selectedReminder && REMINDER_OPTIONS.includes(selectedReminder)) {
        setReminderOption(selectedReminder);
        if (REMINDER_ADVANCED.includes(selectedReminder)) setShowAdvancedReminder(true);
      }
      const override = clampAdvanceMinutesOverride(parsed.advanceMinutesOverride);
      if (override != null) setAdvanceMinutesOverride(override);
      if (typeof parsed.reminderHour === 'number' && typeof parsed.reminderMinute === 'number') {
        const t = new Date(todayStart);
        t.setHours(parsed.reminderHour, parsed.reminderMinute, 0, 0);
        setReminderTime(t);
        setReminderTimeDraft(t);
        reminderTimeUserSetRef.current = true;
      } else {
        reminderTimeUserSetRef.current = false;
      }
      const selectedRepeat = parsed.repeatOption;
      if (selectedRepeat && REPEAT_OPTIONS.includes(selectedRepeat)) {
        setRepeatOption(selectedRepeat);
      }
      if (Array.isArray(parsed.weeklyDays)) {
        const days = parsed.weeklyDays.filter(
          (day): day is number => Number.isInteger(day) && day >= 1 && day <= 7,
        );
        if (days.length > 0) setWeeklyDays(Array.from(new Set(days)));
      }
      if (Array.isArray(parsed.monthlyDays)) {
        const days = parsed.monthlyDays.filter(
          (day): day is number => Number.isInteger(day) && day >= 1 && day <= 31,
        );
        if (days.length > 0) setMonthlyDays(Array.from(new Set(days)));
      }
      if (typeof parsed.allDay === 'boolean') setAllDay(parsed.allDay);
      if (typeof parsed.hasExactTime === 'boolean') setHasExactTime(parsed.hasExactTime);

      const parsedDate = parseDateFromYMD(parsed.date);
      const dateBase = parsedDate ? clampDateInLimit(parsedDate, dateLimit) : null;
      const timeAnchor = dateBase ?? todayStart;
      const fallbackStart = new Date(timeAnchor);
      fallbackStart.setHours(13, 0, 0, 0);
      const fallbackEnd = new Date(timeAnchor);
      fallbackEnd.setHours(14, 0, 0, 0);
      const nextStartTime = parseDateTime(parsed.startTime, fallbackStart);
      const nextEndTime = parseDateTime(parsed.endTime, fallbackEnd);
      setStartTime(nextStartTime);
      setEndTime(nextEndTime);
      setTimeDraft(nextStartTime);
      setYearlyDate(parseDateFromYMD(parsed.yearlyDate) ?? new Date(timeAnchor));

      if (mode === 'time') {
        const rangeStart = parseDateFromYMD(parsed.range?.start) ?? dateBase ?? todayStart;
        const parsedRangeEnd = parseDateFromYMD(parsed.range?.end);
        const defaultRangeEnd = addDays(rangeStart, 1);
        const rangeEnd = parsedRangeEnd ?? defaultRangeEnd;
        let normalizedRange =
          rangeEnd.getTime() < rangeStart.getTime()
            ? { start: rangeEnd, end: rangeStart }
            : { start: rangeStart, end: rangeEnd };
        normalizedRange = clampRangeInLimit(normalizedRange, dateLimit);
        if (normalizedRange.start.getTime() === normalizedRange.end.getTime()) {
          setTab('date');
          setSelectedDate(normalizedRange.start);
          setMonthOffset(getMonthDiff(todayStart, normalizedRange.start));
          setTimeRangeKey(null);
          setTimeRange(null);
          setTimeSelectingEnd(false);
          return;
        }
        setTimeRange(normalizedRange);
        setTimeSelectingEnd(false);
        setSelectedDate(normalizedRange.start);
        setMonthOffset(getMonthDiff(todayStart, normalizedRange.start));
        const quickChip = parsed.quickChip;
        if (quickChip && TIME_QUICK_CHIPS.includes(quickChip)) {
          setTimeRangeKey(quickChip as TimeRangeKey);
        } else {
          setTimeRangeKey(null);
        }
        return;
      }

      if (dateBase) {
        setSelectedDate(dateBase);
        setMonthOffset(getMonthDiff(todayStart, dateBase));
        if (!parsed.quickChip) {
          if (dateBase.getTime() === todayStart.getTime()) setSelectedQuickChip('今天');
          else if (dateBase.getTime() === addDays(todayStart, 1).getTime()) setSelectedQuickChip('明天');
        }
      } else {
        applyDefaultSelectedDate();
      }
      setTimeRangeKey(null);
      setTimeRange(null);
      setTimeSelectingEnd(false);
    } catch {
      applyDefaultSelectedDate();
    }
  }, [applyDefaultSelectedDate, dateLimit, params.initial, todayStart]);

  const switchToTimeTab = React.useCallback(() => {
    if (isSingleDayLimit) return;
    if (!timeRange) {
      const base = clampDateInLimit(startOfDay(selectedDate ?? todayStart), dateLimit);
      const forward = clampRangeInLimit({ start: base, end: addDays(base, 1) }, dateLimit);
      const backward = clampRangeInLimit({ start: addDays(base, -1), end: base }, dateLimit);
      const proposed =
        forward.start.getTime() !== forward.end.getTime()
          ? forward
          : backward.start.getTime() !== backward.end.getTime()
            ? backward
            : null;
      if (!proposed) {
        showToast('当前父任务/项目时间范围不足以设置“时刻”区间');
        setTab('date');
        return;
      }
      setTimeRange(proposed);
      setTimeSelectingEnd(false);
    }
    setTab('time');
  }, [dateLimit, isSingleDayLimit, selectedDate, showToast, timeRange, todayStart]);

  const confirmAndBack = React.useCallback(() => {
    setSchedulePickerResult(buildReturnPayload());
    toast.success(
      selectedDate
        ? `日程已更新：${formatLimitLabel(selectedDate)}${hasExactTime ? ` ${formatTime(startTime)}` : ''}`
        : '日程已更新',
    );
    router.back();
  }, [buildReturnPayload, hasExactTime, router, selectedDate, startTime]);

  const currentScheduleSnapshot = React.useMemo(
    () => ({
      mode: tab,
      allDay,
      hasExactTime,
      reminderOption,
      repeatOption,
      date: selectedDate ? formatScheduleLocalDateTime(selectedDate) : undefined,
      startTime: hasExactTime ? formatScheduleLocalDateTime(startTime) : undefined,
      endTime: hasExactTime ? formatScheduleLocalDateTime(endTime) : undefined,
      weeklyDays: [...weeklyDays],
      monthlyDays: [...monthlyDays],
    }),
    [
      allDay,
      endTime,
      hasExactTime,
      monthlyDays,
      reminderOption,
      repeatOption,
      selectedDate,
      startTime,
      tab,
      weeklyDays,
    ],
  );

  const applyAiScheduleDraft = React.useCallback(
    (draft: TaskParseScheduleJson) => {
      const schedule = draft.schedule;
      if (schedule) {
        const mode: TabMode = schedule.mode === 'time' ? 'time' : 'date';
        setTab(mode);
        if (typeof schedule.allDay === 'boolean') setAllDay(schedule.allDay);
        if (typeof schedule.hasExactTime === 'boolean') setHasExactTime(schedule.hasExactTime);
        const rem = schedule.reminderOption as ReminderOption | undefined;
        if (rem && REMINDER_OPTIONS.includes(rem)) {
          setReminderOption(rem);
          if (REMINDER_ADVANCED.includes(rem)) setShowAdvancedReminder(true);
        }
        const rep = schedule.repeatOption as RepeatOption | undefined;
        if (rep && REPEAT_OPTIONS.includes(rep)) setRepeatOption(rep);
        if (Array.isArray(schedule.weeklyDays) && schedule.weeklyDays.length) {
          setWeeklyDays(
            Array.from(
              new Set(
                schedule.weeklyDays.filter(
                  (d): d is number => Number.isInteger(d) && d >= 1 && d <= 7,
                ),
              ),
            ),
          );
        }
        if (Array.isArray(schedule.monthlyDays) && schedule.monthlyDays.length) {
          setMonthlyDays(
            Array.from(
              new Set(
                schedule.monthlyDays.filter(
                  (d): d is number => Number.isInteger(d) && d >= 1 && d <= 31,
                ),
              ),
            ),
          );
        }
        if (schedule.startTime) {
          const st = parseDateTime(schedule.startTime, startTime);
          setStartTime(st);
          setHasExactTime(true);
          setAllDay(false);
        }
        if (schedule.endTime) {
          setEndTime(parseDateTime(schedule.endTime, endTime));
        }
        const dateRaw = schedule.date || (draft.due_ymd ? `${draft.due_ymd}T12:00:00` : '');
        if (dateRaw) {
          const d = parseDateTime(dateRaw, todayStart);
          const clamped = clampDateInLimit(startOfDay(d), dateLimit);
          setSelectedDate(clamped);
          setMonthOffset(getMonthDiff(todayStart, clamped));
          setSelectedQuickChip('');
        }
      } else if (draft.due_ymd) {
        const d = parseDateTime(`${draft.due_ymd}T12:00:00`, todayStart);
        const clamped = clampDateInLimit(startOfDay(d), dateLimit);
        setSelectedDate(clamped);
        setMonthOffset(getMonthDiff(todayStart, clamped));
        setTab('date');
        setAllDay(true);
        setHasExactTime(false);
        setSelectedQuickChip('');
      }
    },
    [dateLimit, endTime, startTime, todayStart],
  );

  const dateLimitSub = dateLimit?.end
    ? `日期与时刻 · 受项目截止 ${formatLimitLabel(dateLimit.end)} 限制`
    : dateLimit?.start
      ? `日期与时刻 · 不早于 ${formatLimitLabel(dateLimit.start)}`
      : '日期与时刻 · 快捷芯片与月历同步';
  const foldCardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.86)';
  const footPad = Math.max(insets.bottom, 12);
  /** 首帧冻结入场月，避免 FlatList 先以「无绽放」挂载再切真 */
  if (showContent && calBloomMonthRef.current == null) {
    calBloomMonthRef.current = monthOffset;
  }

  React.useEffect(() => {
    if (!showContent) {
      setCalBloomArmed(false);
      return;
    }
    if (!enterAnimate) {
      setCalBloomArmed(true);
      return;
    }
    setCalBloomArmed(false);
    let cancelled = false;
    const armBloom = () => {
      // 再等两帧，避开 pager 首次 scrollToOffset / onLayout
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!cancelled) setCalBloomArmed(true);
        });
      });
    };
    // RN 0.88+ 已移除 InteractionManager，改用 requestIdleCallback
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (typeof requestIdleCallback === 'function') {
      idleId = requestIdleCallback(armBloom);
    } else {
      timeoutId = setTimeout(armBloom, 0);
    }
    return () => {
      cancelled = true;
      if (idleId != null && typeof cancelIdleCallback === 'function') {
        cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, [showContent, enterAnimate]);

  // 设置面板回调
  const onToggleExactOrAllDay = (next: boolean) => {
    if (tab === 'date') {
      setHasExactTime(next);
      setAllDay(!next);
    } else {
      setAllDay(next);
      if (next) setHasExactTime(false);
      else setHasExactTime(true);
    }
  };

  const onOpenAdvance = () => {
    Alert.alert(
      '入格提前量',
      '覆盖通知中心默认：入格开始前多少分钟提醒。选「跟随默认」则用待办/项目频道设置。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '跟随默认',
          onPress: () => setAdvanceMinutesOverride(null),
        },
        ...SLOT_ADVANCE_OPTIONS.map((mins) => ({
          text: `${mins} 分`,
          onPress: () => setAdvanceMinutesOverride(mins),
        })),
      ],
    );
  };

  const onSelectSettingOption = (option: string) => {
    if (displaySettingType === 'reminder') {
      setReminderOption(option as ReminderOption);
      closeSettingPicker();
      return;
    }

    const selectedRepeat = option as RepeatOption;
    setRepeatOption(selectedRepeat);
    if (selectedRepeat === '每周') setWeeklyDays([]);
    if (selectedRepeat === '每月') setMonthlyDays([]);
    const needsDetail =
      selectedRepeat === '每周' || selectedRepeat === '每月' || selectedRepeat === '每年';
    if (needsDetail) {
      setSettingModalStage('repeatDetail');
    } else {
      closeSettingPicker();
    }
  };

  const onCompleteRepeatDetail = () => {
    if (repeatOption === '每周' && weeklyDays.length === 0) {
      setWeeklyDays([getLocalWeekdayMon1()]);
    }
    if (repeatOption === '每月' && monthlyDays.length === 0) {
      setMonthlyDays([new Date().getDate()]);
    }
    if (yearlyPickerOpenTimerRef.current) {
      clearTimeout(yearlyPickerOpenTimerRef.current);
      yearlyPickerOpenTimerRef.current = null;
    }
    setYearlyDatePickerVisible(false);
    closeSettingPicker();
  };

  const onChangeYearlyDate = (date: Date) => {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    setYearlyDate(normalized);
  };

  const onConfirmTimePicker = () => {
    applyTimeSelection(timePickerTarget, timeDraft);
    setTimePickerVisible(false);
  };

  const onConfirmReminderTimePicker = () => {
    const normalized = new Date(reminderTimeDraft);
    normalized.setSeconds(0, 0);
    setReminderTime(normalized);
    reminderTimeUserSetRef.current = true;
    setReminderTimePickerVisible(false);
  };

  return {
    tf,
    fonts,
    isDark,
    colors,
    enterAnimate,
    holdEntrance,
    showContent,
    tabSlide,
    pickTabWidth,
    onPickTabLayout: setPickTabWidth,
    calBloomArmed,
    calBloomMonthOffset: calBloomMonthRef.current,
    riseStaggerMs: TaskFoldMotion.schedBlockStagger,
    insetsTop: insets.top,
    footPad,
    dateLimitSub,
    onClose: () => router.back(),
    onClear: confirmClearSchedule,
    tab,
    onSelectDateTab: () => setTab('date'),
    onSelectTimeTab: switchToTimeTab,
    isSingleDayLimit,
    quickChips: tab === 'date' ? DATE_QUICK_CHIPS : TIME_QUICK_CHIPS,
    selectedQuickChip,
    onQuickChipPress: handleQuickChipPress,
    today,
    todayStart,
    monthOffset,
    onMonthOffsetChange: setMonthOffset,
    selectedDate,
    activeRange,
    dateLimit,
    onDayPress: handleDayPress,
    foldCardBg,
    hasExactTime,
    allDay,
    onToggleExactOrAllDay,
    selectedDayLabel: formatSelectedDayLabel(selectedDate),
    startTimeLabel,
    endTimeLabel,
    onOpenStartTime: () => openTimePicker('start'),
    onOpenEndTime: () => openTimePicker('end'),
    onOpenAi: () => setAiScheduleOpen(true),
    onOpenReminder: () => openSettingPicker('reminder'),
    reminderSettingHint,
    showReminderTimeRow: reminderOption !== '不提前',
    reminderTimeLabel,
    onOpenReminderTime: openReminderTimePicker,
    advanceLabel: advanceMinutesOverride == null ? '跟随默认' : `${advanceMinutesOverride} 分`,
    onOpenAdvance,
    onOpenRepeat: () => openSettingPicker('repeat'),
    repeatSummary,
    onCancel: () => router.back(),
    onConfirm: confirmAndBack,
    aiOpen: aiScheduleOpen,
    onCloseAi: () => setAiScheduleOpen(false),
    currentDueYmd: selectedDate ? toLocalYMD(selectedDate) : null,
    currentSchedule: currentScheduleSnapshot,
    onApplyAi: applyAiScheduleDraft,
    timePickerVisible,
    timePickerTitle,
    timeDraft,
    onChangeTimeDraft: setTimeDraft,
    onCancelTimePicker: () => setTimePickerVisible(false),
    onConfirmTimePicker,
    reminderTimePickerVisible,
    reminderTimeDraft,
    onChangeReminderTimeDraft: setReminderTimeDraft,
    onCancelReminderTimePicker: () => setReminderTimePickerVisible(false),
    onConfirmReminderTimePicker,
    settingPickerVisible: settingPickerType !== null,
    onRequestCloseSettingPicker: closeSettingPicker,
    settingPickerTitle,
    settingModalStage,
    settingPickerOptions,
    settingPickerValue,
    displaySettingType,
    showAdvancedReminder,
    onSelectSettingOption,
    onShowAdvancedReminder: () => setShowAdvancedReminder(true),
    repeatOption,
    weeklyDays,
    monthlyDays,
    onToggleWeeklyDay: toggleWeeklyDay,
    onToggleMonthlyDay: toggleMonthlyDay,
    yearlyDate,
    yearlyDatePickerVisible,
    onOpenYearlyDatePicker: openYearlyDatePicker,
    onCloseYearlyDatePicker: () => setYearlyDatePickerVisible(false),
    onChangeYearlyDate,
    yearlyPickerMinDate,
    yearlyPickerMaxDate,
    onCompleteRepeatDetail,
  };
}

/** 提醒选项展示名（与页内原逻辑等价，纯函数便于 Hook 复用） */
function formatTaskReminderOptionLabelLocal(option: ReminderOption): string {
  return formatTaskReminderOptionLabel(option) || option;
}
