/**
 * add-habit 业务 Hook（2.G.1）：表单态/循环磁贴/保存删除提醒协调。无 JSX。
 */
import { HBT_KIND_META, formatSignedPoints } from '@/hooks/tasks/habit-kind-meta';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, Alert } from '@/lib/app-feedback';
import { formatWriteError } from '@/lib/format-write-error';
import {
  habitSubItemsLabel,
  type HabitSubItem,
} from '@/lib/repositories/habits/habit-sub';
import { type HabitKind } from '@/lib/repositories/habits/habit-kind';
import { normalizeHabitRewardPoints } from '@/lib/repositories/habits/habit-reward-points';
import {
  DEFAULT_TASK_REPEAT_PERIOD,
  getTaskExpectedGoalMaxValue,
  getTaskExpectedGoalTypeOptions,
  type TaskRepeatPeriod,
} from '@/lib/repositories/habits/habit-task-period';
import {
  BUILD_EXPECTED_CONDITION_TABS,
  BUILD_EXPECTED_GOAL_TABS,
  BUILD_N_DAYS_TABS,
  CYCLE_TABS,
  DEFAULT_HABIT_ICON,
  DEFAULT_QUANTIFY_UNIT,
  HABIT_KIND_BREAK_BORDER,
  HABIT_KIND_BUILD,
  HABIT_KIND_TASK,
  HABIT_NOTE_MAX_LEN,
  MONTH_FILTERS,
  PRESET_MONTHLY_N_DAYS,
  TASK_CYCLE_TABS,
  WEEKEND_DAYS,
  WORK_DAYS,
  buildSchedulePlacementHint,
  defaultReminderTime,
  pad2,
  pickParam,
  type CycleTab,
  type ExpectedGoalTab,
  type TileKey,
} from '@/hooks/tasks/add-habit-form';
import {
  deleteAddHabit,
  loadAddHabitContexts,
  loadAddHabitForEdit,
  saveAddHabit,
  shelveAddHabit,
} from '@/hooks/tasks/add-habit-persist';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { LayoutAnimation, Platform, UIManager } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const PAGE_API_KEY = 'add-habit';

export type AddHabitScreenModel = Record<string, any>;

