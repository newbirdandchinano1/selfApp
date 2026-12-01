/**
 * 财务统计路由薄壳（2.G.4）：状态在 useFinanceStatsScreen，JSX 在 View。
 */
import { useFinanceStatsScreen } from '@/hooks/finance/use-finance-stats-screen';
import { FinanceStatsScreenView } from '@/screens/finance/finance-stats-screen-view';
import React from 'react';

export default function FinanceStatsScreen() {
  const state = useFinanceStatsScreen();
  return <FinanceStatsScreenView {...state} />;
}
