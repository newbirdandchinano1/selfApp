/** 日复盘网格入口（1.F.1c）：Hook 负责数据与副作用，View 负责展示。 */
import { useDailyReviewGrid } from '@/hooks/review/use-daily-review-grid';
import type { ReviewGridReloadFn } from '@/hooks/review/review-grid-shared';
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
  skipMountReload = false,
  active = true,
}: {
  ymd: string;
  onYmdChange?: (ymd: string) => void;
  pageApiKey: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onSwitchToWeekly?: () => void;
  focusEmpty?: boolean;
  /** Hub 一级页内嵌时隐藏独立顶栏，避免与 Hub 头叠两层 */
  embedded?: boolean;
  /** Hub 内嵌：跳过挂载自动 reload */
  skipMountReload?: boolean;
  /** Hub 常驻栏是否当前可见 */
  active?: boolean;
}) {
  const model = useDailyReviewGrid({
    ymd,
    onYmdChange,
    pageApiKey,
    onRegisterReload,
    onSwitchToWeekly,
    focusEmpty,
    embedded,
    skipMountReload,
    active,
  });
  return <DailyReviewGridPureView {...model} refreshControl={refreshControl} embedded={embedded} />;
}