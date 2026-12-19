/** 月复盘网格入口（1.F.1a）：Hook 负责数据与副作用，View 负责展示。 */
import { useMonthlyReviewGrid } from '@/hooks/review/use-monthly-review-grid';
import type { ReviewGridReloadFn } from '@/hooks/review/review-grid-shared';
import { MonthlyReviewGridView as MonthlyReviewGridPureView } from '@/screens/review/monthly-review-grid-view';
import React from 'react';
import type { RefreshControlProps } from 'react-native';

export function MonthlyReviewGridView({
  pageApiKey,
  refreshControl,
  onRegisterReload,
  onMonthLabelChange,
  embedded = false,
  skipMountReload = false,
  active = true,
}: {
  pageApiKey: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onMonthLabelChange?: (label: string) => void;
  embedded?: boolean;
  skipMountReload?: boolean;
  active?: boolean;
}) {
  const model = useMonthlyReviewGrid({
    pageApiKey,
    onRegisterReload,
    onMonthLabelChange,
    embedded,
    skipMountReload,
    active,
  });
  return <MonthlyReviewGridPureView {...model} refreshControl={refreshControl} />;
}
