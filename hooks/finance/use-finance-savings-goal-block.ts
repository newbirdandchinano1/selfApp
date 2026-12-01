/**
 * 储蓄目标块：load/persist/预测与日历态。FinanceSavingsGoalBlock 壳只渲染。
 */
import { buildMonthCells, sameDay, startOfMonth } from '@/hooks/finance/finance-savings-goal-block-helpers';
import { styles } from '@/hooks/finance/finance-savings-goal-block-styles';
import type { FinanceSavingsGoalBlockProps } from '@/components/finance/finance-savings-goal-block/types';
import { fetchFinancePredictedSavings } from '@/hooks/bridges/finance-page-api';
import {
  clearFinanceSavingsGoal,
  computeFinanceSavingsGoalProgress,
  defaultFinanceSavingsGoalDate,
  FINANCE_SAVINGS_GOAL_MAX_AMOUNT,
  financeSavingsGoalParseIsoDate,
  financeSavingsGoalToIsoDate,
  formatSavingsGoalCountdownLabel,
  formatSavingsGoalDateLabel,
  loadFinanceSavingsGoal,
  persistFinanceSavingsGoal,
  type FinanceSavingsGoal,
} from '@/hooks/bridges/finance-savings-goal';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import React from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const FINANCE_SAVINGS_GOAL_WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function useFinanceSavingsGoalBlock({
  currentNetWorth,
  today,
  showAmounts,
  hiddenAmountText = '****',
  formatCurrency,
  isDark,
  text,
  subtle,
  primary,
  surface,
  surfaceMuted: _surfaceMuted,
  primaryMuted: _primaryMuted,
  danger,
  secondary,
  outlineVariant,
  tertiary,
  scheduledDrainUntilTarget = 0,
  scheduledBudgetDeduction = 0,
  logicalTodayYmd,
  dayBoundaryHour,
  dayBoundaryMinute,
  onOpenEditor,
  onGoalChange,
  embedded = false,
}: FinanceSavingsGoalBlockProps) {
  const insets = useSafeAreaInsets();
  const [goal, setGoal] = React.useState<FinanceSavingsGoal | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [sheetVisible, setSheetVisible] = React.useState(false);
  const [amountDraft, setAmountDraft] = React.useState('');
  const [dateDraft, setDateDraft] = React.useState(() => defaultFinanceSavingsGoalDate(today));
  const [showDatePicker, setShowDatePicker] = React.useState(false);
  const [calendarMonth, setCalendarMonth] = React.useState(() =>
    startOfMonth(defaultFinanceSavingsGoalDate(today)),
  );
  const [saving, setSaving] = React.useState(false);
  const [predictedDeposit, setPredictedDeposit] = React.useState<number | null>(null);
  const [predictedLoading, setPredictedLoading] = React.useState(false);

  const reloadGoal = React.useCallback(async () => {
    const next = await loadFinanceSavingsGoal();
    setGoal(next);
    setLoaded(true);
  }, []);

  React.useEffect(() => {
    void reloadGoal();
  }, [reloadGoal]);

  const progress = React.useMemo(
    () =>
      goal
        ? computeFinanceSavingsGoalProgress(goal, currentNetWorth, today, scheduledDrainUntilTarget)
        : null,
    [goal, currentNetWorth, today, scheduledDrainUntilTarget],
  );

  React.useEffect(() => {
    if (!goal?.targetDate) {
      setPredictedDeposit(null);
      setPredictedLoading(false);
      return;
    }
    const ac = new AbortController();
    setPredictedLoading(true);
    void fetchFinancePredictedSavings({
      targetDate: goal.targetDate,
      logicalToday: logicalTodayYmd,
      dayBoundaryHour,
      dayBoundaryMinute,
      signal: ac.signal,
    })
      .then((payload) => {
        if (ac.signal.aborted) return;
        if (!payload) {
          setPredictedDeposit(null);
          return;
        }
        const value = Number(payload.predictedDeposit);
        setPredictedDeposit(Number.isFinite(value) ? value : null);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setPredictedDeposit(null);
      })
      .finally(() => {
        if (!ac.signal.aborted) setPredictedLoading(false);
      });
    return () => ac.abort();
  }, [goal?.targetDate, logicalTodayYmd, dayBoundaryHour, dayBoundaryMinute]);

  const openSheet = React.useCallback(() => {
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    if (goal) {
      setAmountDraft(String(Math.round(goal.targetAmount * 100) / 100));
      const parsed = financeSavingsGoalParseIsoDate(goal.targetDate);
      const safeDate = parsed.getTime() < tomorrow.getTime() ? tomorrow : parsed;
      setDateDraft(safeDate);
      setCalendarMonth(startOfMonth(safeDate));
    } else {
      setAmountDraft('');
      const fallback = defaultFinanceSavingsGoalDate(today);
      const safeDate = fallback.getTime() < tomorrow.getTime() ? tomorrow : fallback;
      setDateDraft(safeDate);
      setCalendarMonth(startOfMonth(safeDate));
    }
    setShowDatePicker(false);
    setSheetVisible(true);
    onOpenEditor?.();
  }, [goal, onOpenEditor, today]);

  const closeSheet = React.useCallback(() => {
    Keyboard.dismiss();
    setSheetVisible(false);
    setShowDatePicker(false);
  }, []);

  const openDatePicker = React.useCallback(() => {
    Keyboard.dismiss();
    setCalendarMonth(startOfMonth(dateDraft));
    setShowDatePicker(true);
  }, [dateDraft]);

  const closeDatePicker = React.useCallback(() => {
    setShowDatePicker(false);
  }, []);

  const selectCalendarDay = React.useCallback(
    (day: Date) => {
      const minSelectable = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      if (day.getTime() < minSelectable.getTime()) return;
      setDateDraft(day);
    },
    [today],
  );

  const shiftCalendarMonth = React.useCallback(
    (delta: number) => {
      setCalendarMonth((prev) => {
        const next = new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
        const minMonth = startOfMonth(
          new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
        );
        return next.getTime() < minMonth.getTime() ? minMonth : next;
      });
    },
    [today],
  );

  const handleSave = React.useCallback(async () => {
    const normalized = amountDraft.trim().replace(/,/g, '');
    const amount = parseFloat(normalized);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.warn('请输入有效的目标存款金额。');
      return;
    }
    if (amount > FINANCE_SAVINGS_GOAL_MAX_AMOUNT) {
      toast.warn(`目标金额不得超过 ${FINANCE_SAVINGS_GOAL_MAX_AMOUNT.toLocaleString('zh-CN')}。`);
      return;
    }
    if (amount <= currentNetWorth) {
      toast.warn(`目标存款须大于当前净资产（${formatCurrency(currentNetWorth)}）。`);
      return;
    }

    const tomorrowStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const pickStart = new Date(dateDraft.getFullYear(), dateDraft.getMonth(), dateDraft.getDate());
    if (pickStart.getTime() < tomorrowStart.getTime()) {
      toast.warn('目标日期最早只能选明天。');
      return;
    }

    setSaving(true);
    try {
      const next: FinanceSavingsGoal = {
        targetAmount: Math.round(amount * 100) / 100,
        targetDate: financeSavingsGoalToIsoDate(pickStart),
      };
      await persistFinanceSavingsGoal(next);
      setGoal(next);
      onGoalChange?.(next);
      toast.success('已保存');
      closeSheet();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试。'));
    } finally {
      setSaving(false);
    }
  }, [amountDraft, currentNetWorth, dateDraft, formatCurrency, today, closeSheet, onGoalChange]);

  const handleClear = React.useCallback(() => {
    Alert.alert('清除存款目标', '确定清除当前预期存款目标吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '清除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await clearFinanceSavingsGoal();
              setGoal(null);
              onGoalChange?.(null);
              toast.success('已清除');
              closeSheet();
            } catch (e) {
              toast.error(toUserMessage(e, '清除失败，请稍后重试。'));
            }
          })();
        },
      },
    ]);
  }, [closeSheet, onGoalChange]);

  const todayDate = React.useMemo(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    [today],
  );
  const minDate = React.useMemo(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
    [today],
  );
  const monthCells = React.useMemo(() => buildMonthCells(calendarMonth), [calendarMonth]);
  const canGoPrevMonth =
    calendarMonth.getFullYear() > minDate.getFullYear() ||
    (calendarMonth.getFullYear() === minDate.getFullYear() &&
      calendarMonth.getMonth() > minDate.getMonth());
  const monthTitle = `${calendarMonth.getFullYear()}年${calendarMonth.getMonth() + 1}月`;
  const hasScheduledHint = scheduledBudgetDeduction > 0 || scheduledDrainUntilTarget > 0;

  const dangerColor = danger ?? (isDark ? '#f87171' : '#dc2626');
  const successColor = secondary ?? (isDark ? '#4ade80' : '#16a34a');
  const iconBg = isDark ? 'rgba(134,167,149,0.18)' : '#E9EFE8';
  const iconFg = isDark ? primary : '#456856';
  const trackBg = isDark ? 'rgba(230,221,206,0.14)' : '#E7E2D6';
  const fillFrom = secondary ?? '#86A795';
  const progressRatio =
    goal && goal.targetAmount > 0
      ? Math.min(1, Math.max(0, currentNetWorth / goal.targetAmount))
      : 0;
  const progressPct = Math.round(progressRatio * 100);
  const leftSub =
    scheduledBudgetDeduction > 0
      ? `定时预扣 ${showAmounts ? formatCurrency(scheduledBudgetDeduction) : hiddenAmountText}`
      : hasScheduledHint
        ? '定时预扣已结清'
        : '点此设置储蓄目标';
  const rightSub = goal
    ? progress?.achieved
      ? '已达成'
      : progress
        ? formatSavingsGoalCountdownLabel(progress.daysLeft, goal.targetDate, today)
        : ''
    : '设定金额与日期';
  const progressLeftSub = goal
    ? showAmounts
      ? `${formatCurrency(Math.min(currentNetWorth, goal.targetAmount))} / ${formatCurrency(goal.targetAmount)}`
      : hiddenAmountText
    : leftSub;
  const predictLabel =
    goal && showAmounts
      ? predictedLoading && predictedDeposit == null
        ? '预测可存 …'
        : predictedDeposit != null
          ? `预测可存 ${formatCurrency(predictedDeposit)}`
          : null
      : null;

  const dateDraftIso = financeSavingsGoalToIsoDate(dateDraft);
  const minDateIso = financeSavingsGoalToIsoDate(minDate);
  const dateDraftLabel = formatSavingsGoalDateLabel(dateDraftIso);
  const dateDraftIsTomorrow = dateDraftIso === minDateIso;

  const setAmountDraftDigits = React.useCallback((t: string) => {
    setAmountDraft(t.replace(/[^\d.]/g, '').slice(0, 12));
  }, []);

  return {
    loaded,
    styles,
    insets,
    goal,
    progress,
    sheetVisible,
    amountDraft,
    setAmountDraftDigits,
    dateDraft,
    showDatePicker,
    saving,
    openSheet,
    closeSheet,
    openDatePicker,
    closeDatePicker,
    selectCalendarDay,
    shiftCalendarMonth,
    handleSave,
    handleClear,
    todayDate,
    minDate,
    monthCells,
    canGoPrevMonth,
    monthTitle,
    dangerColor,
    successColor,
    iconBg,
    iconFg,
    trackBg,
    fillFrom,
    progressPct,
    rightSub,
    progressLeftSub,
    predictLabel,
    dateDraftLabel,
    dateDraftIsTomorrow,
    toIsoDate: financeSavingsGoalToIsoDate,
    formatDateLabel: formatSavingsGoalDateLabel,
    sameDay,
    WEEKDAY_HEADERS: FINANCE_SAVINGS_GOAL_WEEKDAY_HEADERS,
    showAmounts,
    hiddenAmountText,
    formatCurrency,
    isDark,
    text,
    subtle,
    primary,
    surface,
    outlineVariant,
    tertiary,
    currentNetWorth,
    embedded,
  };
}

export type FinanceSavingsGoalBlockModel = ReturnType<typeof useFinanceSavingsGoalBlock>;
