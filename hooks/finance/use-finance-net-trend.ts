/**
 * 净资产趋势（2.B.5）：30 日趋势点、scrub 手势、金额脱敏开关。
 * 主 Hook 只接线本 Hook；账户卡排序/图标见 use-finance-screen-lists；删除流水见 finance-txn-delete。
 */
import {
  buildNetWorthTrendGeometry,
  formatNetWorthTrendDayLabel,
  netWorthTrendIndexFromLocationX,
  type NetWorthTrendPoint,
} from '@/hooks/finance/net-worth-trend-geometry';
import { getTxnNetWorthTotalDelta } from '@/hooks/finance/finance-account-aggregation';
import { FINANCE_ACCOUNT_ICON_OPTIONS } from '@/lib/constants/finance-account-icons';
import {
  computeNetWorthTotal,
  computeTotalAssets,
  computeTotalLiabilitiesAbs,
  financeLiabilityDebtMagnitude,
  isFinanceLiabilityAccount,
} from '@/lib/finance/finance-net-worth';
import { isFinanceAccountHiddenFromHome } from '@/lib/repositories/finance/finance-account-extra';
import type {
  FinanceAccountBalanceRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import { parseFinanceDayKey } from '@/hooks/finance/finance-screen-helpers';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

export type UseFinanceNetTrendDeps = {
  financeAccounts: FinanceAccountBalanceRow[];
  financeTransactions: FinanceTransactionRow[];
  today: Date;
  getDayKey: (date: Date) => string;
  /** 周条选中日：有则趋势点对齐该日（在近 N 日内时） */
  focusYmd?: string;
};

const HIDDEN_AMOUNT_TEXT = '****';
const NET_TREND_DAYS = 30;
const TOP_ACCOUNT_CARD_MAX = 8;

/** 由当前净资产与流水反推近 N 日趋势点（无 React） */
export function buildNetWorthTrendPoints(input: {
  netTotal: number;
  dayKey: string;
  transactions: FinanceTransactionRow[];
  getDayKey: (date: Date) => string;
  days?: number;
}): NetWorthTrendPoint[] {
  const DAYS = input.days ?? NET_TREND_DAYS;
  const parsed = parseFinanceDayKey(input.dayKey);
  if (!parsed) {
    return Array.from({ length: DAYS }, (_, i) => ({
      value: input.netTotal,
      dayKey: input.dayKey,
      label: i === DAYS - 1 ? '今天' : `${DAYS - 1 - i} 天前`,
    }));
  }
  const { y: y0, m: m0, d: d0 } = parsed;

  const txns = input.transactions
    .map((t) => {
      const ms = new Date(t.happened_at).getTime();
      return { ms, d: getTxnNetWorthTotalDelta(t) };
    })
    .filter((x) => Number.isFinite(x.ms));

  txns.sort((a, b) => b.ms - a.ms);

  const raw: NetWorthTrendPoint[] = [];
  let ti = 0;
  let suffix = 0;

  for (let offset = 0; offset < DAYS; offset++) {
    const date = new Date(y0, m0, d0 - offset);
    const nextDayStart = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      0,
      0,
      0,
      0,
    ).getTime();

    while (ti < txns.length && txns[ti].ms >= nextDayStart) {
      suffix += txns[ti].d;
      ti++;
    }
    raw.push({
      value: input.netTotal - suffix,
      dayKey: input.getDayKey(date),
      label: formatNetWorthTrendDayLabel(date, offset === 0),
    });
  }

  return raw.reverse();
}

