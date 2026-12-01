import { useFoldMotionGate } from '@/hooks/fold-motion';
import type { CashFlowMetrics } from '@/hooks/bridges/cash-flow/cash-flow-metrics';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';

import { CashFlowFinanceInsightsProvider } from '../cash-flow-finance-insights';
import { DashboardBody } from './DashboardBody';
import type { NavTab } from './helpers';

export function CashFlowFoldDashboard({
  state,
  metrics,
  onNavigate,
  financeInsightsRefresh,
}: {
  state: CashFlowState;
  metrics: CashFlowMetrics;
  onNavigate: (tab: NavTab) => void;
  financeInsightsRefresh: number;
}) {
  const { animate, motionReady } = useFoldMotionGate();
  const motionOn = animate && motionReady;

  return (
    <CashFlowFinanceInsightsProvider
      cashFlowState={state}
      cashFlowMetrics={metrics}
      refreshSignal={financeInsightsRefresh}>
      <DashboardBody state={state} metrics={metrics} onNavigate={onNavigate} animate={motionOn} />
    </CashFlowFinanceInsightsProvider>
  );
}

/** 供壳层取深色看板底色 */
export const CASH_FLOW_DASH_BG = '#172B24';
