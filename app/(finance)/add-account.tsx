/**
 * 添加账户路由薄壳（2.G.4）：状态在 useAddAccountScreen，JSX 在 View。
 */
import { useAddAccountScreen } from '@/hooks/finance/use-add-account-screen';
import { AddAccountScreenView } from '@/screens/finance/add-account-screen-view';
import React from 'react';

export default function AddAccountScreen() {
  const state = useAddAccountScreen();
  return <AddAccountScreenView {...state} />;
}
