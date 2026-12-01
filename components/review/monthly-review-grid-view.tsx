/** 月复盘网格入口（1.F.1a）：Hook 负责数据与副作用，View 负责展示。 */
import { useMonthlyReviewGrid } from '@/hooks/review/use-monthly-review-grid';
import { MonthlyReviewGridView as MonthlyReviewGridPureView } from '@/screens/review/monthly-review-grid-view';
import React from 'react';
import type { RefreshControlProps } from 'react-native';

export function MonthlyReviewGridView({
  pageApiKey,
  refreshControl,
  onRegisterReload,
  onMonthLabelChange,
}: {
  pageApiKey: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: () => Promise<void>) => void;
  onMonthLabelChange?: (label: string) => void;
}) {
  const model = useMonthlyReviewGrid({ pageApiKey, onRegisterReload, onMonthLabelChange });
  return <MonthlyReviewGridPureView {...model} refreshControl={refreshControl} />;
}
