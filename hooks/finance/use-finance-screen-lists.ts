/**
 * 财务页顶区周期聚合 + 流水列表派生（2.B.6）：纯派生，无 JSX / 无写入。
 * 主 Hook（use-finance-screen）只接线本 Hook；预算调整吃本 Hook 数字。
 */
import type {
  FinanceTxnListItem as Txn,
  FinanceTxnMetaTag as TxnMetaTag,
} from '@/components/finance/finance-txn-item';
import {
  aggregateFinanceTransactions,
  readTransferLeg,
} from '@/hooks/finance/finance-account-aggregation';
import {
  sortFinanceAccountsForTopCards,
  resolveFinanceAccountIcon,
} from '@/hooks/finance/use-finance-net-trend';
import type { AutoLedgerPendingRow } from '@/lib/finance/auto-ledger-events';
import {
  budgetDaysLeftIncludingToday,
  DEFAULT_BUDGET_REFRESH_DAY,
  formatBudgetPeriodCountdownLabel,
  getBudgetMonthKeyForDate,
  getBudgetPeriodStartForDate,
  getNextBudgetPeriodStart,
  getPreviousBudgetPeriodStart,
  type MonthBudgetSetting,
} from '@/lib/finance/finance-monthly-budget';
import {
  collectPaidScheduledExpenseSlots,
  sumScheduledExpensesInRange,
  type ScheduledFinanceExpense,
} from '@/lib/finance/finance-scheduled-expense';
import { computeScheduledWithholdingRemaining } from '@/lib/finance/finance-scheduled-withholding';
import { formatYmd } from '@/lib/date';
import {
  financeLiabilityDebtMagnitude,
  isFinanceLiabilityAccount,
} from '@/lib/finance/finance-net-worth';
import { isFinanceTransactionExcludedFromBudget } from '@/lib/repositories/finance/finance-transaction-extra';
import type {
  FinanceAccountBalanceRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import { filterTransactionsForDay } from '@/hooks/finance/finance-ledger-reload';
import { logicalYmdToLocalDate } from '@/lib/tasks/tasks-logical-day';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  buildPendingAutoLedgerTxn,
  buildTxnAiInsightLine,
  buildTxnMetaTags,
} from '@/hooks/finance/finance-screen-helpers';
import type { FinanceWeekStripMarks } from '@/components/finance/finance-week-strip';

export type UseFinanceScreenListsDeps = {
  financeAccounts: FinanceAccountBalanceRow[];
  financeTransactions: FinanceTransactionRow[];
  todayTxns: FinanceTransactionRow[];
  sortedTransactions: FinanceTransactionRow[];
  pendingAutoLedgers: AutoLedgerPendingRow[];
  todayDayKey: string;
  /** 周条选中日；默认等于 todayDayKey */
  weekStripSelectedYmd: string;
  visibleDayKeySet: Set<string>;
  getDayKey: (date: Date) => string;
  calendarYesterdayYmd: string;
  weekdayCn: readonly string[];
  serverMonthly: { income: number; expense: number } | null;
  budgetRefreshDay: number;
  monthBudgetSettings: Record<string, MonthBudgetSetting>;
  scheduledExpenses: ScheduledFinanceExpense[];
  savingsGoalTargetDate: string | null;
  showNetAmounts: boolean;
  hiddenAmountText: string;
  formatCurrencyWithDecimals: (value: number) => string;
  danger: string;
  secondary: string;
  subtle: string;
  tertiary: string;
  text: string;
};

function parseAccountExtra(extraData: string | null | undefined): Record<string, unknown> | null {
  if (!extraData) return null;
  try {
    const raw = JSON.parse(extraData) as unknown;
    if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
  } catch {
    /* ignore */
  }
  return null;
}

