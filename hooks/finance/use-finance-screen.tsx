/**
 * 财务 Tab 页级组装 Hook（2.B.6）：只拼子 Hook + 导出 FinanceScreenModel。
 */
import { loadFinanceFlowCategoryRows } from '@/hooks/finance/finance-account-aggregation';
import { createHandleDeleteFinanceTxn } from '@/hooks/finance/finance-txn-delete';
import { useFinanceAutoLedger } from '@/hooks/finance/use-finance-auto-ledger';
import {
  useFinanceAlbumScan,
  type AlbumScanWritePayload,
} from '@/hooks/finance/use-finance-album-scan';
import { useFinanceScreenLoad } from '@/hooks/finance/use-finance-screen-load';
import { useFinanceComposer } from '@/hooks/finance/use-finance-composer';
import { useFinanceBudgetAdjust } from '@/hooks/finance/use-finance-budget-adjust';
import { useFinanceNetTrend } from '@/hooks/finance/use-finance-net-trend';
import { useFinanceScreenChrome } from '@/hooks/finance/use-finance-screen-chrome';
import { useFinanceScreenLists } from '@/hooks/finance/use-finance-screen-lists';
import {
  getFinanceReminderStatusSummary,
  syncAllFinanceReminders,
} from '@/lib/finance/finance-reminder-notifications';
import { loadFinanceAnomalyHints } from '@/lib/finance/finance-anomaly-hints';
import { subscribeFinanceSheetSaved } from '@/lib/finance-transaction-sheet/controller';
import { loadScheduledFinanceExpenses } from '@/lib/finance/finance-scheduled-expense';
import { scheduleRunScheduledFinanceExpenses } from '@/lib/finance/finance-scheduled-expense-runner';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import { formatPageDateParts } from '@/lib/datetime';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useFocusEffect } from 'expo-router/react-navigation';
import React from 'react';
import { type SentenceResolveResult } from '@/hooks/finance/finance-screen-helpers';

