/**
 * 统计明细路由薄壳（2.G.5）：状态在 useFinanceStatsDetailScreen，JSX 在 View。
 */
import { useFinanceStatsDetailScreen } from '@/hooks/finance/use-finance-stats-detail-screen';
import { FinanceStatsDetailScreenView } from '@/screens/finance/finance-stats-detail-screen-view';
import React from 'react';

export default function FinanceStatsDetailScreen() {
  const model = useFinanceStatsDetailScreen();
  return <FinanceStatsDetailScreenView model={model} />;
}
