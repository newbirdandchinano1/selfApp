/** 周复盘网格入口（1.F.1b）：Hook 负责数据与副作用，View 负责展示。 */
import { useWeeklyReviewGrid } from '@/hooks/review/use-weekly-review-grid';
import type { ReviewGridReloadFn } from '@/hooks/review/review-grid-shared';
import { WeeklyReviewGridView as WeeklyReviewGridPureView } from '@/screens/review/weekly-review-grid-view';
import React from 'react';
import type { RefreshControlProps } from 'react-native';

export function WeeklyReviewGridView({
  pageApiKey,
  refreshControl,
  onRegisterReload,
  onSwitchToMonthly,
  onWeekMetaChange,
  embedded = false,
  skipMountReload = false,
  active = true,
}: {
  pageApiKey: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onSwitchToMonthly?: () => void;
  onWeekMetaChange?: (meta: {
    weekStartYmd: string;
    weekRangeLabel: string;
    canEdit: boolean;
  }) => void;
  embedded?: boolean;
  skipMountReload?: boolean;
  active?: boolean;
}) {
  const model = useWeeklyReviewGrid({
    pageApiKey,
    onRegisterReload,
    onWeekMetaChange,
    embedded,
    skipMountReload,
    active,
  });
  return (
    <WeeklyReviewGridPureView
      {...model}
      refreshControl={refreshControl}
      onSwitchToMonthly={onSwitchToMonthly}
    />
  );
}
