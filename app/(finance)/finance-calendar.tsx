/**
 * 财务日历路由薄壳（2.G.4）：状态在 useFinanceCalendarScreen，JSX 在 View。
 */
import { useFinanceCalendarScreen } from '@/hooks/finance/use-finance-calendar-screen';
import { FinanceCalendarScreenView } from '@/screens/finance/finance-calendar-screen-view';
import React from 'react';

export default function FinanceCalendarScreen() {
  const state = useFinanceCalendarScreen();
  return <FinanceCalendarScreenView {...state} />;
}
