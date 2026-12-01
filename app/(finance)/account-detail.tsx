/**
 * 账户详情路由薄壳（2.G.4）：状态在 useAccountDetailScreen，JSX 在 View。
 */
import { useAccountDetailScreen } from '@/hooks/finance/use-account-detail-screen';
import { AccountDetailScreenView } from '@/screens/finance/account-detail-screen-view';
import React from 'react';

export default function AccountDetailScreen() {
  const state = useAccountDetailScreen();
  return <AccountDetailScreenView {...state} />;
}
