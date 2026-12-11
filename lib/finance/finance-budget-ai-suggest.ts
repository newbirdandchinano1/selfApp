/**
 * 财务预算 AI 建议：拼脱敏摘要（不含当前草稿/已设基数）。
 */
import {
  getBudgetMonthKeyForDate,
  getNextBudgetPeriodStart,
  getPreviousBudgetPeriodStart,
  type MonthBudgetSetting,
} from '@/lib/finance/finance-monthly-budget';
import {
  sumScheduledExpensesInRange,
  type ScheduledFinanceExpense,
} from '@/lib/finance/finance-scheduled-expense';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import { isFinanceTransactionExcludedFromBudget } from '@/lib/repositories/finance/finance-transaction-extra';
import type { FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';

export type BuildFinanceBudgetSuggestSummaryInput = {
  budgetRefreshDay: number;
  budgetPeriodStart: Date;
  monthBudgetSettings: Record<string, MonthBudgetSetting>;
  financeTransactions: FinanceTransactionRow[];
  scheduledExpenses: ScheduledFinanceExpense[];
  categoryNames: Record<string, string>;
  monthlyBudgetExpense: number;
  monthlyBudgetIncome: number;
  scheduledBudgetDeduction: number;
};

/** 近 4 周期聚合摘要；不携带当前草稿/本周期已设基数，避免模型贴齐草稿。 */
export function buildFinanceBudgetSuggestSummary(
  input: BuildFinanceBudgetSuggestSummaryInput,
): string {
  const {
    budgetRefreshDay,
    budgetPeriodStart,
    monthBudgetSettings,
    financeTransactions,
    scheduledExpenses,
    categoryNames,
    monthlyBudgetExpense,
    monthlyBudgetIncome,
    scheduledBudgetDeduction,
  } = input;

  const periodLines: string[] = [];
  let cursorStart = budgetPeriodStart;
  for (let i = 0; i < 4; i += 1) {
    const start = cursorStart;
    const endEx = getNextBudgetPeriodStart(start, budgetRefreshDay);
    const monthKey = getBudgetMonthKeyForDate(start, budgetRefreshDay);
    const setting = monthBudgetSettings[monthKey];
    const periodTxns = financeTransactions.filter((txn) => {
      const happenedAt = parseStoredDatetime(txn.happened_at);
      return happenedAt >= start && happenedAt < endEx;
    });
    let income = 0;
    let expense = 0;
    const catMap = new Map<string, number>();
    for (const txn of periodTxns) {
      if (isFinanceTransactionExcludedFromBudget(txn.extra_data, txn.transaction_type)) continue;
      const amt = Math.abs(txn.amount);
      if (txn.transaction_type === 'income') income += amt;
      else if (txn.transaction_type === 'expense') {
        expense += amt;
        const label =
          (txn.flow_category_id && categoryNames[txn.flow_category_id]) ||
          txn.name?.trim() ||
          '未分类';
        catMap.set(label, (catMap.get(label) ?? 0) + amt);
      }
    }
    const topCats = [...catMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([n, v]) => `${n}¥${Math.round(v)}`)
      .join('、');
    const sched = sumScheduledExpensesInRange(scheduledExpenses, start, endEx);
    // 当前周期不写已设/草稿基数；往期可写历史已设基数作支出对照
    const basePart =
      i === 0
        ? '预算基数待定'
        : `预算基数${setting ? setting.baseAmount.toFixed(0) : '未设'}`;
    periodLines.push(
      `${i === 0 ? '当前' : `前${i}`}周期 ${monthKey}：${basePart}，收入¥${Math.round(income)}，支出¥${Math.round(expense)}，定时预扣¥${Math.round(sched)}${topCats ? `，分类Top ${topCats}` : ''}`,
    );
    cursorStart = getPreviousBudgetPeriodStart(start, budgetRefreshDay);
  }

  return [
    `预算刷新日：每月 ${budgetRefreshDay} 日`,
    `本周期已用支出：¥${monthlyBudgetExpense.toFixed(2)}`,
    `本周期预算收入：¥${monthlyBudgetIncome.toFixed(2)}`,
    `本周期定时预扣：¥${scheduledBudgetDeduction.toFixed(2)}`,
    ...periodLines,
    '请仅根据历史支出与定时预扣给出 suggested_base_amount；不要参考或贴齐任何当前草稿/已设基数。',
  ].join('\n');
}