export function useAddHabitScreen(): AddHabitScreenModel {
  const { wrapLoad, notifyAncestorsDataChanged } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    name?: string;
    icon?: string;
    context?: string;
    habitId?: string;
    from?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { colors, isDark, scheme, shadows } = useAppTheme();
  const { tf, fonts } = useTaskFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();
  const { boundary: dayBoundary, logicalTodayYmd } = usePageDayBoundary('tasks');

  const isEditMode = pickParam(params.mode) === 'edit';
  const openedFromDetail = pickParam(params.from) === 'detail';
  const initialName = pickParam(params.name) ?? '';
  const initialIcon = pickParam(params.icon) ?? DEFAULT_HABIT_ICON;
  const initialContext = pickParam(params.context);
  const habitId = pickParam(params.habitId);

  const [habitName, setHabitName] = React.useState(initialName);
  const [habitIcon, setHabitIcon] = React.useState(initialIcon);
  const [quantifyEnabled, setQuantifyEnabled] = React.useState(true);
  const [contextOpen, setContextOpen] = React.useState(true);
  const [quantifyOpen, setQuantifyOpen] = React.useState(true);
  const [cycleOpen, setCycleOpen] = React.useState(false);
  const [nameFocused, setNameFocused] = React.useState(false);
  const [scoreFadeKey, setScoreFadeKey] = React.useState(0);
  const [activeTile, setActiveTile] = React.useState<TileKey>(null);
  const [contextOptions, setContextOptions] = React.useState<string[]>([]);
  /** 新建时不预设情境；列表仅来自接口 habit_contexts */
  const [selectedContext, setSelectedContext] = React.useState(() => initialContext?.trim() ?? '');
  const [activeTab, setActiveTab] = React.useState<CycleTab | TaskRepeatPeriod>('每天');
  const [selectedDays, setSelectedDays] = React.useState<string[]>(['周一', '周二', '周三', '周四', '周五']);
  const [weeklyNDays, setWeeklyNDays] = React.useState(1);
  const [monthlyNDays, setMonthlyNDays] = React.useState(5);
  const [monthlySpecificDays, setMonthlySpecificDays] = React.useState<number[]>(
    Array.from({ length: 10 }, (_, i) => i + 1)
  );
  const [activeMonthlyFilter, setActiveMonthlyFilter] = React.useState('上旬');
  const [unitInput, setUnitInput] = React.useState('');
  const [eachPlus, setEachPlus] = React.useState(1);
  const [dailyGoal, setDailyGoal] = React.useState<number | null>(null);
  const [consecutiveTargetDays, setConsecutiveTargetDays] = React.useState<number | null>(7);
  const [expectedGoalTab, setExpectedGoalTab] = React.useState<ExpectedGoalTab>('none');
  const [expectedGoalValue, setExpectedGoalValue] = React.useState(7);
  const [habitNote, setHabitNote] = React.useState('');
  const [rewardPointsText, setRewardPointsText] = React.useState('0');
  const [breakPenaltyText, setBreakPenaltyText] = React.useState('0');
  const [cleanRewardText, setCleanRewardText] = React.useState('0');
  const [goalRewardText, setGoalRewardText] = React.useState('0');
  const [habitKind, setHabitKind] = React.useState<HabitKind>('build');
  const [habitShelved, setHabitShelved] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [shelving, setShelving] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [reminderOpen, setReminderOpen] = React.useState(false);
  // reminderOpen / expectedGoalOpen / subHabitsOpen / cycleOpen：磁贴展开时同步
  const [reminderEnabled, setReminderEnabled] = React.useState(false);
  const [reminderTime, setReminderTime] = React.useState<Date>(() => defaultReminderTime());
  const [reminderTimePickerOpen, setReminderTimePickerOpen] = React.useState(false);
  /** 日程执行时间段：默认全天（不入格）；指定起止后才入格 */
  const [executionAllDay, setExecutionAllDay] = React.useState(true);
  const [executionStartTime, setExecutionStartTime] = React.useState<Date>(() => {
    const d = defaultReminderTime();
    d.setHours(8, 0, 0, 0);
    return d;
  });
  const [executionEndTime, setExecutionEndTime] = React.useState<Date>(() => {
    const d = defaultReminderTime();
    d.setHours(8, 30, 0, 0);
    return d;
  });
  const [executionTimePicker, setExecutionTimePicker] = React.useState<'start' | 'end' | null>(null);
  const [aiHabitOpen, setAiHabitOpen] = React.useState(false);
  const [reminderIntensity, setReminderIntensity] = React.useState<'soft' | 'normal' | 'strong'>(
    'normal',
  );
  const [expectedGoalOpen, setExpectedGoalOpen] = React.useState(false);
  const [subHabitsOpen, setSubHabitsOpen] = React.useState(false);
  const [subHabitsEnabled, setSubHabitsEnabled] = React.useState(false);
  const [subHabits, setSubHabits] = React.useState<HabitSubItem[]>([]);
  const [subHabitEditor, setSubHabitEditor] = React.useState<{
    visible: boolean;
    editingId: string | null;
    name: string;
  }>({ visible: false, editingId: null, name: '' });
  const [numberEditor, setNumberEditor] = React.useState<{
    visible: boolean;
    label: string;
    value: string;
    min: number;
    max: number;
    onSave: (value: number) => void;
  }>({ visible: false, label: '', value: '0', min: 0, max: 99, onSave: () => undefined });

  const openNumberEditor = React.useCallback(
    (label: string, value: number, min: number, max: number, onSave: (value: number) => void) => {
      setNumberEditor({ visible: true, label, value: String(value), min, max, onSave });
    },
    [],
  );

  const reload = React.useCallback(async (forceRefresh = false) => {
    await wrapLoad(async () => {
    try {
      const rows = await loadAddHabitContexts();
      const nextOptions = Array.from(new Set(rows.map((r) => r.name)));
      setContextOptions(nextOptions);
      // 新建打卡：选中项必须在当前可选列表中
      if (!isEditMode) {
        setSelectedContext((prev) => {
          const p = prev.trim();
          if (p && nextOptions.includes(p)) return p;
          return nextOptions[0] ?? '';
        });
      }
    } catch (err) {
      console.warn('加载情境分类失败', err);
    }
    }, forceRefresh);
  }, [isEditMode, wrapLoad]);

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload])
  );

  const prevLogicalTodayYmdRef = React.useRef(logicalTodayYmd);
  React.useEffect(() => {
    const prev = prevLogicalTodayYmdRef.current;
    if (prev === logicalTodayYmd) return;
    prevLogicalTodayYmdRef.current = logicalTodayYmd;
    if (isEditMode && habitId) void reload();
  }, [habitId, isEditMode, logicalTodayYmd, reload]);

  const toggleWeekDay = React.useCallback((day: string) => {
    setSelectedDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }, []);

  const handleMonthlyFilter = React.useCallback((name: string) => {
    setActiveMonthlyFilter(name);
    const allDays = Array.from({ length: 31 }, (_, i) => i + 1);
    if (name === '上旬') setMonthlySpecificDays(allDays.slice(0, 10));
    else if (name === '中旬') setMonthlySpecificDays(allDays.slice(10, 20));
    else if (name === '下旬') setMonthlySpecificDays(allDays.slice(20, 31));
    else if (name === '单号') setMonthlySpecificDays(allDays.filter((d) => d % 2 !== 0));
    else if (name === '双号') setMonthlySpecificDays(allDays.filter((d) => d % 2 === 0));
    else if (name === '全选') setMonthlySpecificDays(allDays);
  }, []);

  const toggleMonthlyDay = React.useCallback((day: number) => {
    setActiveMonthlyFilter('');
    setMonthlySpecificDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    if (!isEditMode || !habitId) return;
    (async () => {
      try {
        const loaded = await loadAddHabitForEdit(habitId, dayBoundary);
        if (cancelled || !loaded.ok) return;
        const snap = loaded.snapshot;
        if (snap.habitName != null) setHabitName(snap.habitName);
        if (snap.habitIcon != null) setHabitIcon(snap.habitIcon);
        if (snap.contextToEnsure) {
          setContextOptions((opts) =>
            opts.includes(snap.contextToEnsure!) ? opts : [...opts, snap.contextToEnsure!],
          );
        }
        if (snap.selectedContext != null) setSelectedContext(snap.selectedContext);
        if (snap.habitNote != null) setHabitNote(snap.habitNote);
        if (snap.habitKind != null) setHabitKind(snap.habitKind);
        if (snap.rewardPointsText != null) setRewardPointsText(snap.rewardPointsText);
        if (snap.breakPenaltyText != null) setBreakPenaltyText(snap.breakPenaltyText);
        if (snap.cleanRewardText != null) setCleanRewardText(snap.cleanRewardText);
        if (snap.goalRewardText != null) setGoalRewardText(snap.goalRewardText);
        if (snap.activeTab != null) setActiveTab(snap.activeTab as any);
        if (snap.selectedDays) setSelectedDays(snap.selectedDays);
        if (snap.weeklyNDays != null) setWeeklyNDays(snap.weeklyNDays);
        if (snap.activeMonthlyFilter != null) setActiveMonthlyFilter(snap.activeMonthlyFilter);
        if (snap.monthlySpecificDays) setMonthlySpecificDays(snap.monthlySpecificDays);
        if (snap.monthlyNDays != null) setMonthlyNDays(snap.monthlyNDays);
        if (snap.quantifyEnabled != null) setQuantifyEnabled(snap.quantifyEnabled);
        if (snap.unitInput != null) setUnitInput(snap.unitInput);
        if (snap.eachPlus != null) setEachPlus(snap.eachPlus);
        if (snap.dailyGoal !== undefined) setDailyGoal(snap.dailyGoal);
        if (snap.consecutiveTargetDays !== undefined) setConsecutiveTargetDays(snap.consecutiveTargetDays);
        if (snap.expectedGoalTab != null) setExpectedGoalTab(snap.expectedGoalTab);
        if (snap.expectedGoalValue != null) setExpectedGoalValue(snap.expectedGoalValue);
        if (snap.reminderEnabled != null) setReminderEnabled(snap.reminderEnabled);
        if (snap.reminderTime) setReminderTime(snap.reminderTime);
        if (snap.reminderIntensity != null) setReminderIntensity(snap.reminderIntensity);
        if (snap.executionAllDay != null) setExecutionAllDay(snap.executionAllDay);
        if (snap.executionStartTime) setExecutionStartTime(snap.executionStartTime);
        if (snap.executionEndTime) setExecutionEndTime(snap.executionEndTime);
        if (snap.subHabitsEnabled != null) setSubHabitsEnabled(snap.subHabitsEnabled);
        if (snap.subHabits) setSubHabits(snap.subHabits);
        if (snap.habitShelved != null) setHabitShelved(snap.habitShelved);
      } catch (err) {
        console.warn('加载习惯失败', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [habitId, isEditMode, dayBoundary]);

  const taskRepeatPeriod = React.useMemo((): TaskRepeatPeriod => {
    if (habitKind !== 'task') return DEFAULT_TASK_REPEAT_PERIOD;
    return (TASK_CYCLE_TABS as string[]).includes(activeTab)
      ? (activeTab as TaskRepeatPeriod)
      : DEFAULT_TASK_REPEAT_PERIOD;
  }, [habitKind, activeTab]);

  /** 养成循环 tab：新建仅节奏型；旧「N 天」数据编辑时额外露出当前 tab，便于改走周期配额 */
  const buildCycleTabs = React.useMemo((): CycleTab[] => {
    if ((BUILD_N_DAYS_TABS as string[]).includes(activeTab as string)) {
      return [...CYCLE_TABS, activeTab as CycleTab];
    }
    return CYCLE_TABS;
  }, [activeTab]);

  const schedulePlacementHint = React.useMemo(
    () =>
      buildSchedulePlacementHint({
        habitKind,
        activeTab: String(activeTab),
        executionAllDay,
      }),
    [habitKind, activeTab, executionAllDay],
  );

  const taskGoalTypeOptions = React.useMemo(
    () => getTaskExpectedGoalTypeOptions(taskRepeatPeriod),
    [taskRepeatPeriod]
  );

  const taskGoalMaxValue = React.useMemo(() => {
    if (expectedGoalTab !== 'days' && expectedGoalTab !== 'times') return 1;
    return getTaskExpectedGoalMaxValue(taskRepeatPeriod, expectedGoalTab);
  }, [expectedGoalTab, taskRepeatPeriod]);

  const buildGoalMaxValue = React.useMemo(() => {
    if (expectedGoalTab === 'times') return 9999;
    if (expectedGoalTab === 'days' || expectedGoalTab === 'consecutive_days') return 999;
    return 1;
  }, [expectedGoalTab]);

  React.useEffect(() => {
    if (habitKind !== 'task') return;
    if (
      expectedGoalTab === 'none' ||
      !taskGoalTypeOptions.includes(expectedGoalTab)
    ) {
      setExpectedGoalTab(taskGoalTypeOptions[0]);
    }
  }, [habitKind, expectedGoalTab, taskGoalTypeOptions]);

  React.useEffect(() => {
    if (habitKind !== 'build') return;
    if (expectedGoalTab === 'none') return;
    setExpectedGoalValue((v) => Math.min(buildGoalMaxValue, Math.max(1, v)));
  }, [habitKind, expectedGoalTab, buildGoalMaxValue]);

  React.useEffect(() => {
    if (habitKind === 'break') {
      setQuantifyEnabled(true);
      setDailyGoal((v) => (v === null || v < 1 ? 1 : v));
      setExpectedGoalTab('none');
    } else if (habitKind === 'task') {
      setDailyGoal(null);
      setExpectedGoalTab((tab) => {
        if (tab === 'consecutive_days' || tab === 'none') {
          return taskRepeatPeriod === '每日' ? 'times' : 'days';
        }
        return tab;
      });
      setExpectedGoalValue((v) => (v < 1 ? (taskRepeatPeriod === '每日' ? 1 : 7) : v));
      if (!(TASK_CYCLE_TABS as string[]).includes(activeTab)) {
        setActiveTab(DEFAULT_TASK_REPEAT_PERIOD);
      }
    } else {
      setDailyGoal((v) => (v === 0 ? null : v));
      setExpectedGoalTab((tab) =>
        tab === 'none' || tab === 'days' || tab === 'times' || tab === 'consecutive_days' ? tab : 'days'
      );
      if ((TASK_CYCLE_TABS as string[]).includes(activeTab)) {
        setActiveTab('每天');
      }
    }
  }, [activeTab, habitKind, taskRepeatPeriod]);

  const handleSave = React.useCallback(async () => {
    if (saving || deleting) return;
    setSaving(true);
    try {
      const result = await saveAddHabit({
        habitName,
        habitIcon,
        selectedContext,
        habitNote,
        habitKind,
        rewardPointsText,
        breakPenaltyText,
        cleanRewardText,
        goalRewardText,
        activeTab: String(activeTab),
        selectedDays,
        weeklyNDays,
        monthlyNDays,
        monthlySpecificDays,
        activeMonthlyFilter,
        quantifyEnabled,
        unitInput,
        eachPlus,
        dailyGoal,
        consecutiveTargetDays,
        expectedGoalTab,
        expectedGoalValue,
        reminderEnabled,
        reminderTime,
        reminderIntensity,
        executionAllDay,
        executionStartTime,
        executionEndTime,
        subHabitsEnabled,
        subHabits,
        isEditMode,
        habitId,
        dayBoundary,
        taskRepeatPeriod,
      });
      if (!result.ok) {
        if (result.reason === 'empty_name') {
          toast.warn('请先输入习惯名称');
        } else {
          toast.error(formatWriteError(result.error, '保存失败，请稍后重试'));
        }
        return;
      }
      notifyAncestorsDataChanged();
      toast.success(isEditMode ? '已保存' : '已创建');
      router.back();
    } finally {
      setSaving(false);
    }
  }, [
    activeMonthlyFilter, activeTab, consecutiveTargetDays, dailyGoal, dayBoundary, deleting,
    expectedGoalTab, expectedGoalValue, taskRepeatPeriod, habitIcon, habitId, habitKind, habitName,
    habitNote, rewardPointsText, breakPenaltyText, cleanRewardText, goalRewardText, eachPlus,
    isEditMode, monthlyNDays, monthlySpecificDays, notifyAncestorsDataChanged, quantifyEnabled,
    executionAllDay, executionStartTime, executionEndTime, reminderEnabled, reminderIntensity,
    reminderTime, router, saving, selectedContext, selectedDays, unitInput, weeklyNDays,
    subHabits, subHabitsEnabled,
  ]);

  const leaveAfterDelete = React.useCallback(() => {
    notifyAncestorsDataChanged();
    if (openedFromDetail) {
      // 详情 → 编辑：连同详情一并退出，避免停在「未找到该习惯」
      if (typeof router.dismiss === 'function') {
        try {
          router.dismiss(2);
          return;
        } catch {
          /* fall through */
        }
      }
      router.replace('/habit-manage');
      return;
    }
    router.back();
  }, [notifyAncestorsDataChanged, openedFromDetail, router]);

  const handleDelete = React.useCallback(() => {
    if (!isEditMode || !habitId || deleting || shelving) return;
    const name = habitName.trim() || '该习惯';
    Alert.alert('删除习惯', `确认删除「${name}」吗？删除后打卡记录一并清除，且无法找回。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setDeleting(true);
            try {
              const result = await deleteAddHabit(habitId);
              if (!result.ok) {
                console.warn('删除习惯失败', result.error);
                toast.error(formatWriteError(result.error, '习惯删除失败，请稍后重试。'));
                return;
              }
              toast.success('已删除');
              leaveAfterDelete();
            } finally {
              setDeleting(false);
            }
          })();
        },
      },
    ]);
  }, [deleting, habitId, habitName, isEditMode, leaveAfterDelete, shelving]);

  const handleToggleShelve = React.useCallback(() => {
    if (!isEditMode || !habitId || deleting || shelving) return;
    const name = habitName.trim() || '该习惯';
    const nextShelved = !habitShelved;
    Alert.alert(
      nextShelved ? '搁置习惯' : '恢复习惯',
      nextShelved
        ? `搁置「${name}」后，主页打卡列表不再显示，记录仍保留，可随时恢复。`
        : `恢复「${name}」后，将重新出现在主页打卡列表。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: nextShelved ? '搁置' : '恢复',
          onPress: () => {
            void (async () => {
              setShelving(true);
              try {
                const result = await shelveAddHabit(habitId, nextShelved);
                if (!result.ok) {
                  console.warn(nextShelved ? '搁置习惯失败' : '恢复习惯失败', result.error);
                  toast.error(
                    formatWriteError(
                      result.error,
                      nextShelved ? '搁置失败，请稍后重试。' : '恢复失败，请稍后重试。',
                    ),
                  );
                  return;
                }
                setHabitShelved(nextShelved);
                notifyAncestorsDataChanged();
                toast.success(nextShelved ? '已搁置' : '已恢复');
              } finally {
                setShelving(false);
              }
            })();
          },
        },
      ],
    );
  }, [
    deleting,
    habitId,
    habitName,
    habitShelved,
    isEditMode,
    notifyAncestorsDataChanged,
    shelving,
  ]);

  const runAccLayout = React.useCallback(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
    LayoutAnimation.configureNext(
      LayoutAnimation.create(TaskFoldMotion.habitAccExpand, 'easeInEaseOut', 'opacity'),
    );
  }, []);

  const toggleAccordion = React.useCallback(
    (which: 'context' | 'quantify') => {
      runAccLayout();
      if (which === 'context') setContextOpen((v) => !v);
      else setQuantifyOpen((v) => !v);
    },
    [runAccLayout],
  );

  const toggleTile = React.useCallback(
    (key: Exclude<TileKey, null>) => {
      runAccLayout();
      setActiveTile((prev) => {
        const next = prev === key ? null : key;
        setSubHabitsOpen(next === 'sub');
        setExpectedGoalOpen(next === 'expected');
        setReminderOpen(next === 'reminder');
        setCycleOpen(next === 'cycle');
        return next;
      });
    },
    [runAccLayout],
  );

  const setKindWithMorph = (next: HabitKind) => {
    if (next === habitKind) return;
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
    LayoutAnimation.configureNext(
      LayoutAnimation.create(TaskFoldMotion.habitTypeMorph, 'easeInEaseOut', 'opacity'),
    );
    setHabitKind(next);
    setScoreFadeKey((k) => k + 1);
    toast.info(HBT_KIND_META[next].toast);
    if (next !== 'build' && activeTile === 'expected') {
      setActiveTile(null);
      setExpectedGoalOpen(false);
    }
  };

  const stepReward = (delta: number) => {
    const cur = normalizeHabitRewardPoints(rewardPointsText);
    const next = Math.round((cur + delta) * 100) / 100;
    setRewardPointsText(String(next));
  };

  const rewardPts = normalizeHabitRewardPoints(rewardPointsText);
  const breakPen = normalizeHabitRewardPoints(breakPenaltyText);
  const breakClean = normalizeHabitRewardPoints(cleanRewardText);
  const breakGoal = normalizeHabitRewardPoints(goalRewardText);
  const kindMeta = HBT_KIND_META[habitKind];
  const subLabel = habitSubItemsLabel(habitKind);
  const cycleSummary =
    habitKind === 'break'
      ? '每天（固定）'
      : habitKind === 'task'
        ? String(activeTab)
        : activeTab === '每周N天'
          ? `每周${weeklyNDays}天`
          : activeTab === '每月N天'
            ? `每月${monthlyNDays}天`
            : String(activeTab);
  const expectedSummary =
    habitKind === 'build'
      ? expectedGoalTab === 'none'
        ? '未设'
        : expectedGoalTab === 'times'
          ? `累计 ${expectedGoalValue} 次`
          : expectedGoalTab === 'consecutive_days'
            ? `连续 ${expectedGoalValue} 天`
            : `累计 ${expectedGoalValue} 天`
      : '';
  const reminderSummary = reminderEnabled
    ? `${pad2(reminderTime.getHours())}:${pad2(reminderTime.getMinutes())}`
    : '未开启';
  const previewEms = (em: string): string => {
    if (em === 'pts') return formatSignedPoints(rewardPts);
    if (em === 'makeup')
      return formatSignedPoints(
        Math.max(0, Math.min(2, Math.round(Math.abs(rewardPts) * 0.4) || 0)),
      );
    if (em === 'pen') return breakPen === 0 ? '0' : `−${Math.abs(breakPen)}`;
    if (em === 'clean') return formatSignedPoints(breakClean);
    if (em === 'goal') return formatSignedPoints(breakGoal);
    if (em === 'neg') return formatSignedPoints(-Math.abs(rewardPts));
    return em;
  };

  return {
    tf,
    fonts,
    colors,
    isDark,
    scheme,
    shadows,
    foldAnimate,
    insets,
    refreshControl,
    isEditMode,
    saving,
    deleting,
    shelving,
    habitShelved,
    habitName,
    setHabitName,
    habitIcon,
    setHabitIcon,
    habitNote,
    setHabitNote,
    nameFocused,
    setNameFocused,
    habitKind,
    setHabitKind,
    setKindWithMorph,
    setReminderOpen,
    scoreFadeKey,
    kindMeta,
    previewEms,
    contextOpen,
    toggleAccordion,
    contextOptions,
    selectedContext,
    setSelectedContext,
    quantifyOpen,
    quantifyEnabled,
    setQuantifyEnabled,
    unitInput,
    setUnitInput,
    eachPlus,
    setEachPlus,
    dailyGoal,
    setDailyGoal,
    consecutiveTargetDays,
    setConsecutiveTargetDays,
    openNumberEditor,
    numberEditor,
    setNumberEditor,
    expectedGoalOpen,
    expectedGoalTab,
    setExpectedGoalTab,
    expectedGoalValue,
    setExpectedGoalValue,
    expectedSummary,
    taskGoalTypeOptions,
    taskGoalMaxValue,
    buildGoalMaxValue,
    BUILD_EXPECTED_CONDITION_TABS,
    BUILD_EXPECTED_GOAL_TABS,
    cycleOpen,
    activeTab,
    setActiveTab,
    buildCycleTabs,
    CYCLE_TABS,
    TASK_CYCLE_TABS,
    selectedDays,
    toggleWeekDay,
    weeklyNDays,
    setWeeklyNDays,
    monthlyNDays,
    setMonthlyNDays,
    monthlySpecificDays,
    toggleMonthlyDay,
    activeMonthlyFilter,
    handleMonthlyFilter,
    WORK_DAYS,
    WEEKEND_DAYS,
    MONTH_FILTERS,
    PRESET_MONTHLY_N_DAYS,
    cycleSummary,
    schedulePlacementHint,
    reminderOpen,
    reminderEnabled,
    setReminderEnabled,
    reminderTime,
    setReminderTime,
    reminderTimePickerOpen,
    setReminderTimePickerOpen,
    reminderIntensity,
    setReminderIntensity,
    reminderSummary,
    executionAllDay,
    setExecutionAllDay,
    executionStartTime,
    setExecutionStartTime,
    executionEndTime,
    setExecutionEndTime,
    executionTimePicker,
    setExecutionTimePicker,
    subHabitsOpen,
    subHabitsEnabled,
    setSubHabitsEnabled,
    subHabits,
    setSubHabits,
    subHabitEditor,
    setSubHabitEditor,
    subLabel,
    rewardPointsText,
    setRewardPointsText,
    breakPenaltyText,
    setBreakPenaltyText,
    cleanRewardText,
    setCleanRewardText,
    goalRewardText,
    setGoalRewardText,
    stepReward,
    rewardPts,
    breakPen,
    breakClean,
    breakGoal,
    activeTile,
    toggleTile,
    aiHabitOpen,
    setAiHabitOpen,
    handleSave,
    handleDelete,
    handleToggleShelve,
    router,
    dayBoundary,
    taskRepeatPeriod,
    HABIT_NOTE_MAX_LEN,
    DEFAULT_QUANTIFY_UNIT,
    HABIT_KIND_BUILD,
    HABIT_KIND_BREAK_BORDER,
    HABIT_KIND_TASK,
    pad2,
  };
}
