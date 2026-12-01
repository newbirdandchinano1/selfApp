/**
 * 摄入详情路由薄壳（2.G.6）：状态在 useIntakeRecordDetailScreen，JSX 在 View。
 */
import { useIntakeRecordDetailScreen } from '@/hooks/health/use-intake-record-detail-screen';
import { IntakeRecordDetailScreenView } from '@/screens/health/intake-record-detail-screen-view';
import React from 'react';

export default function IntakeRecordDetailScreen() {
  const model = useIntakeRecordDetailScreen();
  return <IntakeRecordDetailScreenView {...model} />;
}
