/**
 * 复盘 Hub 纯规则（2.F.5）：无 React。
 */
import { parseYmdParts, WEEKDAY_LABELS } from '@/hooks/review/daily-review-grid-helpers';
import { formatReviewHeaderDate, isoWeekNumber } from '@/hooks/review/review-utils';
import { WEEKLY_REVIEW_WEEKDAY_LABELS } from '@/lib/review/weekly-review-settings';

/** 与日复盘 FoldDateTitle motto 同源（Hub 顶栏日标题用）。 */
const DAY_MOTTOS = [
  '宜慢慢收束',
  '宜留一点空白',
  '宜把难事放前面',
  '宜早些睡',
  '宜只做三件事',
  '宜出门走走',
  '宜把话说清楚',
] as const;

function foldDayMotto(ymd: string): string {
  const n = Number(ymd.slice(8, 10)) + Number(ymd.slice(5, 7)) * 31;
  return DAY_MOTTOS[Math.abs(n) % DAY_MOTTOS.length] ?? DAY_MOTTOS[0];
}

export type ReviewHubDailyDateTitle = {
  dateLabel: string;
  weekdayLabel: string;
  subLabel: string;
};

/** 日 tab 顶栏：用选中日的日期标题替换「折页」品牌头。 */
export function buildReviewHubDailyDateTitle(ymd: string): ReviewHubDailyDateTitle {
  const parts = parseYmdParts(ymd);
  if (!parts) {
    return { dateLabel: ymd, weekdayLabel: '', subLabel: foldDayMotto(ymd) };
  }
  return {
    dateLabel: `${parts.month}月${parts.day}日`,
    weekdayLabel: `周${WEEKDAY_LABELS[parts.dow]}`,
    subLabel: `${parts.year} · 第 ${isoWeekNumber(ymd)} 周 · ${foldDayMotto(ymd)}`,
  };
}

export type ReviewHubWeeklyTitle = {
  weekLabel: string;
  subLabel: string;
  tagTone: 'amber' | 'green';
  tagLabel: string;
};

/** 周 tab 顶栏：用「第 N 周」块替换「折页」品牌头（与内容区 weekHead 同源）。 */
export function buildReviewHubWeeklyTitle(params: {
  weekAnchorYmd: string;
  weekRangeLabel: string;
  configuredDow: number | null;
  canEditWeekly: boolean;
}): ReviewHubWeeklyTitle {
  const { weekAnchorYmd, weekRangeLabel, configuredDow, canEditWeekly } = params;
  const weekNo = isoWeekNumber(weekAnchorYmd);
  const configuredDowLabel =
    configuredDow !== null ? WEEKLY_REVIEW_WEEKDAY_LABELS[configuredDow] : undefined;
  const subLabel = `${weekRangeLabel || '本周期'}${
    configuredDowLabel ? ` · 以${configuredDowLabel}为终点` : ''
  }`;
  if (configuredDow === null) {
    return { weekLabel: `第 ${weekNo} 周`, subLabel, tagTone: 'amber', tagLabel: '未设置复盘日' };
  }
  if (canEditWeekly) {
    return { weekLabel: `第 ${weekNo} 周`, subLabel, tagTone: 'green', tagLabel: '今天是复盘日' };
  }
  return { weekLabel: `第 ${weekNo} 周`, subLabel, tagTone: 'amber', tagLabel: '素材积累中' };
}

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
