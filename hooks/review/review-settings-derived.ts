/**
 * 复盘设置纯规则（2.F.5）：无 React。
 */
import type { ReviewPointsSettings } from '@/lib/review/review-points-settings';

export const REVIEW_SETTINGS_PAGE_API_KEY = 'review-settings';

/** 周一优先的星期顺序（Date.getDay 0=周日） */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const WEEK_CN = ['一', '二', '三', '四', '五', '六', '日'] as const;
export const WEEK_EN = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;

/** 7/14/21/30 天档位对应「七天奖励」的倍数 */
export const STREAK_TIERS = [
  { days: 7, factor: 1 },
  { days: 14, factor: 2 },
  { days: 21, factor: 3 },
  { days: 30, factor: 5 },
] as const;

export function ymdToDate(ymd: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return new Date();
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function buildStreakTierPoints(streak7BonusPoints: number): { days: number; points: number }[] {
  return STREAK_TIERS.map((tier) => ({
    days: tier.days,
    points: Math.round(streak7BonusPoints * tier.factor),
  }));
}

export function buildWeekRewardProgress(params: {
  filledCount: number;
  editableCount: number;
  pointsSettings: ReviewPointsSettings;
}): {
  remainingDays: number;
  progressRatio: number;
  weekEarned: number;
  streakReached: boolean;
} {
  const { filledCount, editableCount, pointsSettings } = params;
  const remainingDays = Math.max(0, editableCount - filledCount);
  const progressRatio = editableCount > 0 ? Math.min(1, filledCount / editableCount) : 0;
  const weekEarned = pointsSettings.enabled
    ? Math.round(filledCount * pointsSettings.dailyRewardPoints)
    : 0;
  const streakReached = pointsSettings.enabled && filledCount >= 7;
  return { remainingDays, progressRatio, weekEarned, streakReached };
}
