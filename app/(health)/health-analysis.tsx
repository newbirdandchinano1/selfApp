/**
 * 健康分析路由薄壳（2.G.6）：状态在 useHealthAnalysisScreen，JSX 在 View。
 */
import { useHealthAnalysisScreen } from '@/hooks/health/use-health-analysis-screen';
import { HealthAnalysisScreenView } from '@/screens/health/health-analysis-screen-view';
import React from 'react';

export default function HealthAnalysisScreen() {
  const model = useHealthAnalysisScreen();
  return <HealthAnalysisScreenView {...model} />;
}