/** 顶区周期聚合 + 今日/历史流水列表派生 */
export function useFinanceScreenLists(deps: UseFinanceScreenListsDeps) {
  const {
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
  } = deps;

  const isWeekStripToday = weekStripSelectedYmd === todayDayKey;
  /** 周条选中日：整页预算/月汇总/流水都按此日派生（非仅流水区） */
  const focusDate = React.useMemo(
    () => logicalYmdToLocalDate(weekStripSelectedYmd),
    [weekStripSelectedYmd],
  );

  const accountNameMap = React.useMemo(() => {
    return new Map(financeAccounts.map((account) => [account.id, account.name]));
  }, [financeAccounts]);
  const accountExtraMap = React.useMemo(() => {
    return new Map(
      financeAccounts.map((account) => [account.id, parseAccountExtra(account.extra_data)]),
    );
  }, [financeAccounts]);
  const accountSignRuleMap = React.useMemo(() => {
    return new Map(financeAccounts.map((account) => [account.id, account.sign_rule]));
  }, [financeAccounts]);

  const getTxnDisplayAmount = React.useCallback((txn: FinanceTransactionRow) => {
    const absAmount = Math.abs(txn.amount);
    if (txn.transaction_type === 'income') return absAmount;
    if (txn.transaction_type === 'expense') return -absAmount;
    if (txn.transaction_type === 'transfer') {
      const leg = readTransferLeg(txn.extra_data);
      if (leg === 'out') return -absAmount;
      if (leg === 'in') return absAmount;
      return 0;
    }
    return txn.amount;
  }, []);

  const focusedDayRows = React.useMemo(
    () =>
      isWeekStripToday
        ? todayTxns
        : filterTransactionsForDay(financeTransactions, weekStripSelectedYmd, getDayKey),
    [financeTransactions, getDayKey, isWeekStripToday, todayTxns, weekStripSelectedYmd],
  );

  const todayBudgetExpenseTotal = React.useMemo(
    () =>
      focusedDayRows.reduce((sum, txn) => {
        if (txn.transaction_type !== 'expense') return sum;
        if (isFinanceTransactionExcludedFromBudget(txn.extra_data, txn.transaction_type)) return sum;
        return sum + Math.abs(txn.amount);
      }, 0),
    [focusedDayRows],
  );

  const mapTxnToListItem = React.useCallback(
    (txn: FinanceTransactionRow, dayKey: string): Txn => {
      const happenedAt = parseStoredDatetime(txn.happened_at);
      const hour = Number.isNaN(happenedAt.getTime())
        ? '00'
        : String(happenedAt.getHours()).padStart(2, '0');
      const minute = Number.isNaN(happenedAt.getTime())
        ? '00'
        : String(happenedAt.getMinutes()).padStart(2, '0');
      const accountLabel = accountNameMap.get(txn.account_id) ?? '未知账户';

      const displayAmount = getTxnDisplayAmount(txn);
      const isTransfer = txn.transaction_type === 'transfer';
      const isIncome = !isTransfer && txn.transaction_type === 'income';
      const isExpense = !isTransfer && txn.transaction_type === 'expense';
      const typeLabel = isTransfer ? '转账' : isIncome ? '收入' : '支出';
      const typeTone: TxnMetaTag['tone'] = isTransfer
        ? 'transfer'
        : isIncome
          ? 'income'
          : 'expense';
      const icon: keyof typeof MaterialIcons.glyphMap = isTransfer
        ? 'sync-alt'
        : isIncome
          ? 'savings'
          : isExpense
            ? 'shopping-bag'
            : 'sync-alt';
      const iconColor = isTransfer ? subtle : isIncome ? secondary : isExpense ? tertiary : subtle;
      const amountColor = isTransfer ? text : isIncome ? secondary : isExpense ? danger : text;
      const amountPrefix = displayAmount > 0 ? '+' : displayAmount < 0 ? '-' : '';

      const aiLine = buildTxnAiInsightLine(txn);

      return {
        id: txn.id,
        dayKey,
        icon,
        iconColor,
        title: txn.name?.trim() || '交易',
        tags: buildTxnMetaTags({
          time: `${hour}:${minute}`,
          typeLabel,
          accountLabel,
          tone: typeTone,
        }),
        amount: `${amountPrefix}${formatCurrencyWithDecimals(Math.abs(displayAmount))}`,
        amountColor,
        insight: aiLine.text,
        insightIsAiBody: aiLine.isAiBody,
        insightPendingAi: aiLine.pendingAi,
      };
    },
    [
      accountNameMap,
      danger,
      formatCurrencyWithDecimals,
      getTxnDisplayAmount,
      secondary,
      subtle,
      tertiary,
      text,
    ],
  );

  const todayDisplayTxnsBase = React.useMemo<Txn[]>(() => {
    const pendingRows = pendingAutoLedgers.map((row) =>
      buildPendingAutoLedgerTxn(row, todayDayKey, subtle),
    );
    const savedRows = todayTxns
      .slice()
      .sort((a, b) => {
        const u = compareDatetimeDesc(a.updated_at, b.updated_at);
        if (u !== 0) return u;
        return compareDatetimeDesc(a.happened_at, b.happened_at);
      })
      .map((txn) => mapTxnToListItem(txn, todayDayKey));
    return [...pendingRows, ...savedRows];
  }, [mapTxnToListItem, pendingAutoLedgers, subtle, todayDayKey, todayTxns]);

  const historySectionsBase = React.useMemo(() => {
    const yesterdayDayKey = calendarYesterdayYmd;
    const weekdayCnLocal = weekdayCn;

    const sectionMap = new Map<
      string,
      {
        dayKey: string;
        date: Date;
        label: string;
        income: number;
        expense: number;
        items: Txn[];
      }
    >();

    const upsert = (dayKey: string) => {
      const existing = sectionMap.get(dayKey);
      if (existing) return existing;
      const date = logicalYmdToLocalDate(dayKey);
      const isYesterday = dayKey === yesterdayDayKey;
      const label = isYesterday
        ? '昨天'
        : `${date.getMonth() + 1}月${date.getDate()}日 ${weekdayCnLocal[date.getDay()]}`;
      const created = { dayKey, date, label, income: 0, expense: 0, items: [] as Txn[] };
      sectionMap.set(dayKey, created);
      return created;
    };

    sortedTransactions.forEach((txn) => {
      const happenedAt = parseStoredDatetime(txn.happened_at);
      if (Number.isNaN(happenedAt.getTime())) return;
      const dayKey = getDayKey(happenedAt);
      if (dayKey === todayDayKey) return;
      if (!visibleDayKeySet.has(dayKey)) return;

      const section = upsert(dayKey);
      if (txn.transaction_type === 'income') section.income += Math.abs(txn.amount);
      if (txn.transaction_type === 'expense') section.expense += Math.abs(txn.amount);

      section.items.push(mapTxnToListItem(txn, dayKey));
    });

    // 保持分组顺序：按日期从近到远（和 sortedTransactions 一致）
    return Array.from(sectionMap.values()).sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [
    getDayKey,
    mapTxnToListItem,
    sortedTransactions,
    todayDayKey,
    visibleDayKeySet,
    calendarYesterdayYmd,
    weekdayCn,
  ]);

  const todayDisplayTxns = React.useMemo<Txn[]>(() => {
    if (isWeekStripToday) return todayDisplayTxnsBase;
    return focusedDayRows
      .slice()
      .sort((a, b) => {
        const u = compareDatetimeDesc(a.updated_at, b.updated_at);
        if (u !== 0) return u;
        return compareDatetimeDesc(a.happened_at, b.happened_at);
      })
      .map((txn) => mapTxnToListItem(txn, weekStripSelectedYmd));
  }, [
    focusedDayRows,
    isWeekStripToday,
    mapTxnToListItem,
    todayDisplayTxnsBase,
    weekStripSelectedYmd,
  ]);

  const historySections = React.useMemo(
    () => (isWeekStripToday ? historySectionsBase : []),
    [historySectionsBase, isWeekStripToday],
  );

  const todayExpenseTotal = React.useMemo(
    () =>
      focusedDayRows.reduce((sum, txn) => {
        if (txn.transaction_type !== 'expense') return sum;
        return sum + Math.abs(txn.amount);
      }, 0),
    [focusedDayRows],
  );

  const todayIncomeTotal = React.useMemo(
    () =>
      focusedDayRows.reduce((sum, txn) => {
        if (txn.transaction_type !== 'income') return sum;
        return sum + Math.abs(txn.amount);
      }, 0),
    [focusedDayRows],
  );

  const ledgerTodayTitle = React.useMemo(() => {
    const date = logicalYmdToLocalDate(weekStripSelectedYmd);
    const md = `${date.getMonth() + 1}月${date.getDate()}日`;
    if (isWeekStripToday) return `${md} · 今日`;
    if (weekStripSelectedYmd === calendarYesterdayYmd) return `${md} · 昨天`;
    return `${md} · ${weekdayCn[date.getDay()] ?? ''}`;
  }, [calendarYesterdayYmd, isWeekStripToday, weekStripSelectedYmd, weekdayCn]);

  const weekStripMarksByYmd = React.useMemo(() => {
    const map = new Map<string, FinanceWeekStripMarks>();
    for (const txn of financeTransactions) {
      const happenedAt = parseStoredDatetime(txn.happened_at);
      if (Number.isNaN(happenedAt.getTime())) continue;
      const dayKey = getDayKey(happenedAt);
      const prev = map.get(dayKey) ?? {};
      if (txn.transaction_type === 'expense') prev.expense = true;
      if (txn.transaction_type === 'income') prev.income = true;
      if (txn.transaction_type === 'transfer') {
        // 转账也算有流水，用支出点占位以免空白
        if (!prev.expense && !prev.income) prev.expense = true;
      }
      map.set(dayKey, prev);
    }
    return map;
  }, [financeTransactions, getDayKey]);

  const displayTxns = React.useMemo<Txn[]>(() => {
    return sortedTransactions
      .filter((txn) => {
        const happenedAt = parseStoredDatetime(txn.happened_at);
        if (Number.isNaN(happenedAt.getTime())) return false;
        if (getDayKey(happenedAt) === todayDayKey) return false;
        return visibleDayKeySet.has(getDayKey(happenedAt));
      })
      .map((txn) => {
        const happenedAt = parseStoredDatetime(txn.happened_at);
        const hour = Number.isNaN(happenedAt.getTime())
          ? '00'
          : String(happenedAt.getHours()).padStart(2, '0');
        const minute = Number.isNaN(happenedAt.getTime())
          ? '00'
          : String(happenedAt.getMinutes()).padStart(2, '0');
        const accountLabel = accountNameMap.get(txn.account_id) ?? '未知账户';

        const displayAmount = getTxnDisplayAmount(txn);
        const isTransfer = txn.transaction_type === 'transfer';
        const isIncome = !isTransfer && txn.transaction_type === 'income';
        const isExpense = !isTransfer && txn.transaction_type === 'expense';
        const typeLabel = isTransfer ? '转账' : isIncome ? '收入' : '支出';
        const typeTone: TxnMetaTag['tone'] = isTransfer
          ? 'transfer'
          : isIncome
            ? 'income'
            : 'expense';
        const icon: keyof typeof MaterialIcons.glyphMap = isTransfer
          ? 'sync-alt'
          : isIncome
            ? 'savings'
            : isExpense
              ? 'shopping-bag'
              : 'sync-alt';
        const iconColor = isTransfer ? subtle : isIncome ? secondary : isExpense ? tertiary : subtle;
        const amountColor = isTransfer ? text : isIncome ? secondary : isExpense ? danger : text;
        const amountPrefix = displayAmount > 0 ? '+' : displayAmount < 0 ? '-' : '';

        const aiLine = buildTxnAiInsightLine(txn);

        return {
          id: txn.id,
          dayKey: getDayKey(happenedAt),
          icon,
          iconColor,
          title: txn.name?.trim() || '交易',
          tags: buildTxnMetaTags({
            time: `${hour}:${minute}`,
            typeLabel,
            accountLabel,
            tone: typeTone,
          }),
          amount: `${amountPrefix}${formatCurrencyWithDecimals(Math.abs(displayAmount))}`,
          amountColor,
          insight: aiLine.text,
          insightIsAiBody: aiLine.isAiBody,
          insightPendingAi: aiLine.pendingAi,
        };
      });
  }, [
    accountNameMap,
    formatCurrencyWithDecimals,
    getDayKey,
    getTxnDisplayAmount,
    danger,
    secondary,
    sortedTransactions,
    subtle,
    tertiary,
    text,
    todayDayKey,
    visibleDayKeySet,
  ]);

  const monthStartYmd = formatYmd(new Date(focusDate.getFullYear(), focusDate.getMonth(), 1));
  /** 月汇总截到选中日（含），切日时顶区数字跟着变 */
  const monthAggEndYmd = weekStripSelectedYmd;
  const localMonthlyAgg = React.useMemo(
    () =>
      aggregateFinanceTransactions(financeTransactions, {
        start: monthStartYmd,
        end: monthAggEndYmd,
      }),
    [financeTransactions, monthAggEndYmd, monthStartYmd],
  );
  // 服务端月汇总仅对齐「今天」；切到别的日用本地按选中月截至该日聚合
  const monthlyIncome = isWeekStripToday
    ? (serverMonthly?.income ?? localMonthlyAgg.income)
    : localMonthlyAgg.income;
  const monthlyExpense = isWeekStripToday
    ? (serverMonthly?.expense ?? localMonthlyAgg.expense)
    : localMonthlyAgg.expense;

  const budgetPeriodStart = getBudgetPeriodStartForDate(focusDate, budgetRefreshDay);
  const budgetPeriodEndExclusive = getNextBudgetPeriodStart(budgetPeriodStart, budgetRefreshDay);
  const budgetPeriodTransactions = React.useMemo(() => {
    return financeTransactions.filter((txn) => {
      const happenedAt = parseStoredDatetime(txn.happened_at);
      if (Number.isNaN(happenedAt.getTime())) return false;
      if (happenedAt < budgetPeriodStart || happenedAt >= budgetPeriodEndExclusive) return false;
      // 截至选中日（含），历史日看到的是「当时」周期进度
      return getDayKey(happenedAt) <= weekStripSelectedYmd;
    });
  }, [
    financeTransactions,
    budgetPeriodStart,
    budgetPeriodEndExclusive,
    getDayKey,
    weekStripSelectedYmd,
  ]);

  const monthlyBudgetExpense = React.useMemo(
    () =>
      budgetPeriodTransactions.reduce((sum, txn) => {
        if (txn.transaction_type !== 'expense') return sum;
        if (isFinanceTransactionExcludedFromBudget(txn.extra_data, txn.transaction_type)) return sum;
        return sum + Math.abs(txn.amount);
      }, 0),
    [budgetPeriodTransactions],
  );

  const monthlyBudgetIncome = React.useMemo(
    () =>
      budgetPeriodTransactions.reduce((sum, txn) => {
        if (txn.transaction_type !== 'income') return sum;
        if (isFinanceTransactionExcludedFromBudget(txn.extra_data, txn.transaction_type)) return sum;
        return sum + Math.abs(txn.amount);
      }, 0),
    [budgetPeriodTransactions],
  );

  /** 本预算周期定时支出预扣合计（整周期，用于预算总额扣减；与 exclude_from_budget 配套）。 */
  const scheduledBudgetDeduction = React.useMemo(
    () =>
      sumScheduledExpensesInRange(scheduledExpenses, budgetPeriodStart, budgetPeriodEndExclusive),
    [scheduledExpenses, budgetPeriodStart, budgetPeriodEndExclusive],
  );

  const paidScheduledExpenseSlots = React.useMemo(
    () => collectPaidScheduledExpenseSlots(financeTransactions),
    [financeTransactions],
  );

  /**
   * 定时预扣展示 / 预期存款抬高：共用同一口径（见 computeScheduledWithholdingRemaining）。
   * 预算总额仍用整周期 `scheduledBudgetDeduction`。
   */
  const scheduledWithholdingRemaining = React.useMemo(
    () =>
      computeScheduledWithholdingRemaining({
        items: scheduledExpenses,
        today: focusDate,
        budgetPeriodEndExclusive,
        savingsGoalTargetDate,
        now: isWeekStripToday ? new Date() : focusDate,
        paidSlots: paidScheduledExpenseSlots,
      }),
    [
      scheduledExpenses,
      focusDate,
      isWeekStripToday,
      budgetPeriodEndExclusive,
      savingsGoalTargetDate,
      paidScheduledExpenseSlots,
      financeTransactions,
    ],
  );

  const monthlySurplus = monthlyIncome - monthlyExpense;
  const savingsRate = monthlyIncome > 0 ? (monthlySurplus / monthlyIncome) * 100 : 0;

  const prevBudgetPeriodStart = getPreviousBudgetPeriodStart(budgetPeriodStart, budgetRefreshDay);
  const prevBudgetPeriodEndExclusive = budgetPeriodStart;
  const prevBudgetPeriodTransactions = React.useMemo(() => {
    return financeTransactions.filter((txn) => {
      const happenedAt = parseStoredDatetime(txn.happened_at);
      return happenedAt >= prevBudgetPeriodStart && happenedAt < prevBudgetPeriodEndExclusive;
    });
  }, [financeTransactions, prevBudgetPeriodStart, prevBudgetPeriodEndExclusive]);
  const prevBudgetPeriodIncome = React.useMemo(
    () =>
      prevBudgetPeriodTransactions.reduce((sum, txn) => {
        if (txn.transaction_type !== 'income') return sum;
        return sum + Math.abs(txn.amount);
      }, 0),
    [prevBudgetPeriodTransactions],
  );
  const prevBudgetPeriodExpense = React.useMemo(
    () =>
      prevBudgetPeriodTransactions.reduce((sum, txn) => {
        if (txn.transaction_type !== 'expense') return sum;
        return sum + Math.abs(txn.amount);
      }, 0),
    [prevBudgetPeriodTransactions],
  );
  const lastMonthRemaining = Math.max(0, prevBudgetPeriodIncome - prevBudgetPeriodExpense);

  const monthlyIncomeText = showNetAmounts
    ? formatCurrencyWithDecimals(monthlyIncome)
    : hiddenAmountText;
  const monthlyExpenseText = showNetAmounts
    ? formatCurrencyWithDecimals(monthlyExpense)
    : hiddenAmountText;
  const monthlySurplusText = showNetAmounts
    ? formatCurrencyWithDecimals(monthlySurplus)
    : hiddenAmountText;
  const monthlySurplusColor = monthlySurplus > 0 ? secondary : monthlySurplus < 0 ? danger : text;
  const savingRateText = showNetAmounts ? `${savingsRate.toFixed(1)}%` : '--';

  const daysLeftIncludingToday = budgetDaysLeftIncludingToday(focusDate, budgetPeriodEndExclusive);
  const budgetPeriodCountdownLabel = formatBudgetPeriodCountdownLabel(daysLeftIncludingToday);
  const currentMonthKey = getBudgetMonthKeyForDate(focusDate, budgetRefreshDay);
  const persistedBudgetSetting = monthBudgetSettings[currentMonthKey];
  const effectiveBaseBudget =
    currentMonthKey in monthBudgetSettings ? monthBudgetSettings[currentMonthKey]!.baseAmount : 0;
  const includeLastBalanceEffective = persistedBudgetSetting?.includeLastBalance ?? false;
  const grossBudgetAmount = includeLastBalanceEffective
    ? effectiveBaseBudget + lastMonthRemaining
    : effectiveBaseBudget;
  const budgetTotalAmount = Math.max(
    0,
    grossBudgetAmount - scheduledBudgetDeduction + monthlyBudgetIncome,
  );
  /**
   * 页面主展示始终按「预算总额 - 已用」实时计算，避免预算结余被手动草稿值或旧的覆盖值锁死。
   */
  const budgetSurplusAmount = budgetTotalAmount - monthlyBudgetExpense;
  const budgetUsedPercentRaw =
    budgetTotalAmount > 0 ? (monthlyBudgetExpense / budgetTotalAmount) * 100 : 0;
  const budgetUsedPercent = Math.min(100, Math.max(0, budgetUsedPercentRaw));

  const budgetUiNaturalMonth = budgetRefreshDay === DEFAULT_BUDGET_REFRESH_DAY;
  const budgetUiScopeShort = budgetUiNaturalMonth ? '本月' : '本周期';

  const formatCurrencyBalance = React.useCallback(
    (value: number) => {
      if (!showNetAmounts) return hiddenAmountText;
      const prefix = value < 0 ? '-¥' : '¥';
      return `${prefix}${Math.abs(value).toLocaleString('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    },
    [hiddenAmountText, showNetAmounts],
  );

  /** 列表展示：资产类余额不低于 0，负债类展示债务额度（兼容正负账本余额） */
  const formatCurrencyBalanceForAccount = React.useCallback(
    (acc: FinanceAccountBalanceRow) => {
      if (!showNetAmounts) return hiddenAmountText;
      if (isFinanceLiabilityAccount(acc)) {
        return formatCurrencyBalance(-financeLiabilityDebtMagnitude(acc.balance));
      }
      const v = Math.max(0, acc.balance ?? 0);
      return formatCurrencyBalance(v);
    },
    [formatCurrencyBalance, hiddenAmountText, showNetAmounts],
  );

  const financeAccountsSortedByBalance = React.useMemo(
    () => sortFinanceAccountsForTopCards(financeAccounts),
    [financeAccounts],
  );

  const accountIcon = React.useCallback(
    (account: FinanceAccountBalanceRow): keyof typeof MaterialIcons.glyphMap => {
      return resolveFinanceAccountIcon(account, accountExtraMap.get(account.id) ?? null);
    },
    [accountExtraMap],
  );

  const enabledScheduledCount = React.useMemo(
    () => scheduledExpenses.filter((item) => item.enabled).length,
    [scheduledExpenses],
  );

  return {
    accountIcon,
    accountNameMap,
    accountSignRuleMap,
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
    enabledScheduledCount,
    financeAccountsSortedByBalance,
    formatCurrencyBalance,
    formatCurrencyBalanceForAccount,
    getTxnDisplayAmount,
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
  };
}
