/**
 * 积分记录薄壳（7.C.3）：状态在 usePointsLedgerScreen，JSX 在 View。
 */
import { usePointsLedgerScreen } from '@/hooks/profile/use-points-ledger-screen';
import { PointsLedgerScreenView } from '@/screens/profile/points-ledger-screen-view';
import React from 'react';

export default function PointsLedgerScreen() {
  const model = usePointsLedgerScreen();
  return <PointsLedgerScreenView {...model} />;
}
