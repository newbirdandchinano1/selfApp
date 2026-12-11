/**
 * 预算调整 Sheet（2.B.4）：草稿解析、滑杆、AI 建议、保存/重置、刷新日自动 AI。
 * 主 Hook 只接线本 Hook；顶区周期聚合仍由主 Hook 计算后注入。
 */
import { toast, toUserMessage } from '@/lib/app-feedback';
import { buildFinanceBudgetSuggestSummary } from '@/lib/finance/finance-budget-ai-suggest';
import {
  clampBudgetRefreshDay,
  computeDailyBudgetFromPeriodSurplus,
  DEFAULT_BUDGET_REFRESH_DAY,
  isBudgetRefreshCalendarDay,
  loadBudgetAiAutoApplySetting,
  persistBudgetAiAutoApplySetting,
  persistBudgetRefreshDay,
  persistMonthBudgetSettings,
  type MonthBudgetSetting,
} from '@/lib/finance/finance-monthly-budget';
import type { ScheduledFinanceExpense } from '@/lib/finance/finance-scheduled-expense';
import { acknowledgeInboxSources } from '@/lib/repositories/notifications/notification-inbox';
import type { FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import { analyzeFinanceBudgetSuggest } from '@/lib/zhipu-image-parse';
import React from 'react';

export type UseFinanceBudgetAdjustDeps = {
  budgetRefreshDay: number;
  setBudgetRefreshDay: React.Dispatch<React.SetStateAction<number>>;
  monthBudgetSettings: Record<string, MonthBudgetSetting>;
  setMonthBudgetSettings: React.Dispatch<React.SetStateAction<Record<string, MonthBudgetSetting>>>;
  financeTransactions: FinanceTransactionRow[];
  scheduledExpenses: ScheduledFinanceExpense[];
  flowCategoryNamesRef: React.MutableRefObject<Record<string, string>>;
  markPageDirty: () => void;
  formatCurrencyWithDecimals: (value: number) => string;
  currentMonthKey: string;
  lastMonthRemaining: number;
  monthlyBudgetExpense: number;
  monthlyBudgetIncome: number;
  scheduledBudgetDeduction: number;
  budgetPeriodStart: Date;
  budgetTotalAmount: number;
  budgetSurplusAmount: number;
  daysLeftIncludingToday: number;
  todayBudgetExpenseTotal: number;
  effectiveBaseBudget: number;
  budgetUiScopeShort: string;
  /** 财务页首屏加载完成后再跑自动 AI */
  financeBootstrapReady: boolean;
};

export function useFinanceBudgetAdjust(deps: UseFinanceBudgetAdjustDeps) {
  const {
    budgetRefreshDay,
    setBudgetRefreshDay,
    monthBudgetSettings,
    setMonthBudgetSettings,
    financeTransactions,
    scheduledExpenses,
    flowCategoryNamesRef,
    markPageDirty,
    formatCurrencyWithDecimals,
    currentMonthKey,
    lastMonthRemaining,
    monthlyBudgetExpense,
    monthlyBudgetIncome,
    scheduledBudgetDeduction,
    budgetPeriodStart,
    budgetTotalAmount,
    budgetSurplusAmount,
    daysLeftIncludingToday,
    todayBudgetExpenseTotal,
    effectiveBaseBudget,
    budgetUiScopeShort,
    financeBootstrapReady,
  } = deps;

  const [budgetRefreshDayDraft, setBudgetRefreshDayDraft] = React.useState(DEFAULT_BUDGET_REFRESH_DAY);
  const [isBudgetAdjustVisible, setIsBudgetAdjustVisible] = React.useState(false);
  const [budgetBaseDraft, setBudgetBaseDraft] = React.useState('');
  const [periodSurplusDraft, setPeriodSurplusDraft] = React.useState('');
  const [periodSurplusLoadedFromBudget, setPeriodSurplusLoadedFromBudget] = React.useState<number | null>(
    null,
  );
  const [modalIncludeLast, setModalIncludeLast] = React.useState(false);
  const [budgetAiHintOverride, setBudgetAiHintOverride] = React.useState<string | null>(null);
  const [budgetAiSuggestLoading, setBudgetAiSuggestLoading] = React.useState(false);
  const [budgetAiAutoApplyEnabled, setBudgetAiAutoApplyEnabled] = React.useState(false);
  const budgetAiAutoAppliedKeyRef = React.useRef<string | null>(null);
  const budgetAiAutoInFlightRef = React.useRef(false);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const s = await loadBudgetAiAutoApplySetting();
        if (cancelled) return;
        setBudgetAiAutoApplyEnabled(s.enabled);
        budgetAiAutoAppliedKeyRef.current = s.appliedPeriodKey;
      } catch (e) {
        console.warn('[finance] loadBudgetAiAutoApplySetting failed', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const parsedBudgetDraft = parseFloat(budgetBaseDraft.trim().replace(/,/g, ''));
  const baseForBudgetPreview =
    Number.isFinite(parsedBudgetDraft) && parsedBudgetDraft >= 0 ? parsedBudgetDraft : effectiveBaseBudget;
  const budgetPreviewGross = modalIncludeLast
    ? baseForBudgetPreview + lastMonthRemaining
    : baseForBudgetPreview;
  const budgetPreviewTotal = Math.max(
    0,
    budgetPreviewGross - scheduledBudgetDeduction + monthlyBudgetIncome,
  );
  const autoPeriodSurplusPreview = budgetPreviewTotal - monthlyBudgetExpense;
  const parsedPeriodSurplusDraft = parseFloat(periodSurplusDraft.trim().replace(/,/g, ''));
  const isPeriodSurplusDirty =
    periodSurplusLoadedFromBudget == null ||
    !Number.isFinite(parsedPeriodSurplusDraft) ||
    Math.abs(parsedPeriodSurplusDraft - periodSurplusLoadedFromBudget) >= 0.005;

  /** Sheet 打开时用草稿预览驱动今日可用；关闭时用已持久化总额。 */
  const todayBudgetTotalAmount = isBudgetAdjustVisible ? budgetPreviewTotal : budgetTotalAmount;
  const todayBudgetSurplusAmount = isBudgetAdjustVisible
    ? Number.isFinite(parsedPeriodSurplusDraft)
      ? parsedPeriodSurplusDraft
      : autoPeriodSurplusPreview
    : budgetSurplusAmount;
  const dailyBudgetFromRemaining = computeDailyBudgetFromPeriodSurplus(
    todayBudgetSurplusAmount,
    todayBudgetTotalAmount,
    daysLeftIncludingToday,
  );
  const hasConfiguredMonthBudget =
    isBudgetAdjustVisible || currentMonthKey in monthBudgetSettings || monthlyBudgetIncome > 0;
  const dailyBudgetAmount = dailyBudgetFromRemaining;
  const todayAvailableAmount = Math.max(0, dailyBudgetAmount - todayBudgetExpenseTotal);
  const isPeriodBudgetDepleted = todayBudgetSurplusAmount <= 0;
  const todayBudgetOverAmount =
    isPeriodBudgetDepleted && todayBudgetExpenseTotal > 0
      ? todayBudgetExpenseTotal
      : dailyBudgetAmount > 0
        ? Math.max(0, todayBudgetExpenseTotal - dailyBudgetAmount)
        : 0;
  const isTodayBudgetOver = todayBudgetOverAmount > 0;
  const todayBudgetUsagePct =
    dailyBudgetAmount > 0 ? Math.min(1, todayBudgetExpenseTotal / dailyBudgetAmount) : 0;
  const todayBudgetDailyExplain = hasConfiguredMonthBudget
    ? `剩余预算 ÷ 含今天在内的 ${daysLeftIncludingToday} 天`
    : `${budgetUiScopeShort}预算 ÷ 含今天在内的 ${daysLeftIncludingToday} 天`;

  const closeBudgetAdjust = React.useCallback(() => {
    setIsBudgetAdjustVisible(false);
    setBudgetAiHintOverride(null);
    setBudgetAiSuggestLoading(false);
  }, []);

  const openBudgetAdjust = React.useCallback(() => {
    void acknowledgeInboxSources({ anchors: ['budget', 'ledger-wrap'] });
    const row = monthBudgetSettings[currentMonthKey];
    const base = row ? row.baseAmount : 0;
    const inc = row?.includeLastBalance ?? false;
    const gross = inc ? base + lastMonthRemaining : base;
    const totalWithIncome = Math.max(0, gross - scheduledBudgetDeduction + monthlyBudgetIncome);
    const autoSurplus = totalWithIncome - monthlyBudgetExpense;
    setBudgetBaseDraft(base.toFixed(2));
    setPeriodSurplusDraft(autoSurplus.toFixed(2));
    setPeriodSurplusLoadedFromBudget(autoSurplus);
    setModalIncludeLast(inc);
    setBudgetRefreshDayDraft(budgetRefreshDay);
    setBudgetAiHintOverride(null);
    setIsBudgetAdjustVisible(true);
  }, [
    budgetRefreshDay,
    currentMonthKey,
    lastMonthRemaining,
    monthBudgetSettings,
    monthlyBudgetExpense,
    monthlyBudgetIncome,
    scheduledBudgetDeduction,
  ]);

  const handleSaveBudgetAdjust = React.useCallback(() => {
    const normalized = budgetBaseDraft.trim().replace(/,/g, '');
    const n = parseFloat(normalized);
    if (!Number.isFinite(n) || n < 0) {
      toast.warn('请输入大于等于 0 的月预算基数。');
      return;
    }
    const surplusNormalized = periodSurplusDraft.trim().replace(/,/g, '');
    const surplusN = parseFloat(surplusNormalized);
    if (!Number.isFinite(surplusN)) {
      toast.warn('请输入有效的预算结余。');
      return;
    }
    const previewGross = modalIncludeLast ? n + lastMonthRemaining : n;
    const previewTotal = Math.max(0, previewGross - scheduledBudgetDeduction + monthlyBudgetIncome);
    const autoSurplus = previewTotal - monthlyBudgetExpense;
    const surplusDelta = surplusN - autoSurplus;
    const adjustedBase = Math.max(0, n + surplusDelta);
    const nextRefresh = clampBudgetRefreshDay(budgetRefreshDayDraft);
    markPageDirty();
    void persistBudgetRefreshDay(nextRefresh);
    setBudgetRefreshDay(nextRefresh);
    setMonthBudgetSettings((prev) => {
      const next = {
        ...prev,
        [currentMonthKey]: {
          baseAmount: adjustedBase,
          includeLastBalance: modalIncludeLast,
        },
      };
      void persistMonthBudgetSettings(next);
      return next;
    });
    setIsBudgetAdjustVisible(false);
  }, [
    budgetBaseDraft,
    budgetRefreshDayDraft,
    currentMonthKey,
    lastMonthRemaining,
    markPageDirty,
    modalIncludeLast,
    monthlyBudgetExpense,
    monthlyBudgetIncome,
    periodSurplusDraft,
    scheduledBudgetDeduction,
    setBudgetRefreshDay,
    setMonthBudgetSettings,
  ]);

  const handleResetBudgetAdjust = React.useCallback(() => {
    markPageDirty();
    setMonthBudgetSettings((prev) => {
      if (!(currentMonthKey in prev)) return prev;
      const next = { ...prev };
      delete next[currentMonthKey];
      void persistMonthBudgetSettings(next);
      return next;
    });
    setIsBudgetAdjustVisible(false);
  }, [currentMonthKey, markPageDirty, setMonthBudgetSettings]);

  const handleBudgetSliderChange = React.useCallback(
    (targetTotal: number) => {
      if (!Number.isFinite(targetTotal) || targetTotal < 0) return;
      const gross = targetTotal + scheduledBudgetDeduction - monthlyBudgetIncome;
      const base = Math.max(0, gross - (modalIncludeLast ? lastMonthRemaining : 0));
      setBudgetBaseDraft(base.toFixed(2));
      const previewGross = modalIncludeLast ? base + lastMonthRemaining : base;
      const previewTotal = Math.max(0, previewGross - scheduledBudgetDeduction + monthlyBudgetIncome);
      const autoSurplus = previewTotal - monthlyBudgetExpense;
      setPeriodSurplusDraft(autoSurplus.toFixed(2));
      setPeriodSurplusLoadedFromBudget(autoSurplus);
    },
    [
      lastMonthRemaining,
      modalIncludeLast,
      monthlyBudgetExpense,
      monthlyBudgetIncome,
      scheduledBudgetDeduction,
    ],
  );

  const budgetAdjustAiHint = React.useMemo(() => {
    if (budgetAiHintOverride) return budgetAiHintOverride;
    const surplus = Number.isFinite(parsedPeriodSurplusDraft)
      ? parsedPeriodSurplusDraft
      : autoPeriodSurplusPreview;
    const surplusText = formatCurrencyWithDecimals(surplus);
    if (surplus >= 0) {
      return `按目前节奏，${budgetUiScopeShort}预计结余 ${surplusText} · 今日可用约 ${formatCurrencyWithDecimals(todayAvailableAmount)}`;
    }
    return `按目前节奏，${budgetUiScopeShort}预计超支 ${formatCurrencyWithDecimals(Math.abs(surplus))} · 建议下调支出或上调预算`;
  }, [
    autoPeriodSurplusPreview,
    budgetAiHintOverride,
    budgetUiScopeShort,
    formatCurrencyWithDecimals,
    parsedPeriodSurplusDraft,
    todayAvailableAmount,
  ]);

  const requestBudgetAiSuggest = React.useCallback(async () => {
    const summary = buildFinanceBudgetSuggestSummary({
      budgetRefreshDay,
      budgetPeriodStart,
      monthBudgetSettings,
      financeTransactions,
      scheduledExpenses,
      categoryNames: flowCategoryNamesRef.current,
      monthlyBudgetExpense,
      monthlyBudgetIncome,
      scheduledBudgetDeduction,
    });
    return analyzeFinanceBudgetSuggest({
      summaryText: summary,
      currentBaseAmount: null,
    });
  }, [
    budgetPeriodStart,
    budgetRefreshDay,
    financeTransactions,
    flowCategoryNamesRef,
    monthBudgetSettings,
    monthlyBudgetExpense,
    monthlyBudgetIncome,
    scheduledBudgetDeduction,
    scheduledExpenses,
  ]);

  const handleBudgetAiSuggest = React.useCallback(async () => {
    if (budgetAiSuggestLoading) return;
    setBudgetAiSuggestLoading(true);
    try {
      const result = await requestBudgetAiSuggest();
      if (!result.ok) {
        toast.warn(result.error || 'AI 建议失败，请稍后重试');
        return;
      }
      const suggested = result.data.suggested_base_amount;
      setBudgetBaseDraft(suggested.toFixed(2));
      const previewGross = modalIncludeLast ? suggested + lastMonthRemaining : suggested;
      const previewTotal = Math.max(0, previewGross - scheduledBudgetDeduction + monthlyBudgetIncome);
      const autoSurplus = previewTotal - monthlyBudgetExpense;
      setPeriodSurplusDraft(autoSurplus.toFixed(2));
      setPeriodSurplusLoadedFromBudget(autoSurplus);
      const tips = (result.data.cut_tips ?? []).filter(Boolean).slice(0, 3);
      const daily =
        result.data.daily_cap_hint != null && Number.isFinite(result.data.daily_cap_hint)
          ? ` · 日均约 ¥${Math.round(result.data.daily_cap_hint)}`
          : '';
      setBudgetAiHintOverride(
        `${result.data.rationale_zh}${daily}${tips.length ? `；${tips.join('；')}` : ''}（已预填基数，确认后点保存）`,
      );
      toast.success('已预填 AI 建议预算，请确认后保存');
    } catch (e) {
      toast.error(toUserMessage(e, 'AI 建议失败，请稍后重试'));
    } finally {
      setBudgetAiSuggestLoading(false);
    }
  }, [
    budgetAiSuggestLoading,
    lastMonthRemaining,
    modalIncludeLast,
    monthlyBudgetExpense,
    monthlyBudgetIncome,
    requestBudgetAiSuggest,
    scheduledBudgetDeduction,
  ]);

  const handleToggleBudgetAiAutoApply = React.useCallback(() => {
    setBudgetAiAutoApplyEnabled((prev) => {
      const nextEnabled = !prev;
      const applied = budgetAiAutoAppliedKeyRef.current;
      void persistBudgetAiAutoApplySetting({
        enabled: nextEnabled,
        appliedPeriodKey: applied,
      }).catch((e) => console.warn('[finance] persistBudgetAiAutoApplySetting failed', e));
      return nextEnabled;
    });
  }, []);

  /** 刷新日 + 开关开：自动请求并落库本周期基数（每周期一次）。 */
  React.useEffect(() => {
    if (!financeBootstrapReady) return;
    if (!budgetAiAutoApplyEnabled) return;
    if (!isBudgetRefreshCalendarDay(new Date(), budgetRefreshDay)) return;
    if (budgetAiAutoAppliedKeyRef.current === currentMonthKey) return;
    if (budgetAiAutoInFlightRef.current || budgetAiSuggestLoading) return;

    budgetAiAutoInFlightRef.current = true;
    void (async () => {
      try {
        const result = await requestBudgetAiSuggest();
        if (!result.ok) {
          console.warn('[finance] auto budget AI failed', result.error);
          return;
        }
        const suggested = result.data.suggested_base_amount;
        if (!Number.isFinite(suggested) || suggested < 0) return;
        // 成功后再占坑，失败可在同日再次尝试
        budgetAiAutoAppliedKeyRef.current = currentMonthKey;
        markPageDirty();
        setMonthBudgetSettings((prev) => {
          const includeLast = prev[currentMonthKey]?.includeLastBalance ?? false;
          const next = {
            ...prev,
            [currentMonthKey]: {
              baseAmount: suggested,
              includeLastBalance: includeLast,
            },
          };
          void persistMonthBudgetSettings(next);
          return next;
        });
        void persistBudgetAiAutoApplySetting({
          enabled: true,
          appliedPeriodKey: currentMonthKey,
        });
        const tips = (result.data.cut_tips ?? []).filter(Boolean).slice(0, 2);
        toast.success(
          `已按 AI 建议自动设置本周期预算 ¥${suggested.toFixed(0)}${tips.length ? ` · ${tips[0]}` : ''}`,
        );
      } catch (e) {
        console.warn('[finance] auto budget AI error', e);
      } finally {
        budgetAiAutoInFlightRef.current = false;
      }
    })();
  }, [
    budgetAiAutoApplyEnabled,
    budgetAiSuggestLoading,
    budgetRefreshDay,
    currentMonthKey,
    financeBootstrapReady,
    markPageDirty,
    requestBudgetAiSuggest,
    setMonthBudgetSettings,
  ]);

  return {
    budgetAdjustAiHint,
    budgetAiAutoApplyEnabled,
    budgetAiSuggestLoading,
    budgetBaseDraft,
    budgetPreviewTotal,
    budgetRefreshDayDraft,
    closeBudgetAdjust,
    dailyBudgetAmount,
    handleBudgetAiSuggest,
    handleBudgetSliderChange,
    handleResetBudgetAdjust,
    handleSaveBudgetAdjust,
    handleToggleBudgetAiAutoApply,
    hasConfiguredMonthBudget,
    isBudgetAdjustVisible,
    isPeriodSurplusDirty,
    isTodayBudgetOver,
    modalIncludeLast,
    openBudgetAdjust,
    periodSurplusDraft,
    setBudgetBaseDraft,
    setBudgetRefreshDayDraft,
    setModalIncludeLast,
    setPeriodSurplusDraft,
    todayAvailableAmount,
    todayBudgetDailyExplain,
    todayBudgetOverAmount,
    todayBudgetSurplusAmount,
    todayBudgetUsagePct,
  };
}
