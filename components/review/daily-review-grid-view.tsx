/** 日复盘网格入口（1.F.1c）：Hook 负责数据与副作用，View 负责展示。 */
import { useDailyReviewGrid } from '@/hooks/review/use-daily-review-grid';
import { DailyReviewGridView as DailyReviewGridPureView } from '@/screens/review/daily-review-grid-view';
import React from 'react';
import type { RefreshControlProps } from 'react-native';

export function DailyReviewGridView({
  ymd,
  onYmdChange,
  pageApiKey,
  refreshControl,
  onRegisterReload,
  onSwitchToWeekly,
  focusEmpty = false,
  embedded = false,
}: {
  ymd: string;
  onYmdChange?: (ymd: string) => void;
  pageApiKey: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: () => Promise<void>) => void;
  onSwitchToWeekly?: () => void;
  focusEmpty?: boolean;
  /** Hub 一级页内嵌时隐藏独立顶栏，避免与 Hub 头叠两层 */
  embedded?: boolean;
}) {
  const model = useDailyReviewGrid({
    ymd,
    onYmdChange,
    pageApiKey,
    onRegisterReload,
    onSwitchToWeekly,
    focusEmpty,
  });
  return <DailyReviewGridPureView {...model} refreshControl={refreshControl} embedded={embedded} />;
}