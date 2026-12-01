/**
 * scheduled-expenses 业务 Hook（2.G.5）：无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  isAutoScheduledTxn,
  PAGE_API_KEY,
} from '@/hooks/finance/scheduled-expenses-derived';
import {
  acknowledgeScheduledExpenseInbox,
  loadFinanceCatalogForScheduledExpenses,
  loadFinanceTransactionsForScheduledExpenses,
} from '@/hooks/finance/scheduled-expenses-entity-writes';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { ymdFromDatetime } from '@/lib/api-mysql-datetime';
import {
  deleteScheduledFinanceExpense,
  estimateScheduledExpenseAmountInRange,
  loadScheduledFinanceExpenses,
  sumScheduledExpensesInRange,
  upsertScheduledFinanceExpense,
  type ScheduledFinanceExpense,
} from '@/lib/finance/finance-scheduled-expense';
import { scheduleRunScheduledFinanceExpenses } from '@/lib/finance/finance-scheduled-expense-runner';
import type {
  FinanceAccountBalanceRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ScheduledExpensesScreenModel = Record<string, any>;

export function useScheduledExpensesScreen(): ScheduledExpensesScreenModel {
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ff, isDark, fonts: ffFonts } = useFinanceFoldTheme();
  const { animate: foldAnimate, motionReady } = useFoldMotionGate();

  const bg = ff.paper;
  const card = isDark ? ff.paper2 : ff.card;
  const paper2 = isDark ? ff.cardSoft : ff.paper2;
  const text = ff.ink;
  const subtle = ff.muted;
  const faint = ff.faint;
  const line = ff.line;
  const pine = ff.pine;
  const headerScrim = isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';

  const [items, setItems] = React.useState<ScheduledFinanceExpense[]>([]);
  const [accounts, setAccounts] = React.useState<FinanceAccountBalanceRow[]>([]);
  const [transactions, setTransactions] = React.useState<FinanceTransactionRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [entranceReady, setEntranceReady] = React.useState(false);
  const [nextFlash, setNextFlash] = React.useState<Record<string, number>>({});

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        try {
          const [catalog, rows, txns] = await Promise.all([
            loadFinanceCatalogForScheduledExpenses({ serverFallback: true }),
            loadScheduledFinanceExpenses(),
            loadFinanceTransactionsForScheduledExpenses({ cacheOnly: !forceRefresh }),
          ]);
          setItems(rows);
          setAccounts(catalog.accounts);
          setTransactions(txns);
        } catch (e) {
          console.warn('Failed to load scheduled expenses:', e);
        } finally {
          setLoading(false);
        }
      }, forceRefresh);
    },
    [wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    React.useCallback(() => {
      void acknowledgeScheduledExpenseInbox({ anchors: ['scheduled-expense'] });
      scheduleRunScheduledFinanceExpenses('scheduled-expenses-focus');
      void reload();
    }, [reload]),
  );

  React.useEffect(() => {
    if (loading || !motionReady) return;
    setEntranceReady(true);
  }, [loading, motionReady]);

  const motionOn = foldAnimate && entranceReady && !loading;
  const accountNameById = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts],
  );

  const enabledCount = React.useMemo(() => items.filter((i) => i.enabled).length, [items]);

  const monthRange = React.useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return { start, end };
  }, []);

  const monthlyFixedTotal = React.useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum +
          estimateScheduledExpenseAmountInRange(item, monthRange.start, monthRange.end, {
            onlyIncludeInBudget: false,
          }),
        0,
      ),
    [items, monthRange.end, monthRange.start],
  );

  const budgetWithheld = React.useMemo(
    () => sumScheduledExpensesInRange(items, monthRange.start, monthRange.end),
    [items, monthRange.end, monthRange.start],
  );

  const budgetItemCount = React.useMemo(
    () => items.filter((i) => i.enabled && i.includeInBudget).length,
    [items],
  );

  const monthTriggered = React.useMemo(() => {
    const startYmd = `${monthRange.start.getFullYear()}-${String(monthRange.start.getMonth() + 1).padStart(2, '0')}-01`;
    const endExclusive = monthRange.end;
    const endYmd = `${endExclusive.getFullYear()}-${String(endExclusive.getMonth() + 1).padStart(2, '0')}-${String(endExclusive.getDate()).padStart(2, '0')}`;
    return transactions
      .filter((t) => {
        if (!isAutoScheduledTxn(t)) return false;
        const ymd = ymdFromDatetime(t.happened_at);
        if (!ymd) return false;
        return ymd >= startYmd && ymd < endYmd;
      })
      .sort((a, b) => (a.happened_at < b.happened_at ? 1 : -1))
      .slice(0, 6);
  }, [monthRange.end, monthRange.start, transactions]);

  const handleToggle = React.useCallback(
    async (item: ScheduledFinanceExpense, enabled: boolean) => {
      try {
        await upsertScheduledFinanceExpense({ ...item, enabled });
        setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, enabled } : row)));
        setNextFlash((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
        if (enabled) scheduleRunScheduledFinanceExpenses('toggle-on');
        try {
          const { syncFinanceScheduledExpenseReminders } = await import(
            '@/lib/finance/finance-reminder-notifications'
          );
          await syncFinanceScheduledExpenseReminders();
        } catch {
          /* ignore */
        }
      } catch (e) {
        toast.error(toUserMessage(e, '保存失败，请稍后重试'));
      }
    },
    [],
  );

  const handleDelete = React.useCallback((item: ScheduledFinanceExpense) => {
    Alert.alert('删除定时支出', `确定删除「${item.name}」？已自动记下的流水不会删除。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteScheduledFinanceExpense(item.id);
              setItems((prev) => prev.filter((row) => row.id !== item.id));
              try {
                const { syncFinanceScheduledExpenseReminders } = await import(
                  '@/lib/finance/finance-reminder-notifications'
                );
                await syncFinanceScheduledExpenseReminders();
              } catch {
                /* ignore */
              }
              toast.success('已删除该定时支出');
            } catch (e) {
              toast.error(toUserMessage(e, '删除失败，请稍后重试'));
            }
          })();
        },
      },
    ]);
  }, []);

  const openAdd = React.useCallback(
    (template?: string) => {
      if (template) {
        router.push({ pathname: '/add-scheduled-expense', params: { template } });
        return;
      }
      router.push('/add-scheduled-expense');
    },
    [router],
  );

  const headerSub =
    items.length === 0
      ? 'AUTOMATION · EMPTY'
      : `AUTOMATION · ${enabledCount} ACTIVE`;

  return {
    accountNameById,
    accounts,
    bg,
    budgetItemCount,
    budgetWithheld,
    card,
    enabledCount,
    entranceReady,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    handleDelete,
    handleToggle,
    headerScrim,
    headerSub,
    insets,
    isDark,
    items,
    line,
    loading,
    monthlyFixedTotal,
    monthRange,
    monthTriggered,
    motionOn,
    motionReady,
    nextFlash,
    openAdd,
    paper2,
    pine,
    refreshControl,
    reload,
    router,
    setAccounts,
    setEntranceReady,
    setItems,
    setLoading,
    setNextFlash,
    setTransactions,
    subtle,
    text,
    transactions,
    wrapLoad,
  };
}
