/**
 * assets 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import {
  FoldBreathe,
  FoldCountUpText,
  FoldRiseIn,
  FOLD_MOTION_EASE,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { Layout } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { FINANCE_ACCOUNT_ICON_OPTIONS } from '@/lib/constants/finance-account-icons';
import {
  isAssetsAccountExcludedFromAggregates,
  loadFinanceCatalogForAssets,
  loadFinanceTransactionsForAssets,
} from '@/hooks/finance/assets-entity-writes';
import {
  computeNetWorthTotal,
  computeTotalAssets,
  computeTotalLiabilitiesAbs,
  financeLiabilityDebtMagnitude,
  getTxnNetWorthTotalDelta,
  isFinanceLiabilityAccount,
} from '@/lib/finance/finance-net-worth';
import type {
  FinanceAccountBalanceRow,
  FinanceAccountTypeRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

const PAGE_API_KEY = 'assets';

type UiAccountType = 'cash_wallet' | 'bank' | 'investment' | 'liability' | 'custom' | 'unknown';

type AllocSegKey = 'bank' | 'invest' | 'cash' | 'other';

type AllocSegment = {
  key: AllocSegKey;
  label: string;
  amount: number;
  color: string;
  groupAnchor: string;
};

const ALLOC_COLORS: Record<AllocSegKey, string> = {
  bank: '#1E4034',
  invest: '#779887',
  cash: '#D7A054',
  other: '#D8CFC0',
};

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function formatMoney2(value: number) {
  const abs = Math.abs(value);
  return `¥${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatSignedMoneyTrunc2(value: number) {
  if (!Number.isFinite(value)) return '¥0.00';
  const factor = 100;
  const truncated =
    value >= 0 ? Math.floor(value * factor + 1e-9) / factor : Math.ceil(value * factor - 1e-9) / factor;
  const abs = Math.abs(truncated);
  const prefix = truncated < 0 ? '-¥' : '¥';
  return `${prefix}${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDebtMoney2(value: number) {
  const abs = Math.abs(value);
  if (abs === 0) return '¥0.00';
  return `-¥${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatCompactMoney(value: number) {
  const abs = Math.abs(value);
  if (abs >= 10000) {
    const wan = abs / 10000;
    const text = wan >= 100 ? wan.toFixed(0) : wan.toFixed(1).replace(/\.0$/, '');
    return `¥${text}万`;
  }
  if (abs >= 1000) return `¥${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `¥${abs.toFixed(0)}`;
}export type AssetsScreenModel = Record<string, any>;

export function useAssetsScreen(): AssetsScreenModel {

  const router = useRouter();
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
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
  const clay = ff.clay;
  const income = ff.income;
  const headerScrim = isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';

  const [accounts, setAccounts] = React.useState<FinanceAccountBalanceRow[]>([]);
  const [accountTypes, setAccountTypes] = React.useState<FinanceAccountTypeRow[]>([]);
  const [transactions, setTransactions] = React.useState<FinanceTransactionRow[]>([]);
  const [initialLoadPending, setInitialLoadPending] = React.useState(true);
  const [skeletonMounted, setSkeletonMounted] = React.useState(true);
  /** 骨架淡出后再播入场，避免动效在透明层里播完 */
  const [entranceReady, setEntranceReady] = React.useState(false);
  const [syncLabel, setSyncLabel] = React.useState('同步中');

  const skeletonOpacity = React.useRef(new Animated.Value(1)).current;
  const contentOpacity = React.useRef(new Animated.Value(0)).current;
  const contentRevealDoneRef = React.useRef(false);
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const groupYRef = React.useRef<Record<string, number>>({});

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        try {
          const [catalog, txns] = await Promise.all([
            loadFinanceCatalogForAssets({ serverFallback: true }),
            loadFinanceTransactionsForAssets({ cacheOnly: !forceRefresh }),
          ]);
          setAccounts(catalog.accounts);
          setAccountTypes(catalog.accountTypes);
          setTransactions(txns);
          const now = new Date();
          setSyncLabel(
            `最后同步 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
          );
        } catch (e) {
          console.warn('Failed to load finance accounts:', e);
          setAccounts([]);
          setAccountTypes([]);
          setTransactions([]);
        } finally {
          setInitialLoadPending(false);
        }
      }, forceRefresh);
    },
    [wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

  React.useEffect(() => {
    if (initialLoadPending || !motionReady) return;
    if (contentRevealDoneRef.current) {
      contentOpacity.setValue(1);
      setEntranceReady(true);
      return;
    }
    contentRevealDoneRef.current = true;

    // 减少动态：直接终态，不播入场
    if (!foldAnimate) {
      skeletonOpacity.setValue(0);
      contentOpacity.setValue(1);
      setSkeletonMounted(false);
      setEntranceReady(true);
      return;
    }

    // 有动效：先只显示骨架；下一帧再挂载内容（FoldRiseIn 从 0 起），再淡出骨架
    setEntranceReady(false);
    contentOpacity.setValue(0);
    setSkeletonMounted(true);
    skeletonOpacity.setValue(1);

    const raf = requestAnimationFrame(() => {
      setEntranceReady(true);
      contentOpacity.setValue(1);
    });
    return () => cancelAnimationFrame(raf);
  }, [contentOpacity, foldAnimate, initialLoadPending, motionReady, skeletonOpacity]);

  /** 内容已挂载后再淡出骨架，避免露白或终态闪屏 */
  React.useEffect(() => {
    if (!entranceReady || !foldAnimate || !skeletonMounted) return;
    const raf = requestAnimationFrame(() => {
      Animated.timing(skeletonOpacity, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setSkeletonMounted(false);
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [entranceReady, foldAnimate, skeletonMounted, skeletonOpacity]);

  const parseUiMeta = React.useCallback(
    (
      acc: FinanceAccountBalanceRow,
    ): {
      uiType: UiAccountType;
      uiIcon?: keyof typeof MaterialIcons.glyphMap;
      customTypeName?: string;
      uiIsLiability?: boolean;
    } => {
      try {
        const raw = acc.extra_data ? (JSON.parse(acc.extra_data) as unknown) : null;
        if (raw && typeof raw === 'object') {
          const obj = raw as Record<string, unknown>;
          const uiType = obj.ui_account_type;
          const iconKey = obj.ui_icon_key;
          const customTypeName = typeof obj.ui_custom_type_name === 'string' ? obj.ui_custom_type_name.trim() : '';
          const uiIsLiability = typeof obj.ui_is_liability === 'boolean' ? obj.ui_is_liability : undefined;
          const typeOk =
            uiType === 'cash_wallet' ||
            uiType === 'bank' ||
            uiType === 'investment' ||
            uiType === 'liability' ||
            uiType === 'custom';

          let uiIcon: keyof typeof MaterialIcons.glyphMap | undefined;
          if (typeof iconKey === 'string' && iconKey.length > 0) {
            const matchedIcon = FINANCE_ACCOUNT_ICON_OPTIONS.find((item) => item.key === iconKey)?.icon;
            if (matchedIcon) {
              uiIcon = matchedIcon;
            } else if (iconKey in MaterialIcons.glyphMap) {
              uiIcon = iconKey as keyof typeof MaterialIcons.glyphMap;
            }
          }

          return {
            uiType: typeOk ? (uiType as UiAccountType) : acc.account_type === 'liability' ? 'liability' : 'unknown',
            uiIcon,
            customTypeName: customTypeName || undefined,
            uiIsLiability,
          };
        }
      } catch {
        // ignore
      }
      return { uiType: acc.account_type === 'liability' ? 'liability' : 'unknown', uiIcon: undefined };
    },
    [],
  );

  const customTypeGroups = React.useMemo(() => {
    const map = new Map<string, FinanceAccountBalanceRow[]>();
    for (const a of accounts) {
      const meta = parseUiMeta(a);
      if (meta.uiType !== 'custom') continue;
      const key = meta.customTypeName && meta.customTypeName.length > 0 ? meta.customTypeName : '自定义';
      const list = map.get(key);
      if (list) list.push(a);
      else map.set(key, [a]);
    }
    const groups: Array<{ name: string; rows: FinanceAccountBalanceRow[] }> = [];
    for (const row of accountTypes) {
      const rows = map.get(row.name) ?? [];
      if (rows.length > 0) groups.push({ name: row.name, rows });
    }
    for (const [name, rows] of map.entries()) {
      if (!accountTypes.some((item) => item.name === name) && rows.length > 0) {
        groups.push({ name, rows });
      }
    }
    return groups;
  }, [accountTypes, accounts, parseUiMeta]);

  const grouped = React.useMemo(() => {
    const result: Record<UiAccountType, FinanceAccountBalanceRow[]> = {
      cash_wallet: [],
      bank: [],
      investment: [],
      liability: [],
      custom: [],
      unknown: [],
    };
    for (const a of accounts) {
      const { uiType } = parseUiMeta(a);
      (result[uiType] ?? result.unknown).push(a);
    }
    return result;
  }, [accounts, parseUiMeta]);

  const isLiabilityAccount = React.useCallback(
    (acc: FinanceAccountBalanceRow) => {
      if (isFinanceLiabilityAccount(acc)) return true;
      const meta = parseUiMeta(acc);
      if (meta.uiType === 'liability' || meta.uiIsLiability) return true;
      if (meta.uiType !== 'custom' || !meta.customTypeName) return false;
      return accountTypes.some((type) => type.name === meta.customTypeName && type.is_liability === 1);
    },
    [accountTypes, parseUiMeta],
  );

  const groupMixedLedgerSum = React.useCallback(
    (rows: FinanceAccountBalanceRow[]) =>
      rows.reduce((sum, a) => {
        if (isLiabilityAccount(a) || isFinanceLiabilityAccount(a)) {
          return sum + financeLiabilityDebtMagnitude(a.balance);
        }
        if (isAssetsAccountExcludedFromAggregates(a.extra_data)) return sum;
        return sum + Math.max(0, a.balance ?? 0);
      }, 0),
    [isLiabilityAccount],
  );

  const sumLiabilityDebtMagnitudes = React.useCallback(
    (rows: FinanceAccountBalanceRow[]) =>
      rows.reduce((sum, a) => sum + financeLiabilityDebtMagnitude(a.balance), 0),
    [],
  );

  const formatAccountRowBalance = React.useCallback(
    (acc: FinanceAccountBalanceRow) =>
      isLiabilityAccount(acc)
        ? formatDebtMoney2(-financeLiabilityDebtMagnitude(acc.balance))
        : formatMoney2(Math.max(0, acc.balance ?? 0)),
    [isLiabilityAccount],
  );

  const totalAssets = React.useMemo(() => computeTotalAssets(accounts), [accounts]);
  const totalLiabilitiesAbs = React.useMemo(() => computeTotalLiabilitiesAbs(accounts), [accounts]);
  const netWorth = React.useMemo(() => computeNetWorthTotal(accounts), [accounts]);

  const monthTrend = React.useMemo(() => {
    const now = new Date();
    const monthStartMs = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
    let delta = 0;
    let hit = 0;
    for (const txn of transactions) {
      const ms = new Date(txn.happened_at).getTime();
      if (!Number.isFinite(ms) || ms < monthStartMs) continue;
      delta += getTxnNetWorthTotalDelta(txn);
      hit += 1;
    }
    const base = netWorth - delta;
    const pct =
      Math.abs(base) >= 0.01 ? (delta / Math.abs(base)) * 100 : hit > 0 && Math.abs(delta) >= 0.01 ? 100 : null;
    return { delta, pct, hasActivity: hit > 0 };
  }, [netWorth, transactions]);

  const sumAssetBalanceForDisplay = React.useCallback((rows: FinanceAccountBalanceRow[]) => {
    return rows.reduce((sum, a) => {
      if (isAssetsAccountExcludedFromAggregates(a.extra_data)) return sum;
      return sum + Math.max(0, a.balance ?? 0);
    }, 0);
  }, []);

  /** 资产配置：按类型（银行 / 投资 / 现金 / 其他），负债不计 */
  const allocSegments = React.useMemo<AllocSegment[]>(() => {
    const buckets: Record<AllocSegKey, number> = { bank: 0, invest: 0, cash: 0, other: 0 };
    for (const a of accounts) {
      if (isLiabilityAccount(a) || isAssetsAccountExcludedFromAggregates(a.extra_data)) continue;
      const amount = Math.max(0, a.balance ?? 0);
      if (amount <= 0) continue;
      const { uiType } = parseUiMeta(a);
      if (uiType === 'bank') buckets.bank += amount;
      else if (uiType === 'investment') buckets.invest += amount;
      else if (uiType === 'cash_wallet') buckets.cash += amount;
      else buckets.other += amount;
    }
    const order: AllocSegKey[] = ['bank', 'invest', 'cash', 'other'];
    const labels: Record<AllocSegKey, string> = {
      bank: '银行',
      invest: '投资',
      cash: '现金',
      other: '其他',
    };
    const anchors: Record<AllocSegKey, string> = {
      bank: 'bank',
      invest: 'invest',
      cash: 'cash',
      other: customTypeGroups[0] ? `custom-${customTypeGroups[0].name}` : 'unknown',
    };
    return order
      .map((key) => ({
        key,
        label: labels[key],
        amount: buckets[key],
        color: isDark && key === 'bank' ? ff.pine : ALLOC_COLORS[key],
        groupAnchor: anchors[key],
      }))
      .filter((s) => s.amount > 0);
  }, [accounts, customTypeGroups, ff.pine, isDark, isLiabilityAccount, parseUiMeta]);

  const hasAssets = totalAssets > 0;

  const accountIcon = React.useCallback(
    (acc: FinanceAccountBalanceRow) => {
      const { uiIcon } = parseUiMeta(acc);
      if (uiIcon) return uiIcon;
      if (acc.account_type === 'liability') return 'credit-card';
      if (acc.name.includes('现金')) return 'payments';
      if (acc.name.includes('支付宝')) return 'account-balance-wallet';
      if (acc.name.includes('微信')) return 'chat';
      if (acc.name.includes('银行')) return 'account-balance';
      return 'account-balance-wallet';
    },
    [parseUiMeta],
  );

  const accountDotLabel = React.useCallback((acc: FinanceAccountBalanceRow) => {
    const name = acc.name.trim();
    if (!name) return '账';
    return name.slice(0, 1);
  }, []);

  const openAccountDetail = React.useCallback(
    (acc: FinanceAccountBalanceRow) => {
      router.push({
        pathname: '/account-detail',
        params: {
          accountId: String(acc.id),
          accountName: acc.name,
          accountNo: acc.account_no ?? '',
        },
      });
    },
    [router],
  );

  const scrollToGroup = React.useCallback((anchor: string) => {
    const y = groupYRef.current[anchor];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    }
  }, []);

  const onGroupLayout = React.useCallback((key: string, e: LayoutChangeEvent) => {
    groupYRef.current[key] = e.nativeEvent.layout.y;
  }, []);

  const trendTone = monthTrend.delta > 0.009 ? 'up' : monthTrend.delta < -0.009 ? 'down' : 'flat';
  const trendColor = trendTone === 'up' ? income : trendTone === 'down' ? clay : subtle;
  const trendPctLabel =
    monthTrend.pct == null
      ? null
      : `${monthTrend.delta >= 0 ? '+' : '−'}${
          Math.abs(monthTrend.pct) >= 10 ? Math.abs(monthTrend.pct).toFixed(0) : Math.abs(monthTrend.pct).toFixed(1)
        }%`;

  const fabBottom = Math.max(insets.bottom, 12) + 24;
  const scrollBottomPad = fabBottom + 56;
  /**
   * 入场总闸：仅在内容首挂且允许动效时为 true。
   * 内容在 entranceReady 后才挂载，故 FoldRiseIn 首屏即从 0 起，无终态闪屏。
   */
  const motionOn = foldAnimate && entranceReady;
  const showContent = entranceReady || (motionReady && !foldAnimate);
  const hasAnyAccount = accounts.length > 0;

  /** 列表组基础延迟：接在资产配置卡之后 */
  const LIST_ENTRANCE_BASE_MS = 220;
  const LIST_GROUP_GAP_MS = 85;
  const LIST_ROW_STAGGER_MS = 48;

  return {
    LIST_ENTRANCE_BASE_MS,
    LIST_GROUP_GAP_MS,
    LIST_ROW_STAGGER_MS,
    accountDotLabel,
    accountIcon,
    accountTypes,
    accounts,
    allocSegments,
    bg,
    card,
    clay,
    contentOpacity,
    contentRevealDoneRef,
    customTypeGroups,
    entranceReady,
    fabBottom,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    formatAccountRowBalance,
    groupMixedLedgerSum,
    groupYRef,
    grouped,
    hasAnyAccount,
    hasAssets,
    headerScrim,
    income,
    initialLoadPending,
    insets,
    isDark,
    isLiabilityAccount,
    line,
    monthTrend,
    motionOn,
    motionReady,
    netWorth,
    onGroupLayout,
    openAccountDetail,
    paper2,
    parseUiMeta,
    pine,
    refreshControl,
    reload,
    router,
    scrollBottomPad,
    scrollRef,
    scrollToGroup,
    setAccountTypes,
    setAccounts,
    setEntranceReady,
    setInitialLoadPending,
    setSkeletonMounted,
    setSyncLabel,
    setTransactions,
    showContent,
    skeletonMounted,
    skeletonOpacity,
    subtle,
    sumAssetBalanceForDisplay,
    sumLiabilityDebtMagnitudes,
    syncLabel,
    text,
    totalAssets,
    totalLiabilitiesAbs,
    transactions,
    trendColor,
    trendPctLabel,
    trendTone,
    wrapLoad,
  };
}