/** 顶区账户卡：可见资产优先 + 负债配额，最多 8 张 */
export function sortFinanceAccountsForTopCards(
  accounts: FinanceAccountBalanceRow[],
): FinanceAccountBalanceRow[] {
  const visible = accounts.filter(
    (acc) => !isFinanceAccountHiddenFromHome(acc.extra_data ?? null),
  );
  const displayBalance = (acc: FinanceAccountBalanceRow) => {
    if (isFinanceLiabilityAccount(acc)) return -financeLiabilityDebtMagnitude(acc.balance);
    return Math.max(0, acc.balance ?? 0);
  };
  const assets = visible
    .filter((acc) => !isFinanceLiabilityAccount(acc))
    .sort((a, b) => displayBalance(b) - displayBalance(a));
  const liabilities = visible
    .filter((acc) => isFinanceLiabilityAccount(acc))
    .sort((a, b) => Math.abs(displayBalance(b)) - Math.abs(displayBalance(a)));
  if (liabilities.length === 0) return assets.slice(0, TOP_ACCOUNT_CARD_MAX);
  const liabilitySlots = Math.min(liabilities.length, Math.max(2, Math.ceil(TOP_ACCOUNT_CARD_MAX / 3)));
  const assetSlots = Math.max(0, TOP_ACCOUNT_CARD_MAX - liabilitySlots);
  return [...assets.slice(0, assetSlots), ...liabilities.slice(0, liabilitySlots)];
}

/** 解析账户 UI 图标（供 lists 等派生复用） */
export function resolveFinanceAccountIcon(
  account: FinanceAccountBalanceRow,
  extra: Record<string, unknown> | null,
): keyof typeof MaterialIcons.glyphMap {
  const iconKey = extra && typeof extra.ui_icon_key === 'string' ? extra.ui_icon_key : undefined;
  if (iconKey && iconKey.length > 0) {
    const matchedIcon = FINANCE_ACCOUNT_ICON_OPTIONS.find((item) => item.key === iconKey)?.icon;
    if (matchedIcon) return matchedIcon;
    if (iconKey in MaterialIcons.glyphMap) {
      return iconKey as keyof typeof MaterialIcons.glyphMap;
    }
  }
  const name = account.name;
  if (name.includes('现金')) return 'payments';
  if (name.includes('支付宝')) return 'account-balance-wallet';
  if (name.includes('微信')) return 'chat';
  if (name.includes('银行')) return 'account-balance';
  return 'account-balance-wallet';
}

