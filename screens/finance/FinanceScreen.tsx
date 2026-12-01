import { useFinanceScreen } from '@/hooks/finance/use-finance-screen';
import { FinanceScreenView } from '@/screens/finance/finance-screen-view';
import React from 'react';

/** 财务 Tab 组装页：状态/副作用在 Hook，JSX 在 View。 */
export default function FinanceScreen() {
  const state = useFinanceScreen();
  return <FinanceScreenView {...state} />;
}
