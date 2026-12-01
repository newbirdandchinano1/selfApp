/**
 * 摄入历史路由薄壳（2.G.6）：状态在 useIntakeHistoryScreen，JSX 在 View。
 */
import { useIntakeHistoryScreen } from '@/hooks/health/use-intake-history-screen';
import { IntakeHistoryScreenView } from '@/screens/health/intake-history-screen-view';
import React from 'react';

export default function IntakeHistoryScreen() {
  const model = useIntakeHistoryScreen();
  return <IntakeHistoryScreenView {...model} />;
}
