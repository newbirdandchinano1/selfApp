import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  addDaysToYmd,
  buildScheduledExpenseSlotKey,
  collectPaidScheduledExpenseSlots,
  compareYmd,
  isScheduledExpenseSlotPaid,
  isScheduledFinanceExpenseActive,
  isScheduledFinanceExpenseDueOnDay,
  loadScheduledFinanceExpenses,
  registerScheduledExpenseSlotKeys,
  scheduledExpenseHappenedAtIso,
  type ScheduledFinanceExpense,
  ymdFromIso,
} from '@/lib/finance/finance-scheduled-expense';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import {
  budgetExtraPatchForTransaction,
  FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_AUTO,
  FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_ID,
  FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_SLOT,
} from '@/lib/repositories/finance/finance-transaction-extra';
import {
  createFinanceTransaction,
  financeSignedAmountForSave,
  getFinanceAccountsWithBalance,
  validateFinanceTransactionBeforeSave,
} from '@/lib/repositories/finance/finance';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import { getLogicalLocalYmd, resolveDayBoundaryForPage } from '@/lib/tasks/tasks-logical-day';

const BACKFILL_DAYS = 14;

let runnerChain: Promise<void> = Promise.resolve();

function resolveCatchUpStartYmd(item: ScheduledFinanceExpense, todayYmd: string): string {
  const createdYmd = ymdFromIso(item.createdAt);
  const backfillStart = addDaysToYmd(todayYmd, -BACKFILL_DAYS) ?? todayYmd;
  if (!createdYmd) return backfillStart;
  return compareYmd(createdYmd, backfillStart) >= 0 ? createdYmd : backfillStart;
}

function isScheduledTimeReached(ymd: string, hour: number, minute: number, now: Date): boolean {
  const happenedAt = scheduledExpenseHappenedAtIso(ymd, hour, minute, 0);
  const happenedMs = parseStoredDatetime(happenedAt).getTime();
  if (!Number.isFinite(happenedMs)) return true;
  return now.getTime() >= happenedMs;
}

async function createScheduledExpenseTransaction(input: {
  item: ScheduledFinanceExpense;
  account: FinanceAccountBalanceRow;
  ymd: string;
  slotIndex: number;
}): Promise<boolean> {
  const { item, account, ymd, slotIndex } = input;
  if (!(await isScheduledFinanceExpenseActive(item.id))) return false;
  const amountAbs = item.amount;
  const signedAmount = financeSignedAmountForSave(account.sign_rule, account.account_type, amountAbs);
  const extraData = JSON.stringify({
    [FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_AUTO]: true,
    [FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_ID]: item.id,
    [FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_SLOT]: buildScheduledExpenseSlotKey(item.id, ymd, slotIndex),
    category_key: item.categoryKey ?? null,
    category_label: item.categoryLabel ?? null,
    // includeInBudget=true 表示预扣预算：自动记账不再计入「已用」；false 则按普通支出计入已用。
    ...budgetExtraPatchForTransaction('expense', !item.includeInBudget),
  });

  const boundsErr = await validateFinanceTransactionBeforeSave({
    accountId: account.id,
    transactionType: 'expense',
    amount: signedAmount,
    extraData,
    accountName: account.name,
    uiLedgerBalance: account.balance,
  });
  if (boundsErr) {
    if (__DEV__) console.warn('[scheduled-expense] skip due to balance', item.name, boundsErr);
    return false;
  }

  await createFinanceTransaction(
    {
      id: makeTimestampEntityId('ft_', 8),
      name: item.name,
      happened_at: scheduledExpenseHappenedAtIso(ymd, item.hour, item.minute, slotIndex),
      account_id: account.id,
      transaction_type: 'expense',
      flow_category_id: item.flowCategoryId ?? null,
      amount: signedAmount,
      note: '定时支出自动记账',
      extra_data: extraData,
    },
    { skipBalanceRecheck: true },
  );
  return true;
}

export type RunScheduledFinanceExpensesResult = {
  createdCount: number;
  skippedCount: number;
};

export async function runScheduledFinanceExpenses(opts?: {
  /** 覆盖「今天」YMD；默认按财务页有效日界计算 */
  logicalTodayYmd?: string;
  now?: Date;
}): Promise<RunScheduledFinanceExpensesResult> {
  const now = opts?.now ?? new Date();
  const boundary = await resolveDayBoundaryForPage('finance');
  const todayYmd = opts?.logicalTodayYmd ?? getLogicalLocalYmd(now, boundary);

  const [items, accounts] = await Promise.all([loadScheduledFinanceExpenses(), getFinanceAccountsWithBalance()]);
  if (!items.length) return { createdCount: 0, skippedCount: 0 };

  const { getFinanceTransactions } = await import('@/lib/repositories/finance/finance');
  const transactions = await getFinanceTransactions();
  const existingSlots = collectPaidScheduledExpenseSlots(transactions);
  const accountById = new Map(accounts.map((a) => [a.id, a]));

  let createdCount = 0;
  let skippedCount = 0;

  for (const item of items) {
    if (!item.enabled) continue;
    const account = accountById.get(item.accountId);
    if (!account) {
      skippedCount += 1;
      continue;
    }

    const startYmd = resolveCatchUpStartYmd(item, todayYmd);
    let cursor = startYmd;
    while (cursor && compareYmd(cursor, todayYmd) <= 0) {
      if (!(await isScheduledFinanceExpenseActive(item.id))) break;
      if (isScheduledFinanceExpenseDueOnDay(item, cursor)) {
        const isToday = cursor === todayYmd;
        if (!isToday || isScheduledTimeReached(cursor, item.hour, item.minute, now)) {
          for (let slot = 0; slot < item.timesPerDay; slot += 1) {
            if (isScheduledExpenseSlotPaid(existingSlots, item.id, cursor, slot)) continue;
            const ok = await createScheduledExpenseTransaction({ item, account, ymd: cursor, slotIndex: slot });
            if (ok) {
              registerScheduledExpenseSlotKeys(
                existingSlots,
                buildScheduledExpenseSlotKey(item.id, cursor, slot),
                item.id,
              );
              createdCount += 1;
            } else {
              skippedCount += 1;
            }
          }
        }
      }
      const next = addDaysToYmd(cursor, 1);
      if (!next || next === cursor) break;
      cursor = next;
    }
  }

  return { createdCount, skippedCount };
}

export function scheduleRunScheduledFinanceExpenses(reason: string): void {
  const task = runnerChain.then(async () => {
    try {
      // 回前台自动入账：静默推送，勿弹「正在同步数据…」全屏蒙层
      const { withSuppressedApiWriteOverlay } = await import('@/lib/api-loading-tracker');
      const result = await withSuppressedApiWriteOverlay(() => runScheduledFinanceExpenses());
      if (__DEV__ && (result.createdCount > 0 || result.skippedCount > 0)) {
        console.log('[scheduled-expense]', reason, result);
      }
      // 入账后重排应记提醒（已入账日应跳过）
      try {
        const { syncFinanceScheduledExpenseReminders } = await import(
          '@/lib/finance/finance-reminder-notifications'
        );
        await syncFinanceScheduledExpenseReminders();
      } catch (e) {
        if (__DEV__) console.warn('[scheduled-expense] reminder resync failed', e);
      }
    } catch (e) {
      if (__DEV__) console.warn('[scheduled-expense] run failed', reason, e);
    }
  });
  runnerChain = task.catch(() => {});
  void task;
}
