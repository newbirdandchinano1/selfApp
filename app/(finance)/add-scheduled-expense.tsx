/**
 * 添加定期支出路由薄壳（2.G.4）：状态在 useAddScheduledExpenseScreen，JSX 在 View。
 */
import { useAddScheduledExpenseScreen } from '@/hooks/finance/use-add-scheduled-expense-screen';
import { AddScheduledExpenseScreenView } from '@/screens/finance/add-scheduled-expense-screen-view';
import React from 'react';

export default function AddScheduledExpenseScreen() {
  const state = useAddScheduledExpenseScreen();
  return <AddScheduledExpenseScreenView {...state} />;
}
