/**
 * 定时支出路由薄壳（2.G.5）：状态在 useScheduledExpensesScreen，JSX 在 View。
 */
import { useScheduledExpensesScreen } from '@/hooks/finance/use-scheduled-expenses-screen';
import { ScheduledExpensesScreenView } from '@/screens/finance/scheduled-expenses-screen-view';
import React from 'react';

export default function ScheduledExpensesScreen() {
  const model = useScheduledExpensesScreen();
  return <ScheduledExpensesScreenView model={model} />;
}