export function useFinanceScreen() {
  const { logicalTodayYmd: calendarTodayYmd, logicalTodayDate: today, boundary: financeDayBoundary } =
    usePageDayBoundary('finance');

  const [weekStripSelectedYmd, setWeekStripSelectedYmd] = React.useState(calendarTodayYmd);
  const prevCalendarTodayYmdRef = React.useRef(calendarTodayYmd);
  React.useEffect(() => {
    const prev = prevCalendarTodayYmdRef.current;
    prevCalendarTodayYmdRef.current = calendarTodayYmd;
    if (prev === calendarTodayYmd) return;
    setWeekStripSelectedYmd((focusPrev) => (focusPrev === prev ? calendarTodayYmd : focusPrev));
  }, [calendarTodayYmd]);

  const onWeekStripSelectDay = React.useCallback((ymd: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return;
    setWeekStripSelectedYmd(ymd);
  }, []);

  const {
    markPageDirty,
    initialFinanceLoadPending,
    financeTransactions,
    financeAccounts,
    financeAccountsRef,
    flowCategoryNamesRef,
    invalidateFinanceReload,
    monthBudgetSettings,
    setMonthBudgetSettings,
    budgetRefreshDay,
    setBudgetRefreshDay,
    scheduledExpenses,
    setScheduledExpenses,
    savingsGoalTargetDate,
    setSavingsGoalTargetDate,
    isLoadingMoreDays,
    hasMoreHistoryDays,
    visibleDayKeySet,
    sortedTransactions,
    todayDayKey,
    todayTxns,
    getDayKey,
    reloadFinanceTransactions,
    reloadFinanceAccounts,
    handleMainScroll,
    reloadPage,
    refreshControl,
    serverMonthly,
  } = useFinanceScreenLoad({
    calendarTodayYmd,
    financeDayBoundary,
  });

  const chrome = useFinanceScreenChrome({
    initialFinanceLoadPending,
    calendarTodayYmd,
    today,
  });
  const {
    anomalyHintDismissed,
    anomalyHints,
    atmosphereActive,
    atmosphereShellBg,
    atmosphereShellBorder,
    baseBottomAnim,
    bg,
    budgetAmountColor,
    budgetAmountSoftColor,
    budgetFootColor,
    budgetLabelColor,
    budgetRingTrackColor,
    budgetTrackColor,
    calendarYesterdayYmd,
    danger,
    ff,
    ffFonts,
    financeContentOpacity,
    financeReminderLine,
    financeSkeletonMounted,
    financeSkeletonOpacity,
    foldAnimate,
    formatCurrencyWithDecimals,
    headerScrim,
    headerSubLabel,
    insets,
    isDark,
    isTodayBudgetHintVisible,
    outlineStrong,
    outlineVariant,
    primary,
    primaryMuted,
    router,
    scrollContentBottom,
    secondary,
    setAnomalyHintDismissed,
    setAnomalyHints,
    setFinanceReminderLine,
    setIsTodayBudgetHintVisible,
    showFinanceSkeleton,
    sourceBadges,
    subtle,
    surface,
    surfaceMuted,
    surfaceSubtle,
    swipeBg,
    tertiary,
    text,
    weekdayCn,
  } = chrome;

  /** 相册 / 句式桥接（composer 先于 album 创建，经 ref 打破循环） */
  const resetAlbumScanStateRef = React.useRef<() => void>(() => {});
  const clearSentencePreviewRef = React.useRef<() => void>(() => {});
  const resolveFinanceSentenceLineRef = React.useRef<
    (line: string) => Promise<SentenceResolveResult>
  >(async () => ({ ok: false, error: '句式解析尚未就绪' }));
  const albumConfirmingRef = React.useRef(false);
  const isSentencePreviewBusyRef = React.useRef(false);

  const getFinanceAccounts = React.useCallback(
    () => financeAccountsRef.current,
    [financeAccountsRef],
  );

  const onAutoLedgerCompleted = React.useCallback(() => {
    invalidateFinanceReload();
    void reloadFinanceTransactions();
    void reloadFinanceAccounts();
  }, [invalidateFinanceReload, reloadFinanceAccounts, reloadFinanceTransactions]);

  const {
    pendingAutoLedgers,
    autoLedgerToastVisible,
    autoLedgerToastMessage,
    isPickingImage,
    setIsPickingImage,
    cancelPendingAutoLedger,
    handlePickImage,
  } = useFinanceAutoLedger({
    markPageDirty,
    onLedgerCompleted: onAutoLedgerCompleted,
    getAccounts: getFinanceAccounts,
  });

  React.useEffect(() => {
    return subscribeFinanceSheetSaved(() => {
      markPageDirty();
      // 作废进行中的 home 拉取，防止慢响应盖掉刚写入的流水
      invalidateFinanceReload();
      // 直读本地（reloadFinance* 已绕过 wrapLoad），避免 dirty 后误走 page REST / inflight 去重
      void reloadFinanceTransactions();
      void reloadFinanceAccounts();
      void syncAllFinanceReminders().then(async () => {
        try {
          const summary = await getFinanceReminderStatusSummary();
          setFinanceReminderLine(summary.kind === 'off' ? null : summary.line);
        } catch {
          /* ignore */
        }
      });
    });
  }, [
    invalidateFinanceReload,
    markPageDirty,
    reloadFinanceAccounts,
    reloadFinanceTransactions,
    setFinanceReminderLine,
  ]);

  const handleDeleteFinanceTxn = React.useMemo(
    () =>
      createHandleDeleteFinanceTxn({
        markPageDirty,
        reloadFinanceTransactions,
        reloadFinanceAccounts,
      }),
    [markPageDirty, reloadFinanceAccounts, reloadFinanceTransactions],
  );

  const composer = useFinanceComposer({
    financeAccounts,
    financeAccountsRef,
    calendarTodayYmd,
    financeDayBoundary,
    primary,
    secondary,
    tertiary,
    subtle,
    insetsTop: insets.top,
    markPageDirty,
    invalidateFinanceReload,
    resetAlbumScanState: React.useCallback(() => resetAlbumScanStateRef.current(), []),
    clearSentencePreview: React.useCallback(() => clearSentencePreviewRef.current(), []),
    resolveFinanceSentenceLine: React.useCallback(
      (line: string) => resolveFinanceSentenceLineRef.current(line),
      [],
    ),
    getAlbumConfirming: React.useCallback(() => albumConfirmingRef.current, []),
    getIsSentencePreviewBusy: React.useCallback(() => isSentencePreviewBusyRef.current, []),
    reloadFinanceAccounts,
  });

  const closeSheet = composer.closeSheet;

  const {
    accountPickerTarget,
    activeCategories,
    activeFinanceFoldSheetTab,
    addModalVisible,
    amountDisplay,
    applySheetIncludeInBudget,
    canSaveSentence: composerCanSaveSentence,
    canSaveTransaction,
    closeAddCategoryModal,
    confirmDeleteCustomCategory,
    expenseCategories,
    foldTransferLabel,
    handleAmountKeyPress,
    handleDatePickerChange,
    handleOpenComposer,
    handleSaveTransaction,
    handleSelectAccount,
    handleTimePickerChange,
    handleTransferParseOneLiner,
    hasAccounts,
    incomeCategories,
    isAccountPickerVisible,
    isDatePickerVisible,
    isParsingSentence,
    isSavingCategory,
    isSavingTransaction,
    isSheetVisible,
    isTimePickerVisible,
    keypadRows,
    newCategoryIcon,
    newCategoryName,
    openAddCategoryModal,
    resetSheetForm,
    saveNewCategory,
    selectedAccount,
    selectedAccountId,
    selectedCategoryKey,
    selectedHappenedAt,
    setAccountPickerTarget,
    setActiveFinanceFoldSheetTab,
    setIsAccountPickerVisible,
    setIsDatePickerVisible,
    setIsSheetVisible,
    setIsTimePickerVisible,
    setNewCategoryIcon,
    setNewCategoryName,
    setSelectedAccountId,
    setSelectedCategoryKey,
    setSelectedHappenedAt,
    setSheetAmount,
    setSheetImageUris,
    setSheetNote,
    setSheetSentence,
    setTransferAmountTarget,
    setTransferFromAccountId,
    setTransferOneLiner,
    setTransferToAccountId,
    sheetDateLabel,
    sheetImageUris,
    sheetIncludeInBudget,
    sheetIncludeInBudgetRef,
    sheetKeyboardInset,
    sheetModalBodyMaxHeight,
    sheetModalMaxHeight,
    sheetNote,
    sheetSentence,
    sheetTimeLabel,
    switchFinanceFoldSheetTab,
    transferAmountTarget,
    transferFeeDisplay,
    transferFromAccount,
    transferFromAccountId,
    transferOneLiner,
    transferPairMeta,
    transferParseLoading,
    transferToAccount,
    transferToAccountId,
  } = composer;

  const ensureSheetOpenForAlbumRef = React.useRef<() => void>(() => {});
  const onConfirmedCloseSheetRef = React.useRef<() => void>(() => {});
  const onApplyScanToFormRef = React.useRef<(payload: AlbumScanWritePayload) => void>(() => {});

  const {
    albumScanPhase,
    albumImageUri,
    albumScanError,
    albumScanResult,
    albumConfirming,
    albumSplitLoading,
    albumMultiItems,
    resetAlbumScanState,
    openAlbumScanFlow,
    handleAlbumSplitMulti,
    confirmAlbumScan,
    confirmAlbumMultiItem,
    confirmAlbumAllMulti,
    applyAlbumScanToForm,
    isSentencePreviewBusy,
    clearSentencePreview,
    resolveFinanceSentenceLine,
    handleSentenceLedgerPreview,
    sentenceFoldPills,
    sentenceAiLine,
  } = useFinanceAlbumScan({
    getAccounts: getFinanceAccounts,
    expenseCategories,
    incomeCategories,
    isPickingImage,
    setIsPickingImage,
    isSheetVisible,
    ensureSheetOpenForAlbum: React.useCallback(() => ensureSheetOpenForAlbumRef.current(), []),
    dismissSheetPickers: React.useCallback(() => {
      setIsDatePickerVisible(false);
      setIsTimePickerVisible(false);
      setIsAccountPickerVisible(false);
    }, [setIsDatePickerVisible, setIsTimePickerVisible, setIsAccountPickerVisible]),
    getIncludeInBudget: React.useCallback(
      () => sheetIncludeInBudgetRef.current,
      [sheetIncludeInBudgetRef],
    ),
    markPageDirty,
    invalidateFinanceReload,
    reloadFinanceTransactions,
    reloadFinanceAccounts,
    onConfirmedCloseSheet: React.useCallback(() => onConfirmedCloseSheetRef.current(), []),
    onApplyScanToForm: React.useCallback((payload: AlbumScanWritePayload) => {
      onApplyScanToFormRef.current(payload);
    }, []),
    sheetSentence,
    selectedAccount,
    selectedHappenedAt,
  });

  albumConfirmingRef.current = albumConfirming;
  isSentencePreviewBusyRef.current = isSentencePreviewBusy;
  resetAlbumScanStateRef.current = resetAlbumScanState;
  clearSentencePreviewRef.current = clearSentencePreview;
  resolveFinanceSentenceLineRef.current = resolveFinanceSentenceLine;

  ensureSheetOpenForAlbumRef.current = () => {
    resetSheetForm('sentence');
    setIsSheetVisible(true);
  };
  onConfirmedCloseSheetRef.current = () => {
    setIsSheetVisible(false);
    resetSheetForm('sentence');
  };
  onApplyScanToFormRef.current = (p: AlbumScanWritePayload) => {
    setActiveFinanceFoldSheetTab(p.transaction_type);
    setSheetAmount(String(p.amount));
    setSheetSentence(`${p.name} ${p.amount}`);
    setSheetNote(p.name);
    setSelectedCategoryKey(p.category_key);
    setSelectedAccountId(p.account_id);
    setSelectedHappenedAt(parseStoredDatetime(p.happened_at) ?? new Date());
    setSheetImageUris([p.imageDataUri]);
    clearSentencePreview();
  };

  const canSaveSentence = composerCanSaveSentence && !isSentencePreviewBusy;

  const {
    budgetCardNetExpanded,
    displayedNetWorthAmount,
    hiddenAmountText,
    isSelectedNetTrendToday,
    netTotalForTrend,
    netTrendScrubbing,
    netWorthTrendScrubGesture,
    selectedNetTrend,
    selectedNetTrendChartPoint,
    setBudgetCardNetExpanded,
    setShowNetAmounts,
    showNetAmounts,
    totalAssetsAmount,
    totalLiabilitiesAbsAmount,
    trendChartGeometry,
    trendChartPlotWidthRef,
  } = useFinanceNetTrend({
    financeAccounts,
    financeTransactions,
    today,
    getDayKey,
    focusYmd: weekStripSelectedYmd,
  });

  const {
    accountIcon,
    budgetPeriodCountdownLabel,
    budgetPeriodStart,
    budgetSurplusAmount,
    budgetTotalAmount,
    budgetUiScopeShort,
    budgetUsedPercent,
    currentMonthKey,
    daysLeftIncludingToday,
    displayTxns,
    effectiveBaseBudget,
    financeAccountsSortedByBalance,
    formatCurrencyBalanceForAccount,
    historySections,
    lastMonthRemaining,
    monthlyBudgetExpense,
    monthlyBudgetIncome,
    monthlyExpenseText,
    monthlyIncomeText,
    monthlySurplusColor,
    monthlySurplusText,
    savingRateText,
    scheduledBudgetDeduction,
    scheduledWithholdingRemaining,
    todayBudgetExpenseTotal,
    todayDisplayTxns,
    todayExpenseTotal,
    todayIncomeTotal,
    ledgerTodayTitle,
    weekStripMarksByYmd,
  } = useFinanceScreenLists({
    financeAccounts,
    financeTransactions,
    todayTxns,
    sortedTransactions,
    pendingAutoLedgers,
    todayDayKey,
    weekStripSelectedYmd,
    visibleDayKeySet,
    getDayKey,
    calendarYesterdayYmd,
    weekdayCn,
    serverMonthly,
    budgetRefreshDay,
    monthBudgetSettings,
    scheduledExpenses,
    savingsGoalTargetDate,
    showNetAmounts,
    hiddenAmountText,
    formatCurrencyWithDecimals,
    danger,
    secondary,
    subtle,
    tertiary,
    text,
  });

  const isWeekStripToday = weekStripSelectedYmd === todayDayKey;
  const ledgerHasMoreHistoryDays = isWeekStripToday && hasMoreHistoryDays;
  const { dateLabel: headerDateLabel, weekdayLabel: headerWeekdayLabel } =
    formatPageDateParts(weekStripSelectedYmd);

  const {
    budgetAdjustAiHint,
    budgetAiAutoApplyEnabled,
    budgetAiSuggestLoading,
    budgetPreviewTotal,
    budgetRefreshDayDraft,
    closeBudgetAdjust,
    dailyBudgetAmount,
    handleBudgetAiSuggest,
    handleBudgetSliderChange,
    handleResetBudgetAdjust,
    handleSaveBudgetAdjust,
    handleToggleBudgetAiAutoApply,
    isBudgetAdjustVisible,
    isTodayBudgetOver,
    openBudgetAdjust,
    setBudgetRefreshDayDraft,
    todayAvailableAmount,
    todayBudgetDailyExplain,
    todayBudgetOverAmount,
    todayBudgetSurplusAmount,
    todayBudgetUsagePct,
  } = useFinanceBudgetAdjust({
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
    financeBootstrapReady: !initialFinanceLoadPending,
  });

  const todayAvailableRingPct =
    dailyBudgetAmount > 0
      ? Math.min(1, Math.max(0, todayAvailableAmount / dailyBudgetAmount))
      : 0;

  const refreshFinanceReminderLine = React.useCallback(async () => {
    try {
      const summary = await getFinanceReminderStatusSummary();
      setFinanceReminderLine(summary.kind === 'off' ? null : summary.line);
    } catch (e) {
      console.warn('加载财务提醒状态失败', e);
      setFinanceReminderLine(null);
    }
  }, [setFinanceReminderLine]);

  React.useEffect(() => {
    if (!financeTransactions.length) {
      setAnomalyHints([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const cats = await loadFinanceFlowCategoryRows({ cacheOnly: true }).catch(() => []);
        const categoryNameById = new Map(cats.map((c) => [c.id, c.name]));
        const hints = await loadFinanceAnomalyHints({
          transactions: financeTransactions,
          categoryNameById,
        });
        if (!cancelled) {
          setAnomalyHints(hints);
          setAnomalyHintDismissed(false);
        }
      } catch (e) {
        console.warn('加载财务异常提示失败', e);
        if (!cancelled) setAnomalyHints([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [financeTransactions, setAnomalyHintDismissed, setAnomalyHints]);

  useFocusEffect(
    React.useCallback(() => {
      scheduleRunScheduledFinanceExpenses('finance-tab-focus');
      void syncAllFinanceReminders().then(() => refreshFinanceReminderLine());
      // 从「定时支出」返回时重读，避免预扣栏仍用旧列表
      void loadScheduledFinanceExpenses().then(setScheduledExpenses);
    }, [refreshFinanceReminderLine, setScheduledExpenses]),
  );

  return {
    accountIcon,
    accountPickerTarget,
    activeCategories,
    activeFinanceFoldSheetTab,
    addModalVisible,
    albumConfirming,
    albumImageUri,
    albumMultiItems,
    albumScanError,
    albumScanPhase,
    albumScanResult,
    albumSplitLoading,
    amountDisplay,
    anomalyHintDismissed,
    anomalyHints,
    applyAlbumScanToForm,
    applySheetIncludeInBudget,
    atmosphereActive,
    atmosphereShellBg,
    atmosphereShellBorder,
    autoLedgerToastMessage,
    autoLedgerToastVisible,
    baseBottomAnim,
    bg,
    budgetAdjustAiHint,
    budgetAiAutoApplyEnabled,
    budgetAiSuggestLoading,
    budgetAmountColor,
    budgetAmountSoftColor,
    budgetCardNetExpanded,
    budgetFootColor,
    budgetLabelColor,
    budgetPeriodCountdownLabel,
    budgetPreviewTotal,
    budgetRefreshDayDraft,
    budgetRingTrackColor,
    budgetSurplusAmount,
    budgetTotalAmount,
    budgetTrackColor,
    budgetUiScopeShort,
    budgetUsedPercent,
    calendarTodayYmd,
    calendarYesterdayYmd,
    canSaveSentence,
    canSaveTransaction,
    cancelPendingAutoLedger,
    closeAddCategoryModal,
    closeBudgetAdjust,
    closeSheet,
    confirmAlbumAllMulti,
    confirmAlbumMultiItem,
    confirmAlbumScan,
    confirmDeleteCustomCategory,
    currentMonthKey,
    dailyBudgetAmount,
    danger,
    displayTxns,
    displayedNetWorthAmount,
    ff,
    ffFonts,
    financeAccounts,
    financeAccountsSortedByBalance,
    financeContentOpacity,
    financeDayBoundary,
    financeReminderLine,
    financeSkeletonMounted,
    financeSkeletonOpacity,
    foldAnimate,
    foldTransferLabel,
    formatCurrencyBalanceForAccount,
    formatCurrencyWithDecimals,
    handleAlbumSplitMulti,
    handleAmountKeyPress,
    handleBudgetAiSuggest,
    handleBudgetSliderChange,
    handleToggleBudgetAiAutoApply,
    handleDatePickerChange,
    handleDeleteFinanceTxn,
    handleMainScroll,
    handleOpenComposer,
    handlePickImage,
    handleResetBudgetAdjust,
    handleSaveBudgetAdjust,
    handleSaveTransaction,
    handleSelectAccount,
    handleSentenceLedgerPreview,
    handleTimePickerChange,
    handleTransferParseOneLiner,
    hasAccounts,
    hasMoreHistoryDays: ledgerHasMoreHistoryDays,
    headerDateLabel,
    headerWeekdayLabel,
    headerScrim,
    headerSubLabel,
    hiddenAmountText,
    historySections,
    isWeekStripToday,
    initialFinanceLoadPending,
    insets,
    isAccountPickerVisible,
    isBudgetAdjustVisible,
    isDark,
    isDatePickerVisible,
    isLoadingMoreDays,
    isParsingSentence,
    isPickingImage,
    isSavingCategory,
    isSavingTransaction,
    isSelectedNetTrendToday,
    isSentencePreviewBusy,
    isSheetVisible,
    isTimePickerVisible,
    isTodayBudgetHintVisible,
    isTodayBudgetOver,
    keypadRows,
    markPageDirty,
    monthBudgetSettings,
    monthlyBudgetExpense,
    monthlyExpenseText,
    monthlyIncomeText,
    monthlySurplusColor,
    monthlySurplusText,
    netTotalForTrend,
    netTrendScrubbing,
    netWorthTrendScrubGesture,
    newCategoryIcon,
    newCategoryName,
    openAddCategoryModal,
    openAlbumScanFlow,
    openBudgetAdjust,
    outlineStrong,
    outlineVariant,
    pendingAutoLedgers,
    primary,
    primaryMuted,
    refreshControl,
    reloadPage,
    resetAlbumScanState,
    router,
    saveNewCategory,
    savingRateText,
    scheduledBudgetDeduction,
    scheduledExpenses,
    scheduledWithholdingRemaining,
    scrollContentBottom,
    secondary,
    selectedAccount,
    selectedAccountId,
    selectedCategoryKey,
    selectedHappenedAt,
    selectedNetTrend,
    selectedNetTrendChartPoint,
    sentenceAiLine,
    sentenceFoldPills,
    setAccountPickerTarget,
    setAnomalyHintDismissed,
    setBudgetCardNetExpanded,
    setBudgetRefreshDayDraft,
    setIsAccountPickerVisible,
    setIsDatePickerVisible,
    setIsTimePickerVisible,
    setIsTodayBudgetHintVisible,
    setNewCategoryIcon,
    setNewCategoryName,
    setSavingsGoalTargetDate,
    setSelectedCategoryKey,
    setSelectedHappenedAt,
    setSheetImageUris,
    setSheetNote,
    setSheetSentence,
    setShowNetAmounts,
    setTransferAmountTarget,
    setTransferFromAccountId,
    setTransferOneLiner,
    setTransferToAccountId,
    sheetDateLabel,
    sheetImageUris,
    sheetIncludeInBudget,
    sheetKeyboardInset,
    sheetModalBodyMaxHeight,
    sheetModalMaxHeight,
    sheetNote,
    sheetSentence,
    sheetTimeLabel,
    showFinanceSkeleton,
    showNetAmounts,
    sourceBadges,
    subtle,
    surface,
    surfaceMuted,
    surfaceSubtle,
    swipeBg,
    switchFinanceFoldSheetTab,
    tertiary,
    text,
    today,
    todayAvailableAmount,
    todayAvailableRingPct,
    todayBudgetDailyExplain,
    todayBudgetExpenseTotal,
    todayBudgetOverAmount,
    todayBudgetSurplusAmount,
    todayBudgetUsagePct,
    todayDisplayTxns,
    todayExpenseTotal,
    todayIncomeTotal,
    ledgerTodayTitle,
    weekStripSelectedYmd,
    weekStripMarksByYmd,
    onWeekStripSelectDay,
    todayTxns,
    totalAssetsAmount,
    totalLiabilitiesAbsAmount,
    transferAmountTarget,
    transferFeeDisplay,
    transferFromAccount,
    transferFromAccountId,
    transferOneLiner,
    transferPairMeta,
    transferParseLoading,
    transferToAccount,
    transferToAccountId,
    trendChartGeometry,
    trendChartPlotWidthRef,
    weekdayCn,
  };
}

export type FinanceScreenModel = ReturnType<typeof useFinanceScreen>;
