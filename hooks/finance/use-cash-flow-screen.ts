/**
 * 现金流壳业务 Hook（2.G.5）：Provider 状态 + Shell 导航/刷新；无 JSX。
 */
import {
  CASH_FLOW_EMPTY_STATE,
  loadCashFlow,
  saveCashFlow,
} from '@/hooks/finance/cash-flow-entity-writes';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { toast } from '@/lib/app-feedback';
import {
  calculateCashFlowMetrics,
  type CashFlowMetrics,
} from '@/lib/cash-flow/cash-flow-metrics';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type CashFlowActiveTab =
  | 'dashboard'
  | 'entry'
  | 'ledger'
  | 'simulator'
  | 'detail_active'
  | 'detail_passive'
  | 'detail_asset'
  | 'detail_liability'
  | 'detail_expense';

export const CASH_FLOW_SECTION_SLUGS: Record<Exclude<CashFlowActiveTab, 'dashboard'>, string> = {
  entry: 'entry',
  ledger: 'ledger',
  simulator: 'simulator',
  detail_active: 'detail-active',
  detail_passive: 'detail-passive',
  detail_asset: 'detail-asset',
  detail_liability: 'detail-liability',
  detail_expense: 'detail-expense',
};

export const CASH_FLOW_VIEW_TITLES: Record<Exclude<CashFlowActiveTab, 'dashboard'>, string> = {
  entry: '记一笔现金流',
  ledger: '资产负债台账',
  simulator: '决策模拟',
  detail_active: '主动收入明细',
  detail_passive: '被动收入明细',
  detail_asset: '资产明细',
  detail_liability: '负债明细',
  detail_expense: '流出明细',
};

export const CASH_FLOW_VIEW_SUBTITLES: Partial<Record<Exclude<CashFlowActiveTab, 'dashboard'>, string>> = {
  entry: 'CASHFLOW · NEW ENTRY',
  ledger: 'BALANCE SHEET · FREEDOM',
  simulator: 'WHAT IF · BUY A HOME',
  detail_active: 'CASHFLOW · ACTIVE',
  detail_passive: 'CASHFLOW · PASSIVE',
  detail_asset: 'CASHFLOW · ASSETS',
  detail_liability: 'CASHFLOW · LIABILITY',
  detail_expense: 'CASHFLOW · EXPENSE',
};

export function parseCashFlowSectionSlug(
  slug: string | undefined,
): Exclude<CashFlowActiveTab, 'dashboard'> | null {
  if (!slug || typeof slug !== 'string') return null;
  const pairs = Object.entries(CASH_FLOW_SECTION_SLUGS) as [
    Exclude<CashFlowActiveTab, 'dashboard'>,
    string,
  ][];
  const hit = pairs.find(([, s]) => s === slug);
  return hit ? hit[0] : null;
}

export type CashFlowProviderModel = {
  state: CashFlowState;
  setState: React.Dispatch<React.SetStateAction<CashFlowState>>;
  hydrated: boolean;
  metrics: CashFlowMetrics;
  showToast: (message: string, type?: 'success' | 'warning') => void;
};

/** Provider 态：加载/持久化/metrics/toast */
export function useCashFlowProviderModel(): CashFlowProviderModel {
  const [state, setState] = useState<CashFlowState>(CASH_FLOW_EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);
  const skipNextPersist = useRef(true);

  const metrics = useMemo(() => calculateCashFlowMetrics(state), [state]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const loaded = await loadCashFlow();
        if (!cancelled) setState(loaded);
      } catch (e) {
        console.error(e);
        if (!cancelled) setState(CASH_FLOW_EMPTY_STATE);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextPersist.current) {
      skipNextPersist.current = false;
      return;
    }
    const t = setTimeout(() => {
      saveCashFlow(state).catch((err) => console.error(err));
    }, 450);
    return () => clearTimeout(t);
  }, [state, hydrated]);

  const showToast = useCallback((message: string, type: 'success' | 'warning' = 'success') => {
    if (type === 'warning') toast.warn(message);
    else toast.success(message);
  }, []);

  return { state, setState, hydrated, metrics, showToast };
}

export type CashFlowShellModel = {
  financeInsightsRefresh: number;
  reloadCashFlow: () => Promise<void>;
  refreshControl: ReturnType<typeof usePullToRefresh>['refreshControl'];
  bindSimSave: (handler: () => void) => void;
  simSaveRef: React.MutableRefObject<(() => void) | null>;
  navigateToSection: (tab: Exclude<CashFlowActiveTab, 'dashboard'>) => void;
  headerTitle: string;
  headerSub: string | null;
  router: ReturnType<typeof useRouter>;
};

/** Shell 导航/下拉刷新/模拟保存桥 */
export function useCashFlowShellModel(
  route: CashFlowActiveTab,
  setState: React.Dispatch<React.SetStateAction<CashFlowState>>,
): CashFlowShellModel {
  const router = useRouter();
  const [financeInsightsRefresh, setFinanceInsightsRefresh] = useState(0);
  const simSaveRef = useRef<(() => void) | null>(null);
  const bindSimSave = useCallback((handler: () => void) => {
    simSaveRef.current = handler;
  }, []);

  const reloadCashFlow = useCallback(async () => {
    const loaded = await loadCashFlow();
    setState(loaded);
    setFinanceInsightsRefresh((t) => t + 1);
  }, [setState]);

  const { refreshControl } = usePullToRefresh(reloadCashFlow);

  const headerTitle =
    route === 'dashboard' ? '现金流' : CASH_FLOW_VIEW_TITLES[route as Exclude<CashFlowActiveTab, 'dashboard'>];
  const headerSub =
    route === 'dashboard'
      ? `FREEDOM MODEL · ${new Date().getFullYear()}.${String(new Date().getMonth() + 1).padStart(2, '0')}`
      : CASH_FLOW_VIEW_SUBTITLES[route as Exclude<CashFlowActiveTab, 'dashboard'>] ?? null;

  const navigateToSection = useCallback(
    (tab: Exclude<CashFlowActiveTab, 'dashboard'>) => {
      router.push({
        pathname: '/cash-flow/[section]',
        params: { section: CASH_FLOW_SECTION_SLUGS[tab] },
      });
    },
    [router],
  );

  return {
    financeInsightsRefresh,
    reloadCashFlow,
    refreshControl,
    bindSimSave,
    simSaveRef,
    navigateToSection,
    headerTitle,
    headerSub,
    router,
  };
}
