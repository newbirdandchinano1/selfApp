/**
 * 复盘 Hub 纯规则（2.F.5）：无 React。
 */
import { formatReviewHeaderDate, isoWeekNumber } from '@/hooks/review/review-utils';
import { WEEKLY_REVIEW_WEEKDAY_LABELS } from '@/lib/review/weekly-review-settings';

export const REVIEW_HUB_PAGE_API_KEY = 'tabs/review';

/** 主切换：日 / 周 / 月 三个尺度并列 */
export type ReviewHubScope = 'daily' | 'weekly' | 'monthly';

export const REVIEW_HUB_SCOPE_OPTIONS_BASE = [
  { value: 'daily' as const, label: '日' },
  { value: 'weekly' as const, label: '周' },
  { value: 'monthly' as const, label: '月' },
];

export function clockNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function resolveReviewHubScopeFromFocus(focusParam: string): ReviewHubScope {
  if (focusParam === 'weekly') return 'weekly';
  if (focusParam === 'monthly') return 'monthly';
  return 'daily';
}

export function buildReviewHubWeeklyHint(configuredDow: number | null): string | null {
  if (configuredDow === null) return null;
  const label = WEEKLY_REVIEW_WEEKDAY_LABELS[configuredDow] ?? '';
  return `每${label}复盘`;
}

export function buildReviewHubHeaderSubtitle(params: {
  scope: ReviewHubScope;
  todayYmd: string;
  weekRangeLabel: string;
  monthLabel: string;
}): string {
  const { scope, todayYmd, weekRangeLabel, monthLabel } = params;
  if (scope === 'daily') return formatReviewHeaderDate(todayYmd);
  if (scope === 'weekly') return weekRangeLabel || formatReviewHeaderDate(todayYmd);
  return monthLabel || formatReviewHeaderDate(todayYmd);
}

export function buildReviewHubHeaderDateLabel(params: {
  scope: ReviewHubScope;
  todayYmd: string;
  headerSubtitle: string;
}): string {
  const { scope, todayYmd, headerSubtitle } = params;
  if (scope === 'daily') return `${headerSubtitle} · 第${isoWeekNumber(todayYmd)}周`;
  return headerSubtitle;
}

export function resolveReviewHubInsightsScope(scope: ReviewHubScope): 'weekly' | 'monthly' {
  return scope === 'monthly' ? 'monthly' : 'weekly';
}

export function reviewHubInsightsScopeLabel(insightsScope: 'weekly' | 'monthly'): string {
  return insightsScope === 'monthly' ? '月刊' : '周刊';
}
