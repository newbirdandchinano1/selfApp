/**
 * account-detail 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { Layout, Spacing } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { FINANCE_ACCOUNT_ICON_OPTIONS } from '@/lib/constants/finance-account-icons';
import {
  accountDetailBalanceInputText,
  accountDetailTargetLedger,
  applyAccountDetailBalanceCorrection,
  deleteAccountDetailEntity,
  isAccountDetailExcludedFromAggregates,
  loadFinanceAccountDetailLocal,
  loadFinanceAccountDetailPage,
  mergeAccountExcludeFromTotalAssets,
  txnLedgerEffect,
  updateAccountDetailEntity,
} from '@/hooks/finance/account-detail-entity-writes';
import { clearFinanceLastUsedAccountIfDeleted } from '@/lib/finance/finance-last-used-account';
import { openFinanceSheet, subscribeFinanceSheetSaved } from '@/lib/finance-transaction-sheet/controller';
import type { FinanceAccountBalanceRow, FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type DetailItem = {
  id: string;
  time: string;
  tag: string;
  amount: number;
  flowLabel: string;
  dayLabel: string;
};

type MonthSection = {
  id: string;
  monthLabel: string;
  count: number;
  net: number;
  expanded: boolean;
  items: DetailItem[];
};

const PAGE_API_KEY = 'account-detail';

function formatMoney(amount: number) {
  return `¥${Math.abs(amount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatSignedMoney(amount: number) {
  if (!Number.isFinite(amount) || Math.abs(amount) < 0.005) return '¥0.00';
  const sign = amount > 0 ? '+' : '−';
  return `${sign}${formatMoney(amount)}`;
}

function ledgerInitial(name: string) {
  const t = name.trim();
  if (!t) return '记';
  return t.slice(0, 1);
}

export type AccountDetailScreenModel = Record<string, any>;

export function useAccountDetailScreen(): AccountDetailScreenModel {

  const router = useRouter();
  const params = useLocalSearchParams<{ accountId?: string; accountName?: string; accountNo?: string }>();
  const insets = useSafeAreaInsets();
  const { ff, isDark, fonts: ffFonts } = useFinanceFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);

  const bg = ff.paper;
  const card = isDark ? ff.paper2 : ff.card;
  const text = ff.ink;
  const subtle = ff.muted;
  const faint = ff.faint;
  const line = ff.line;
  const pine = ff.pine;
  const clay = ff.clay;
  const income = ff.income;
  const expense = ff.expense;
  const headerScrim = isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';

  const [account, setAccount] = React.useState<FinanceAccountBalanceRow | null>(null);
  const [transactions, setTransactions] = React.useState<FinanceTransactionRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [balanceModalOpen, setBalanceModalOpen] = React.useState(false);
  const [balanceDraft, setBalanceDraft] = React.useState('');
  const [savingBalance, setSavingBalance] = React.useState(false);
  const [savingExcludeFromTotal, setSavingExcludeFromTotal] = React.useState(false);
  const routeAccountId = typeof params.accountId === 'string' ? params.accountId : '';
  const routeAccountName = typeof params.accountName === 'string' ? params.accountName.trim() : '';
  const accountSignRule = account?.sign_rule ?? 1;
  const isLiabilityAccount = accountSignRule < 0 || account?.account_type === 'liability';

  const detailName = account?.name ?? (routeAccountName || '账户');
  const accountNo = account?.account_no?.trim() ?? '';
  const accountNote = account?.note?.trim() ?? '';
  const accountSubParts = [
    accountNo ? (accountNo.length <= 6 ? accountNo : `尾号 ${accountNo.slice(-4)}`) : null,
    accountNote || null,
    isLiabilityAccount ? '负债账户' : null,
  ].filter(Boolean);

  const accountIcon = React.useCallback(
    (acc: FinanceAccountBalanceRow | null): keyof typeof MaterialIcons.glyphMap => {
      if (!acc) return 'account-balance-wallet';
      let extra: unknown = null;
      try {
        extra = acc.extra_data ? JSON.parse(acc.extra_data) : null;
      } catch {
        // ignore
      }
      if (extra && typeof extra === 'object') {
        const obj = extra as Record<string, unknown>;
        const iconKey = obj.ui_icon_key;
        if (typeof iconKey === 'string' && iconKey.length > 0) {
          const matchedIcon = FINANCE_ACCOUNT_ICON_OPTIONS.find((item) => item.key === iconKey)?.icon;
          if (matchedIcon) return matchedIcon;
          if (iconKey in MaterialIcons.glyphMap) {
            return iconKey as keyof typeof MaterialIcons.glyphMap;
          }
        }
      }
      const name = acc.name || '';
      if (name.includes('现金')) return 'payments';
      if (name.includes('支付宝')) return 'account-balance-wallet';
      if (name.includes('微信')) return 'chat';
      if (name.includes('银行')) return 'account-balance';
      if (acc.account_type === 'liability') return 'credit-card';
      return 'account-balance-wallet';
    },
    [],
  );

  const getDisplayAmount = React.useCallback(
    (tx: FinanceTransactionRow) =>
      txnLedgerEffect(tx.transaction_type, tx.amount, tx.extra_data),
    [],
  );

  const loadAccountDetailSeqRef = React.useRef(0);

  const loadAccountDetail = React.useCallback(
    async (forceRefresh = false) => {
      const seq = ++loadAccountDetailSeqRef.current;
      try {
        setError(null);
        const { account: target, transactions: txRows } = await loadFinanceAccountDetailPage({
          accountId: routeAccountId,
          accountName: routeAccountName,
          serverFallback: true,
        });
        if (seq !== loadAccountDetailSeqRef.current) return;
        setAccount(target);
        setTransactions(target ? txRows : []);
      } catch (loadErr) {
        if (seq !== loadAccountDetailSeqRef.current) return;
        console.warn('Failed to load account detail:', loadErr);
        setError('加载失败，请重试');
        setAccount(null);
        setTransactions([]);
      } finally {
        if (seq === loadAccountDetailSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [routeAccountId, routeAccountName],
  );

  const reloadAccountDetail = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        await loadAccountDetail(forceRefresh);
      }, forceRefresh);
    },
    [loadAccountDetail, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reloadAccountDetail);

  useFocusEffect(
    React.useCallback(() => {
      void reloadAccountDetail();
    }, [reloadAccountDetail]),
  );

  const excludeFromTotalAssets = React.useMemo(
    () => isAccountDetailExcludedFromAggregates(account?.extra_data ?? null),
    [account?.extra_data],
  );
  const includeInTotalAssets = !excludeFromTotalAssets;

  const onToggleIncludeInTotalAssets = React.useCallback(
    async (nextIncluded: boolean) => {
      const targetId = account?.id ?? routeAccountId;
      if (!targetId || savingExcludeFromTotal) return;
      const nextExcluded = !nextIncluded;
      const prevExtra = account?.extra_data ?? null;
      const merged = mergeAccountExcludeFromTotalAssets(prevExtra, nextExcluded);
      try {
        setSavingExcludeFromTotal(true);
        setAccount((prev) => (prev ? { ...prev, extra_data: merged } : prev));
        await updateAccountDetailEntity(targetId, { extra_data: merged });
        const local = await loadFinanceAccountDetailLocal({
          accountId: routeAccountId || targetId,
          accountName: routeAccountName,
          cacheOnly: true,
        });
        if (local.account) {
          setAccount(local.account);
          setTransactions(local.transactions);
        }
      } catch (err) {
        console.warn('Failed to update exclude_from_total_assets:', err);
        setAccount((prev) => (prev ? { ...prev, extra_data: prevExtra } : prev));
        toast.error(toUserMessage(err, '保存失败，请稍后重试'));
      } finally {
        setSavingExcludeFromTotal(false);
      }
    },
    [account?.extra_data, account?.id, routeAccountId, routeAccountName, savingExcludeFromTotal],
  );

  const resolvedAccountId = account?.id ?? routeAccountId;

  const handleBalanceDraftChange = React.useCallback((raw: string) => {
    let s = raw.replace(/[^\d.-]/g, '');
    const negative = s.startsWith('-');
    s = s.replace(/-/g, '');
    const dot = s.indexOf('.');
    if (dot !== -1) {
      s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '');
    }
    if (negative) s = `-${s}`;
    setBalanceDraft(s);
  }, []);

  const openBalanceEditor = React.useCallback(() => {
    if (!account) {
      toast.warn('未找到账户信息');
      return;
    }
    setBalanceDraft(
      accountDetailBalanceInputText(account.balance ?? 0, account.sign_rule, account.account_type),
    );
    setBalanceModalOpen(true);
  }, [account]);

  const onConfirmBalanceEdit = React.useCallback(async () => {
    if (!account || savingBalance) return;
    const normalized = balanceDraft.trim().replace(/[^\d.-]/g, '');
    const n = normalized ? Number(normalized) : 0;
    if (!Number.isFinite(n)) {
      toast.warn('请输入正确的数字');
      return;
    }
    const targetLedger = accountDetailTargetLedger({
      userNumeric: n,
      signRule: account.sign_rule,
      accountType: account.account_type,
    });
    try {
      setSavingBalance(true);
      await applyAccountDetailBalanceCorrection({
        accountId: account.id,
        targetLedgerBalance: targetLedger,
        signRule: account.sign_rule,
        accountType: account.account_type,
        currentLedgerBalance: account.balance ?? 0,
      });
      setBalanceModalOpen(false);
      await reloadAccountDetail();
      toast.success('已保存');
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setSavingBalance(false);
    }
  }, [account, balanceDraft, reloadAccountDetail, savingBalance]);

  const onPressEditAccountMeta = React.useCallback(() => {
    if (!resolvedAccountId) {
      toast.warn('未找到账户信息');
      return;
    }
    router.push({ pathname: '/add-account', params: { editAccountId: resolvedAccountId } });
  }, [resolvedAccountId, router]);

  const onPressBookkeeping = React.useCallback(() => {
    if (!resolvedAccountId) {
      toast.warn('未找到账户信息');
      return;
    }
    openFinanceSheet({ kind: 'manual', tab: 'sentence', accountId: resolvedAccountId });
  }, [resolvedAccountId]);

  const onPressTransfer = React.useCallback(() => {
    if (!resolvedAccountId) {
      toast.warn(isLiabilityAccount ? '未找到账户信息，无法还款' : '未找到账户信息，无法转账');
      return;
    }
    if (isLiabilityAccount || accountSignRule !== 1) {
      openFinanceSheet({ kind: 'transfer', fromAccountId: null, toAccountId: resolvedAccountId });
      return;
    }
    openFinanceSheet({ kind: 'transfer', fromAccountId: resolvedAccountId });
  }, [accountSignRule, isLiabilityAccount, resolvedAccountId]);

  useFocusEffect(
    React.useCallback(() => {
      return subscribeFinanceSheetSaved(() => {
        void reloadAccountDetail();
      });
    }, [reloadAccountDetail]),
  );

  const onDeleteAccount = React.useCallback(() => {
    if (deleting) return;
    const targetId = account?.id ?? routeAccountId;
    if (!targetId) {
      toast.warn('未找到账户信息');
      return;
    }
    const targetName = (account?.name ?? routeAccountName) || '该账户';
    Alert.alert('删除账户', `确认删除“${targetName}”吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            setDeleting(true);
            await deleteAccountDetailEntity(targetId);
            await clearFinanceLastUsedAccountIfDeleted(targetId);
            toast.success('已删除');
            router.back();
          } catch (err) {
            console.warn('Failed to delete finance account:', err);
            toast.error(toUserMessage(err, '删除失败，请稍后重试'));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }, [account, deleting, routeAccountId, routeAccountName, router]);

  const [expandedMonthIds, setExpandedMonthIds] = React.useState<Set<string>>(() => new Set());

  const toggleMonthExpanded = React.useCallback((monthId: string) => {
    setExpandedMonthIds((prev) => {
      const next = new Set(prev);
      if (next.has(monthId)) next.delete(monthId);
      else next.add(monthId);
      return next;
    });
  }, []);

  const monthSections = React.useMemo<MonthSection[]>(() => {
    if (transactions.length === 0) return [];
    const uniqueTransactions: FinanceTransactionRow[] = [];
    const seenTxIds = new Set<string>();
    for (const tx of transactions) {
      if (seenTxIds.has(tx.id)) continue;
      seenTxIds.add(tx.id);
      uniqueTransactions.push(tx);
    }
    const monthMap = new Map<string, FinanceTransactionRow[]>();
    for (const tx of uniqueTransactions) {
      const monthKey = tx.happened_at.slice(0, 7);
      const rows = monthMap.get(monthKey);
      if (rows) rows.push(tx);
      else monthMap.set(monthKey, [tx]);
    }

    const sortedMonthKeys = Array.from(monthMap.keys()).sort((a, b) => b.localeCompare(a));

    return sortedMonthKeys.map((monthKey, monthIndex) => {
      const rows = monthMap.get(monthKey)!;
      const [year, month] = monthKey.split('-');
      let net = 0;
      const items: DetailItem[] = [];
      const sortedRows = [...rows].sort((a, b) => b.happened_at.localeCompare(a.happened_at));
      for (const tx of sortedRows) {
        const displayAmount = getDisplayAmount(tx);
        net += displayAmount;
        const happenedDate = new Date(tx.happened_at);
        const mm = Number.isNaN(happenedDate.getTime())
          ? tx.happened_at.slice(5, 7)
          : String(happenedDate.getMonth() + 1).padStart(2, '0');
        const dd = Number.isNaN(happenedDate.getTime())
          ? tx.happened_at.slice(8, 10)
          : String(happenedDate.getDate()).padStart(2, '0');
        const hour = Number.isNaN(happenedDate.getTime())
          ? '00'
          : String(happenedDate.getHours()).padStart(2, '0');
        const minute = Number.isNaN(happenedDate.getTime())
          ? '00'
          : String(happenedDate.getMinutes()).padStart(2, '0');
        const isIncome = displayAmount > 0;
        const isExpense = displayAmount < 0;
        items.push({
          id: tx.id,
          time: `${hour}:${minute}`,
          tag: tx.name?.trim() || '交易',
          amount: displayAmount,
          flowLabel: tx.transaction_type === 'transfer' ? '转账' : isIncome ? '收入' : isExpense ? '支出' : '校正',
          dayLabel: `${mm}.${dd}`,
        });
      }

      return {
        id: monthKey,
        monthLabel: `${year} 年 ${Number(month)} 月`,
        count: items.length,
        net,
        expanded: expandedMonthIds.size === 0 ? monthIndex === 0 : expandedMonthIds.has(monthKey),
        items,
      };
    });
  }, [expandedMonthIds, getDisplayAmount, transactions]);

  React.useEffect(() => {
    setExpandedMonthIds(new Set());
  }, [routeAccountId, routeAccountName]);

  const rawBalance = account?.balance ?? 0;
  const displayBalance = isLiabilityAccount ? Math.min(0, rawBalance) : Math.max(0, rawBalance);
  const motionOn = foldAnimate && !loading && !!account;
  const headerSub = accountNo
    ? `ACCOUNT · ${accountNo.length > 8 ? accountNo.slice(-4) : accountNo}`
    : isLiabilityAccount
      ? 'ACCOUNT · LIABILITY'
      : 'ACCOUNT · DETAIL';

  const iconPressScale = React.useRef(new Animated.Value(1)).current;

  return {
    account,
    accountIcon,
    accountNo,
    accountNote,
    accountSignRule,
    accountSubParts,
    balanceDraft,
    balanceModalOpen,
    bg,
    card,
    clay,
    deleting,
    detailName,
    displayBalance,
    error,
    excludeFromTotalAssets,
    expandedMonthIds,
    expense,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    getDisplayAmount,
    handleBalanceDraftChange,
    headerScrim,
    headerSub,
    iconPressScale,
    includeInTotalAssets,
    income,
    insets,
    isDark,
    isLiabilityAccount,
    line,
    loadAccountDetail,
    loadAccountDetailSeqRef,
    loading,
    monthSections,
    motionOn,
    onConfirmBalanceEdit,
    onDeleteAccount,
    onPressBookkeeping,
    onPressEditAccountMeta,
    onPressTransfer,
    onToggleIncludeInTotalAssets,
    openBalanceEditor,
    params,
    pine,
    rawBalance,
    refreshControl,
    reloadAccountDetail,
    resolvedAccountId,
    routeAccountId,
    routeAccountName,
    router,
    savingBalance,
    savingExcludeFromTotal,
    setAccount,
    setBalanceDraft,
    setBalanceModalOpen,
    setDeleting,
    setError,
    setExpandedMonthIds,
    setLoading,
    setSavingBalance,
    setSavingExcludeFromTotal,
    setTransactions,
    subtle,
    text,
    toggleMonthExpanded,
    transactions,
    wrapLoad,
  };
}
