/**
 * 日 / 周 / 月复盘主屏入口：按 scope 分发给各自 Grid（周含 metrics/story，日含 streak/reminder，月含翻月）。
 * 维度详情请用 ReviewDimensionDetailScreen(scope)。
 */
import { DailyReviewGridView } from '@/components/review/daily-review-grid-view';
import { MonthlyReviewGridView } from '@/components/review/monthly-review-grid-view';
import { WeeklyReviewGridView } from '@/components/review/weekly-review-grid-view';
import type { ReviewGridReloadFn } from '@/hooks/review/review-grid-shared';
import type { ReviewJournalScope } from '@/lib/repositories/insights/review-journal-store';
import React from 'react';
import type { RefreshControlProps } from 'react-native';

type CommonProps = {
  pageApiKey: string;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  /** Hub 内嵌：隐藏独立顶栏 / 跳过挂载双打 */
  embedded?: boolean;
  /** Hub 内嵌：跳过挂载自动 reload（由 Hub silent 触发） */
  skipMountReload?: boolean;
  /** Hub 常驻栏是否当前可见；默认 true */
  active?: boolean;
};

type DailyProps = CommonProps & {
  scope: 'daily';
  ymd: string;
  onYmdChange: (ymd: string) => void;
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onSwitchToWeekly?: () => void;
};

type WeeklyProps = CommonProps & {
  scope: 'weekly';
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onSwitchToMonthly?: () => void;
  onWeekMetaChange?: (meta: {
    weekStartYmd: string;
    weekRangeLabel: string;
    canEdit: boolean;
  }) => void;
};

type MonthlyProps = CommonProps & {
  scope: 'monthly';
  onRegisterReload?: (reload: ReviewGridReloadFn) => void;
  onMonthLabelChange?: (label: string) => void;
};

export type ReviewJournalScreenProps = DailyProps | WeeklyProps | MonthlyProps;

export function ReviewJournalScreen(props: ReviewJournalScreenProps) {
  const embedded = props.embedded === true;
  const skipMountReload = props.skipMountReload === true || embedded;
  const active = props.active !== false;

  if (props.scope === 'daily') {
    return (
      <DailyReviewGridView
        ymd={props.ymd}
        onYmdChange={props.onYmdChange}
        pageApiKey={props.pageApiKey}
        refreshControl={props.refreshControl}
        onRegisterReload={props.onRegisterReload}
        onSwitchToWeekly={props.onSwitchToWeekly}
        embedded={embedded}
        skipMountReload={skipMountReload}
        active={active}
      />
    );
  }
  if (props.scope === 'weekly') {
    return (
      <WeeklyReviewGridView
        pageApiKey={props.pageApiKey}
        refreshControl={props.refreshControl}
        onRegisterReload={props.onRegisterReload}
        onSwitchToMonthly={props.onSwitchToMonthly}
        onWeekMetaChange={props.onWeekMetaChange}
        embedded={embedded}
        skipMountReload={skipMountReload}
        active={active}
      />
    );
  }
  return (
    <MonthlyReviewGridView
      pageApiKey={props.pageApiKey}
      refreshControl={props.refreshControl}
      onRegisterReload={props.onRegisterReload}
      onMonthLabelChange={props.onMonthLabelChange}
      embedded={embedded}
      skipMountReload={skipMountReload}
      active={active}
    />
  );
}

export type { ReviewJournalScope };