export function useFinanceNetTrend(deps: UseFinanceNetTrendDeps) {
  const { financeAccounts, financeTransactions, today, getDayKey, focusYmd } = deps;

  const [budgetCardNetExpanded, setBudgetCardNetExpanded] = React.useState(false);
  const [selectedNetTrendIndex, setSelectedNetTrendIndex] = React.useState(0);
  const [netTrendScrubbing, setNetTrendScrubbing] = React.useState(false);
  /** 预算卡与月度汇总是否显示真实金额（false 时显示 ****） */
  const [showNetAmounts, setShowNetAmounts] = React.useState(true);

  const hiddenAmountText = HIDDEN_AMOUNT_TEXT;

  const netTotalForTrend = React.useMemo(
    () => computeNetWorthTotal(financeAccounts),
    [financeAccounts],
  );
  const totalAssetsAmount = React.useMemo(
    () => computeTotalAssets(financeAccounts),
    [financeAccounts],
  );
  const totalLiabilitiesAbsAmount = React.useMemo(
    () => computeTotalLiabilitiesAbs(financeAccounts),
    [financeAccounts],
  );

  const netWorthTrendDayKey = getDayKey(today);
  const netTrendPoints = React.useMemo(
    () =>
      buildNetWorthTrendPoints({
        netTotal: netTotalForTrend,
        dayKey: netWorthTrendDayKey,
        transactions: financeTransactions,
        getDayKey,
      }),
    [financeTransactions, getDayKey, netTotalForTrend, netWorthTrendDayKey],
  );

  const netTrendLastIndex = netTrendPoints.length - 1;

  React.useEffect(() => {
    if (netTrendPoints.length === 0) return;
    const focus = focusYmd && /^\d{4}-\d{2}-\d{2}$/.test(focusYmd) ? focusYmd : null;
    if (focus) {
      const idx = netTrendPoints.findIndex((p) => p.dayKey === focus);
      if (idx >= 0) {
        setSelectedNetTrendIndex(idx);
        return;
      }
    }
    setSelectedNetTrendIndex(netTrendPoints.length - 1);
  }, [focusYmd, netTrendPoints, netWorthTrendDayKey]);

  const selectedNetTrend =
    netTrendPoints[selectedNetTrendIndex] ??
    netTrendPoints[netTrendLastIndex] ?? {
      value: netTotalForTrend,
      label: '今天',
      dayKey: netWorthTrendDayKey,
    };
  const isSelectedNetTrendToday = selectedNetTrendIndex === netTrendLastIndex;
  const displayedNetWorthAmount = isSelectedNetTrendToday
    ? netTotalForTrend
    : selectedNetTrend.value;

  /** 较月初净资产变动（从 30 日趋势点推算，有则展示） */
  const netMonthChange = React.useMemo(() => {
    if (netTrendPoints.length < 2) return null;
    const monthStartKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
    const startPt =
      netTrendPoints.find((p) => p.dayKey === monthStartKey) ??
      netTrendPoints.find((p) => p.dayKey >= monthStartKey) ??
      netTrendPoints[0];
    if (!startPt) return null;
    const delta = netTotalForTrend - startPt.value;
    const pct = Math.abs(startPt.value) > 0.005 ? (delta / Math.abs(startPt.value)) * 100 : null;
    return { delta, pct };
  }, [netTotalForTrend, netTrendPoints, today]);

  /** 与 Svg viewBox 一致；圆点层不裁切，故 inset 只需覆盖圆点半径。 */
  const trendChartGeometry = React.useMemo(
    () => buildNetWorthTrendGeometry(netTrendPoints.map((p) => p.value)),
    [netTrendPoints],
  );

  const selectedNetTrendChartPoint =
    trendChartGeometry && selectedNetTrendIndex >= 0
      ? trendChartGeometry.points[selectedNetTrendIndex]
      : null;

  const trendChartPlotWidthRef = React.useRef(0);
  const netTrendPointCountRef = React.useRef(netTrendPoints.length);
  netTrendPointCountRef.current = netTrendPoints.length;

  const updateNetTrendIndexFromLocationX = React.useCallback((locationX: number) => {
    const n = netTrendPointCountRef.current;
    if (n < 2) return;
    const width = trendChartPlotWidthRef.current;
    if (width <= 0) return;
    const idx = netWorthTrendIndexFromLocationX(locationX, width, n);
    setSelectedNetTrendIndex(idx);
  }, []);

  const beginNetTrendScrub = React.useCallback(
    (locationX: number) => {
      setNetTrendScrubbing(true);
      updateNetTrendIndexFromLocationX(locationX);
    },
    [updateNetTrendIndexFromLocationX],
  );

  const endNetTrendScrub = React.useCallback(() => {
    setNetTrendScrubbing(false);
  }, []);

  const netWorthTrendScrubGesture = React.useMemo(() => {
    // 图表区域按下即激活，避免被外层 ScrollView 抢走（RN responder 在此场景不可靠）
    const pan = Gesture.Pan()
      .manualActivation(true)
      .shouldCancelWhenOutside(false)
      .onTouchesDown((_e, state) => {
        'worklet';
        state.activate();
      })
      .onStart((e) => {
        'worklet';
        runOnJS(beginNetTrendScrub)(e.x);
      })
      .onUpdate((e) => {
        'worklet';
        runOnJS(updateNetTrendIndexFromLocationX)(e.x);
      })
      .onFinalize(() => {
        'worklet';
        runOnJS(endNetTrendScrub)();
      });

    const tap = Gesture.Tap().onEnd((e) => {
      'worklet';
      runOnJS(updateNetTrendIndexFromLocationX)(e.x);
    });

    return Gesture.Simultaneous(pan, tap);
  }, [beginNetTrendScrub, endNetTrendScrub, updateNetTrendIndexFromLocationX]);

  return {
    budgetCardNetExpanded,
    displayedNetWorthAmount,
    hiddenAmountText,
    isSelectedNetTrendToday,
    netMonthChange,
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
  };
}
