/** 周复盘网格入口（1.F.1b）：Hook 负责数据与副作用，View 负责展示。 */
import { useWeeklyReviewGrid } from '@/hooks/review/use-weekly-review-grid';
import { WeeklyReviewGridView as WeeklyReviewGridPureView } from '@/screens/review/weekly-review-grid-view';
import React from 'react';
import type { RefreshControlProps } from 'react-native';

export function WeeklyReviewGridView({
  pageApiKey,
  refreshControl,
  onRegisterReload,
  onSwitchToMonthly,
}: {
  pageApiKey: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: () => Promise<void>) => void;
  onSwitchToMonthly?: () => void;
}) {
  const model = useWeeklyReviewGrid({ pageApiKey, onRegisterReload });
  return (
    <WeeklyReviewGridPureView
      {...model}
      refreshControl={refreshControl}
      onSwitchToMonthly={onSwitchToMonthly}
    />
  );
}