/**
 * 首页快捷添加 / 助理建议弹层（2.C.3）：列表态、动效、弹层选择与保存。
 * 主 Hook 只接线本 Hook；饮食写入仍经 use-home-intake-actions。
 */
import {
  type IntakeAssistantContextRow,
  type IntakeAssistantLocalFormula,
  type IntakeAssistantOtherGoal,
} from '@/components/health/intake-assistant-sheet';
import {
  HEALTH_MOTION_EASE,
  HEALTH_MOTION_SPRING,
} from '@/hooks/health/health-motion';
import { HealthNutrientAccents } from '@/constants/design-tokens';
import {
  estimateBmrKcal,
  nutritionActivityFactor,
  pickHealthRecordsForYmd,
  sumHealthRecordsDayTotals,
  type HomeIntakeTargetsSnapshot,
} from '@/hooks/home/home-health-aggregation';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { addDays, formatYmd } from '@/lib/date';
import { type DailyAiIntakeTargetsRow } from '@/lib/home/daily-intake-ai-targets';
import {
  setGlobalCarbohydrateTargetG,
  setGlobalHydrationTargetMl,
  setGlobalProteinTargetG,
  setGlobalCaloriesTargetKcal,
} from '@/lib/home/global-intake-targets';
import {
  getIntakeAssistantSelection,
  setIntakeAssistantSelection,
  type IntakeAssistantUiTab,
} from '@/lib/home/intake-assistant-selection';
import {
  adjustNutritionMetricsForDaySchedule,
  calculateNutritionV2,
  mapGenderToNutritionGender,
  mapGoalToNutritionGoal,
  mapLifestyleToActivityLevel,
} from '@/lib/home/nutrition-heuristic';
import {
  enableQuickAddStarter,
  getDefaultQuickAddItems,
  loadAllQuickAddItems,
  loadSelectedQuickAddItems,
  type QuickAddCardItem,
} from '@/lib/home/quick-add-cards';
import type { HealthIntakeDayTotals, HealthRecordRow } from '@/lib/repositories/health/health.types';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { getUserDayScheduleKind, getUserDayScheduleLabelZh } from '@/lib/home/user-workout-schedule';
import { useFocusEffect } from 'expo-router';
import React from 'react';
import { Animated, View } from 'react-native';
import {
  type AssistantSuggestKind,
  dailyAiTargetForTab,
  formatHeaderDate,
  formatIntakeLocale,
  globalIntakeTargetForTab,
  parseGoalInput,
  parseYmdToLocalDate,
  resolveManualGoalForSelection,
  sanitizeAssistantManualGoalInput,
  width,
} from '@/hooks/home/home-screen-helpers';

export type UseHomeQuickAddParams = {
  motionReduced: boolean;
  screenRootRef: React.RefObject<React.ElementRef<typeof View> | null>;
  /** 饮食解析锁（intake-actions 写入中）；经 ref 避免与本 Hook 调用顺序打架 */
  intakeParseLockedRef: React.MutableRefObject<boolean>;
  markPageDirty: () => void;
  setIntakeTargetTick: React.Dispatch<React.SetStateAction<number>>;
  user: UserRow | null;
  healthRecords: HealthRecordRow[];
  prevWeekHealthRecords: HealthRecordRow[];
  selectedDayIntakeTotals: HealthIntakeDayTotals | null;
  calendarTodayYmd: string;
  selectedDate: Date;
  intakeTargetsSnapshot: HomeIntakeTargetsSnapshot;
  dailyAiTargets: DailyAiIntakeTargetsRow | null;
  dailyAiLoading: boolean;
};

export function useHomeQuickAdd(params: UseHomeQuickAddParams) {
  const {
    motionReduced,
    screenRootRef,
    intakeParseLockedRef,
    markPageDirty,
    setIntakeTargetTick,
    user,
    healthRecords,
    prevWeekHealthRecords,
    selectedDayIntakeTotals,
    calendarTodayYmd,
    selectedDate,
    intakeTargetsSnapshot,
    dailyAiTargets,
    dailyAiLoading,
  } = params;

  const [assistantOpen, setAssistantOpen] = React.useState(false);
  const [assistantTab, setAssistantTab] = React.useState<'水分' | '蛋白质' | '碳水' | '热量'>('水分');
  const [manualGoal, setManualGoal] = React.useState(() =>
    sanitizeAssistantManualGoalInput(String(intakeTargetsSnapshot.hydrationMl)),
  );
  /** 智能建议中选中的推荐项；持久化于 app_settings */
  const [assistantSuggestSelection, setAssistantSuggestSelection] =
    React.useState<AssistantSuggestKind>('best');

  const [quickAddItems, setQuickAddItems] = React.useState<QuickAddCardItem[]>(() =>
    getDefaultQuickAddItems(),
  );
  const [quickAddCatalog, setQuickAddCatalog] = React.useState<QuickAddCardItem[]>(() =>
    getDefaultQuickAddItems(),
  );
  const [addingStarterKey, setAddingStarterKey] = React.useState<string | null>(null);
  const quickAddEmpty = quickAddItems.length === 0;

  const quickAddCardAnimsRef = React.useRef<Animated.Value[]>([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]);
  const quickAddPressAnimsRef = React.useRef<Animated.Value[]>([]);
  const quickAddIconLiftAnimsRef = React.useRef<Animated.Value[]>([]);
  const [quickAddSuccessKey, setQuickAddSuccessKey] = React.useState<string | null>(null);
  const [quickFloatChip, setQuickFloatChip] = React.useState<{
    id: number;
    label: string;
    left: number;
    top: number;
  } | null>(null);
  const quickFloatAnim = React.useRef(new Animated.Value(0)).current;
  const quickSuccessTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickFloatSeqRef = React.useRef(0);
  const quickAddCardNodesRef = React.useRef<Map<string, React.ElementRef<typeof View>>>(new Map());

  const ensureQuickAddPressAnim = React.useCallback((index: number) => {
    while (quickAddPressAnimsRef.current.length <= index) {
      quickAddPressAnimsRef.current.push(new Animated.Value(1));
    }
    while (quickAddIconLiftAnimsRef.current.length <= index) {
      quickAddIconLiftAnimsRef.current.push(new Animated.Value(0));
    }
    return {
      press: quickAddPressAnimsRef.current[index]!,
      iconLift: quickAddIconLiftAnimsRef.current[index]!,
    };
  }, []);

  const playQuickAddSuccessMotion = React.useCallback(
    (item: QuickAddCardItem, index: number, cardRef: React.ElementRef<typeof View> | null) => {
      if (quickSuccessTimerRef.current) {
        clearTimeout(quickSuccessTimerRef.current);
        quickSuccessTimerRef.current = null;
      }
      setQuickAddSuccessKey(item.key);
      quickSuccessTimerRef.current = setTimeout(() => {
        setQuickAddSuccessKey(null);
        quickSuccessTimerRef.current = null;
      }, 600);

      const { iconLift } = ensureQuickAddPressAnim(index);
      if (!motionReduced) {
        iconLift.setValue(0);
        Animated.sequence([
          Animated.timing(iconLift, {
            toValue: 1,
            duration: 120,
            easing: HEALTH_MOTION_SPRING,
            useNativeDriver: true,
          }),
          Animated.timing(iconLift, {
            toValue: 0,
            duration: 180,
            easing: HEALTH_MOTION_EASE,
            useNativeDriver: true,
          }),
        ]).start();
      }

      const floatLabel = `+${Math.round(item.displayAmount)} ${item.displayUnit}`;
      const spawnFloat = (left: number, top: number) => {
        const id = ++quickFloatSeqRef.current;
        setQuickFloatChip({ id, label: floatLabel, left, top });
        quickFloatAnim.setValue(0);
        Animated.timing(quickFloatAnim, {
          toValue: 1,
          duration: motionReduced ? 120 : 1150,
          easing: HEALTH_MOTION_EASE,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setQuickFloatChip((prev) => (prev?.id === id ? null : prev));
        });
      };
      // measureInWindow 为屏幕坐标，浮标挂在页面根节点上，需换算为相对坐标
      if (cardRef && typeof cardRef.measureInWindow === 'function') {
        cardRef.measureInWindow((cx, cy, cw, ch) => {
          const place = (rx: number, ry: number) => spawnFloat(cx + cw / 2 - rx, cy + ch / 2 - ry);
          const root = screenRootRef.current;
          if (root && typeof root.measureInWindow === 'function') {
            root.measureInWindow((rx, ry) => place(rx, ry));
          } else {
            place(0, 0);
          }
        });
      } else {
        spawnFloat(width / 2, 280);
      }
    },
    [ensureQuickAddPressAnim, motionReduced, quickFloatAnim, screenRootRef],
  );

  React.useEffect(() => {
    const anims = quickAddCardAnimsRef.current;
    while (anims.length < quickAddItems.length) {
      anims.push(new Animated.Value(motionReduced ? 1 : 0));
    }
    for (let i = 0; i < quickAddItems.length; i++) {
      ensureQuickAddPressAnim(i);
    }
  }, [quickAddItems.length, ensureQuickAddPressAnim, motionReduced]);

  React.useEffect(() => {
    return () => {
      if (quickSuccessTimerRef.current) clearTimeout(quickSuccessTimerRef.current);
    };
  }, []);

  const refreshQuickAddLists = React.useCallback(async () => {
    const [selectedItems, catalog] = await Promise.all([
      loadSelectedQuickAddItems(),
      loadAllQuickAddItems(),
    ]);
    setQuickAddItems(selectedItems);
    setQuickAddCatalog(catalog);
  }, []);

  /** 从编辑页返回时务必重读快捷卡片（不依赖整页 wrapLoad / 会话标记） */
  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      void (async () => {
        try {
          const [selectedItems, catalog] = await Promise.all([
            loadSelectedQuickAddItems(),
            loadAllQuickAddItems(),
          ]);
          if (cancelled) return;
          setQuickAddItems(selectedItems);
          setQuickAddCatalog(catalog);
        } catch (e) {
          console.warn('聚焦时加载快捷卡片失败', e);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const onEnableQuickAddStarter = React.useCallback(
    async (starterKey: string) => {
      if (intakeParseLockedRef.current || addingStarterKey) return;
      setAddingStarterKey(starterKey);
      try {
        const item = await enableQuickAddStarter(starterKey);
        await refreshQuickAddLists();
        toast.success(`已添加「${item.label}」`);
      } catch (e) {
        toast.error(toUserMessage(e, '添加失败，请稍后重试'));
      } finally {
        setAddingStarterKey(null);
      }
    },
    [addingStarterKey, intakeParseLockedRef, refreshQuickAddLists],
  );

  const assistantTheme = {
    水分: {
      accent: HealthNutrientAccents.hydration,
      unit: 'ml',
      placeholder: '2500',
      best: '2,850',
      community: '2,200',
    },
    蛋白质: {
      accent: HealthNutrientAccents.protein,
      unit: 'g',
      placeholder: '80',
      best: '75',
      community: '70',
    },
    碳水: {
      accent: HealthNutrientAccents.carbohydrate,
      unit: 'g',
      placeholder: '260',
      best: '280',
      community: '260',
    },
    热量: {
      accent: HealthNutrientAccents.calories,
      unit: 'kcal',
      placeholder: '2000',
      best: '2,000',
      community: '2,000',
    },
  } as const;

  const currentAssistant = assistantTheme[assistantTab];

  const communityValue = React.useMemo(() => {
    if (!user) return 0;

    const activityLevel = mapLifestyleToActivityLevel(user.lifestyle);
    const nutritionGoal = mapGoalToNutritionGoal(user.goal);
    const nutritionGender = mapGenderToNutritionGender(user.gender);
    const base = calculateNutritionV2(
      user.weight ?? 0,
      user.height ?? 0,
      user.age ?? 0,
      nutritionGender,
      activityLevel,
      nutritionGoal,
      selectedDayIntakeTotals?.calories ?? 0,
    );
    const metrics = adjustNutritionMetricsForDaySchedule(
      base,
      getUserDayScheduleKind(user, calendarTodayYmd),
    );

    if (assistantTab === '水分') return metrics.Water_ml;
    if (assistantTab === '蛋白质') return metrics.Protein_g;
    if (assistantTab === '碳水') return metrics.Carbohydrate_g;
    return metrics.Calories_kcal;
  }, [assistantTab, user, selectedDayIntakeTotals?.calories, calendarTodayYmd]);

  const bestValue = React.useMemo(() => {
    if (!healthRecords.length || !user) {
      if (!user) return 0;

      if (assistantTab === '水分') {
        return user.weight * 35;
      }
      if (assistantTab === '蛋白质') {
        return user.weight * 1.2;
      }
      if (assistantTab === '碳水') {
        return user.weight * 3.5;
      }
      if (assistantTab === '热量') {
        return 2000;
      }
    }

    if (assistantTab === '水分') {
      return (
        (user.weight * 35 +
          healthRecords.reduce((acc, curr) => acc + curr.hydration, 0) / healthRecords.length) /
        2
      );
    }
    if (assistantTab === '蛋白质') {
      return (
        (user.weight * 1.2 +
          healthRecords.reduce((acc, curr) => acc + curr.protein, 0) / healthRecords.length) /
        2
      );
    }
    if (assistantTab === '碳水') {
      return (
        (user.weight * 3.5 +
          healthRecords.reduce((acc, curr) => acc + curr.carbohydrate, 0) / healthRecords.length) /
        2
      );
    }
    if (assistantTab === '热量') {
      return (
        (2000 + healthRecords.reduce((acc, curr) => acc + curr.calories, 0) / healthRecords.length) /
        2
      );
    }
    return 0;
  }, [assistantTab, healthRecords, user]);

  const suggestNumeric = React.useMemo(() => {
    const fallbackBest = Math.round(Number(bestValue) || 0);
    const ai =
      dailyAiTargets != null && !dailyAiLoading
        ? Math.round(dailyAiTargetForTab(dailyAiTargets, assistantTab))
        : null;
    const best = ai != null && ai > 0 ? ai : fallbackBest;
    return {
      best,
      community: Math.round(Number(communityValue) || 0),
    };
  }, [assistantTab, bestValue, communityValue, dailyAiTargets, dailyAiLoading]);

  const assistantContextRows = React.useMemo((): IntakeAssistantContextRow[] => {
    if (!user) return [];
    const rows: IntakeAssistantContextRow[] = [];
    const kind = getUserDayScheduleKind(user, calendarTodayYmd);
    const scheduleLabel = getUserDayScheduleLabelZh(kind);
    rows.push({
      label: '日程类型',
      value: kind === 'sedentary' ? '日常作息' : scheduleLabel,
    });
    const weight = Number(user.weight);
    const goalLabel = user.goal?.trim() || '维持';
    rows.push({
      label: '身体数据',
      value:
        Number.isFinite(weight) && weight > 0 ? `${weight.toFixed(1)} kg · ${goalLabel}` : goalLabel,
    });

    const todayDate = parseYmdToLocalDate(calendarTodayYmd);
    if (todayDate) {
      let proteinSum = 0;
      let dayCount = 0;
      for (let i = 1; i <= 3; i += 1) {
        const ymd = formatYmd(addDays(todayDate, -i));
        const dayRows = pickHealthRecordsForYmd(ymd, healthRecords, prevWeekHealthRecords);
        if (dayRows.length === 0) continue;
        proteinSum += sumHealthRecordsDayTotals(dayRows).protein;
        dayCount += 1;
      }
      const targetP = intakeTargetsSnapshot.proteinG;
      if (dayCount > 0 && targetP > 0) {
        const pct = Math.round((proteinSum / (targetP * dayCount)) * 100);
        rows.push({ label: '近 3 日', value: `蛋白质达成 ${pct}%` });
      }
    }
    return rows;
  }, [user, calendarTodayYmd, healthRecords, prevWeekHealthRecords, intakeTargetsSnapshot.proteinG]);

  const assistantOtherGoals = React.useMemo((): IntakeAssistantOtherGoal[] => {
    const all: { tab: IntakeAssistantUiTab; label: string; value: number; unit: string }[] = [
      { tab: '水分', label: '水分', value: intakeTargetsSnapshot.hydrationMl, unit: 'ml' },
      { tab: '蛋白质', label: '蛋白质', value: intakeTargetsSnapshot.proteinG, unit: 'g' },
      { tab: '碳水', label: '碳水', value: intakeTargetsSnapshot.carbohydrateG, unit: 'g' },
      { tab: '热量', label: '热量', value: intakeTargetsSnapshot.caloriesKcal, unit: 'kcal' },
    ];
    return all
      .filter((item) => item.tab !== assistantTab)
      .map((item) => ({
        label: item.label,
        valueLabel: `${formatIntakeLocale(item.value)} ${item.unit}`,
      }));
  }, [assistantTab, intakeTargetsSnapshot]);

  const assistantLocalFormula = React.useMemo((): IntakeAssistantLocalFormula | null => {
    if (!user) return null;
    if (dailyAiTargets) return null;
    const bmr = estimateBmrKcal(user);
    const factor = nutritionActivityFactor(user.lifestyle);
    const base = calculateNutritionV2(
      user.weight ?? 0,
      user.height ?? 0,
      user.age ?? 0,
      mapGenderToNutritionGender(user.gender),
      mapLifestyleToActivityLevel(user.lifestyle),
      mapGoalToNutritionGoal(user.goal),
      selectedDayIntakeTotals?.calories ?? 0,
    );
    const kind = getUserDayScheduleKind(user, calendarTodayYmd);
    const adjusted = adjustNutritionMetricsForDaySchedule(base, kind);
    const trainDelta = adjusted.Calories_kcal - Math.round(bmr * factor);
    const todayIntake = Math.round(selectedDayIntakeTotals?.calories ?? 0);
    const bestKcal = Math.round(suggestNumeric.best);
    const remain = Math.max(0, bestKcal - todayIntake);
    const trainPart =
      kind === 'workout'
        ? ` + 训练日 ${trainDelta >= 0 ? '+' : ''}${trainDelta} kcal`
        : kind === 'rest'
          ? ` + 休息日微调 ${trainDelta >= 0 ? '+' : ''}${trainDelta} kcal`
          : '';
    return {
      estimateLine: `估算：基础代谢 ${formatIntakeLocale(bmr)} kcal × 活动系数 ${factor}${trainPart}。`,
      intakeRemainLine: `今天已摄入 ${formatIntakeLocale(todayIntake)} kcal，剩余 ${formatIntakeLocale(remain)} kcal。`,
      rows: [
        { label: '基础代谢', value: `${formatIntakeLocale(bmr)} kcal` },
        {
          label: '活动系数',
          value: kind === 'workout' ? `${factor} · 训练 +${Math.max(0, trainDelta)}` : String(factor),
        },
        { label: '今日目标', value: `${formatIntakeLocale(bestKcal)} kcal` },
      ],
    };
  }, [
    user,
    dailyAiTargets,
    calendarTodayYmd,
    selectedDayIntakeTotals?.calories,
    suggestNumeric.best,
  ]);

  const assistantSubtitle = React.useMemo(() => {
    const d = parseYmdToLocalDate(calendarTodayYmd) ?? selectedDate;
    return formatHeaderDate(d);
  }, [calendarTodayYmd, selectedDate]);

  const assistantRememberedHint = React.useMemo(() => {
    const kindLabel =
      assistantSuggestSelection === 'best'
        ? '今日最佳'
        : assistantSuggestSelection === 'community'
          ? '社群达标'
          : '手动输入';
    return `已记住：${assistantTab} → ${kindLabel}。下次打开会回到这个候选。`;
  }, [assistantSuggestSelection, assistantTab]);

  const applyAssistantSelectionForTab = React.useCallback(
    (tab: IntakeAssistantUiTab) => {
      const selection = getIntakeAssistantSelection(tab);
      setAssistantSuggestSelection(selection.kind);
      setManualGoal(resolveManualGoalForSelection(tab, selection, suggestNumeric));
    },
    [suggestNumeric],
  );

  React.useEffect(() => {
    if (!assistantOpen) return;
    applyAssistantSelectionForTab(assistantTab);
  }, [assistantOpen, assistantTab, applyAssistantSelectionForTab]);

  const selectAssistantSuggestKind = React.useCallback(
    (kind: AssistantSuggestKind) => {
      setAssistantSuggestSelection(kind);
      if (kind === 'manual') {
        const existing = getIntakeAssistantSelection(assistantTab);
        const fallback =
          existing.kind === 'manual' && existing.manualValue != null
            ? existing.manualValue
            : globalIntakeTargetForTab(assistantTab);
        const sanitized = sanitizeAssistantManualGoalInput(String(fallback));
        setManualGoal(sanitized);
        const n = parseGoalInput(sanitized);
        setIntakeAssistantSelection(assistantTab, {
          kind: 'manual',
          manualValue: n ?? fallback,
        });
        return;
      }
      const value = suggestNumeric[kind];
      setManualGoal(sanitizeAssistantManualGoalInput(String(value)));
      setIntakeAssistantSelection(assistantTab, { kind });
    },
    [assistantTab, suggestNumeric],
  );

  const onAssistantManualGoalChange = React.useCallback(
    (text: string) => {
      const sanitized = sanitizeAssistantManualGoalInput(text);
      setManualGoal(sanitized);
      setAssistantSuggestSelection('manual');
      const n = parseGoalInput(sanitized);
      setIntakeAssistantSelection(assistantTab, {
        kind: 'manual',
        manualValue: n ?? undefined,
      });
    },
    [assistantTab],
  );

  const dismissAssistantModal = React.useCallback(() => {
    setAssistantOpen(false);
  }, []);

  const saveAssistantModal = React.useCallback(() => {
    const n = parseGoalInput(manualGoal);
    if (n !== null) {
      const rounded = Math.round(n);
      if (rounded !== globalIntakeTargetForTab(assistantTab)) {
        markPageDirty();
      }
      if (assistantTab === '水分') setGlobalHydrationTargetMl(rounded);
      if (assistantTab === '蛋白质') setGlobalProteinTargetG(rounded);
      if (assistantTab === '碳水') setGlobalCarbohydrateTargetG(rounded);
      if (assistantTab === '热量') setGlobalCaloriesTargetKcal(rounded);
      if (assistantSuggestSelection === 'manual') {
        setIntakeAssistantSelection(assistantTab, { kind: 'manual', manualValue: rounded });
      }
      setIntakeTargetTick((t) => t + 1);
    }
    setAssistantOpen(false);
  }, [assistantSuggestSelection, assistantTab, manualGoal, markPageDirty, setIntakeTargetTick]);

  return {
    addingStarterKey,
    applyAssistantSelectionForTab,
    assistantContextRows,
    assistantLocalFormula,
    assistantOpen,
    assistantOtherGoals,
    assistantRememberedHint,
    assistantSubtitle,
    assistantSuggestSelection,
    assistantTab,
    assistantTheme,
    bestValue,
    communityValue,
    currentAssistant,
    dismissAssistantModal,
    ensureQuickAddPressAnim,
    manualGoal,
    onAssistantManualGoalChange,
    onEnableQuickAddStarter,
    playQuickAddSuccessMotion,
    quickAddCardAnimsRef,
    quickAddCardNodesRef,
    quickAddCatalog,
    quickAddEmpty,
    quickAddIconLiftAnimsRef,
    quickAddItems,
    quickAddPressAnimsRef,
    quickAddSuccessKey,
    quickFloatAnim,
    quickFloatChip,
    quickFloatSeqRef,
    quickSuccessTimerRef,
    refreshQuickAddLists,
    saveAssistantModal,
    selectAssistantSuggestKind,
    setAddingStarterKey,
    setAssistantOpen,
    setAssistantSuggestSelection,
    setAssistantTab,
    setManualGoal,
    setQuickAddCatalog,
    setQuickAddItems,
    setQuickAddSuccessKey,
    setQuickFloatChip,
    suggestNumeric,
  };
}
