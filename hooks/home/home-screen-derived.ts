/**
 * Home Tab 周趋势 / 日期头 / 同步状态纯派生（2.C.4）。
 * 无 React；主 Hook 只 useMemo 调用本文件。
 */
import type { HomeWeeklyTrendItem } from '@/components/home/home-weekly-trend-pane';
import {
  buildWeeklyTrendDeltaText,
  buildWeeklyTrendItems,
  formatLocalYmd,
  type HomeIntakeTargetsSnapshot,
} from '@/hooks/home/home-health-aggregation';
import { addDays } from '@/lib/date';
import type { HealthRecordRow } from '@/lib/repositories/health/health.types';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { getUserDayScheduleKind, getUserDayScheduleLabelZh } from '@/lib/home/user-workout-schedule';
import {
  formatHeaderDate,
  formatWeekNavLabel,
  getWeekDaysFromAnchor,
  isFutureDate,
  pad2,
} from '@/hooks/home/home-screen-helpers';

export type HomeWeekDayItem = ReturnType<typeof getWeekDaysFromAnchor>[number];

export type HomeWeekDaysPages = {
  weekDaysPrev: HomeWeekDayItem[];
  weekDaysCurrent: HomeWeekDayItem[];
  weekDaysNext: HomeWeekDayItem[];
};

/** 周条三页（上/本/下） */
export function buildHomeWeekDaysPages(weekAnchorDate: Date): HomeWeekDaysPages {
  return {
    weekDaysPrev: getWeekDaysFromAnchor(addDays(weekAnchorDate, -7)),
    weekDaysCurrent: getWeekDaysFromAnchor(weekAnchorDate),
    weekDaysNext: getWeekDaysFromAnchor(addDays(weekAnchorDate, 7)),
  };
}

/** 本周有记录的 ymd 集合（周条圆点） */
export function buildHomeWeekRecordYmds(
  healthRecords: ReadonlyArray<Pick<HealthRecordRow, 'record_date'>>,
): Set<string> {
  const set = new Set<string>();
  for (const row of healthRecords) {
    const ymd = typeof row.record_date === 'string' ? row.record_date.slice(0, 10) : '';
    if (ymd) set.add(ymd);
  }
  return set;
}

export type HomeWeeklyTrendDerived = {
  weeklyTrend: HomeWeeklyTrendItem[];
  weeklyTrendDeltaText: string;
};

/** 周趋势柱 + 相对上周完成度文案 */
export function buildHomeWeeklyTrendDerived(params: {
  healthRecords: HealthRecordRow[];
  prevWeekHealthRecords: HealthRecordRow[];
  weekDaysCurrent: { date: Date; label: string }[];
  selectedDate: Date;
  targets: HomeIntakeTargetsSnapshot;
}): HomeWeeklyTrendDerived {
  const { healthRecords, prevWeekHealthRecords, weekDaysCurrent, selectedDate, targets } = params;
  return {
    weeklyTrend: buildWeeklyTrendItems({
      healthRecords,
      weekDays: weekDaysCurrent,
      selectedDate,
      targets,
    }),
    weeklyTrendDeltaText: buildWeeklyTrendDeltaText({
      healthRecords,
      prevWeekHealthRecords,
      targets,
    }),
  };
}

/** 同步状态行：`本地优先 · HH:mm 已同步` */
export function buildHomeSyncStatusLabel(lastSyncedAt: Date | null): string {
  if (!lastSyncedAt) return '本地优先 · 待同步';
  return `本地优先 · ${pad2(lastSyncedAt.getHours())}:${pad2(lastSyncedAt.getMinutes())} 已同步`;
}

/** 健身日/休息日短标签；静坐习惯返回 null */
export function buildHomeTodayScheduleLabel(
  user: UserRow | null,
  calendarTodayYmd: string,
): string | null {
  if (!user) return null;
  const kind = getUserDayScheduleKind(user, calendarTodayYmd);
  if (kind === 'sedentary') return null;
  return getUserDayScheduleLabelZh(kind);
}

export type HomeHeaderChromeDerived = {
  selectedIsToday: boolean;
  dateLabel: string;
  weekNavLabel: string;
  canGoNextWeek: boolean;
  headerEyebrow: string;
  headerStatusDotColor: string;
  headerStatusLine: string;
};

export type BuildHomeHeaderChromeParams = {
  selectedDate: Date;
  calendarTodayYmd: string;
  today: Date;
  weekAnchorDate: Date;
  weekDaysCurrent: { date: Date }[];
  intakeParseLocked: boolean;
  skeletonPending: boolean;
  pageLoadError: string | null;
  quickAddEmpty: boolean;
  pendingIntakeKind: 'ai' | 'photo' | 'quick' | null | undefined;
  healthReminderLine: string | null;
  healthDayBoundary: { hour: number; minute: number };
  todayScheduleLabel: string | null;
  sageColor: string;
};

/** 日期头：标题/眉文/状态行/周导航文案与可否下一周 */
export function buildHomeHeaderChrome(params: BuildHomeHeaderChromeParams): HomeHeaderChromeDerived {
  const {
    selectedDate,
    calendarTodayYmd,
    today,
    weekAnchorDate,
    weekDaysCurrent,
    intakeParseLocked,
    skeletonPending,
    pageLoadError,
    quickAddEmpty,
    pendingIntakeKind,
    healthReminderLine,
    healthDayBoundary,
    todayScheduleLabel,
    sageColor,
  } = params;

  const selectedIsToday = formatLocalYmd(selectedDate) === calendarTodayYmd;
  const dateLabel = formatHeaderDate(selectedDate);
  const weekNavLabel = formatWeekNavLabel(weekDaysCurrent, today);
  const canGoNextWeek = !isFutureDate(addDays(weekAnchorDate, 7), today);

  let headerEyebrow: string;
  if (intakeParseLocked) headerEyebrow = 'HEALTH / PARSING';
  else if (skeletonPending || pageLoadError) headerEyebrow = 'HEALTH / LOADING';
  else if (quickAddEmpty) headerEyebrow = 'HEALTH / QUICK ADD';
  else if (selectedIsToday) headerEyebrow = 'HEALTH / DAILY INTAKE';
  else headerEyebrow = 'TODAY / CONTINUED';

  let headerStatusDotColor: string;
  if (intakeParseLocked) headerStatusDotColor = '#E0A04A';
  else if (pageLoadError) headerStatusDotColor = '#C45C4A';
  else headerStatusDotColor = sageColor;

  let headerStatusLine: string;
  if (intakeParseLocked) {
    headerStatusLine =
      pendingIntakeKind === 'quick' ? '快捷卡写入中 · 请稍候' : 'AI 正在解析 · 请稍候';
  } else if (pageLoadError) {
    headerStatusLine = '云端数据加载失败 · 本地缓存';
  } else if (skeletonPending) {
    headerStatusLine = '正在同步健康数据…';
  } else if (quickAddEmpty) {
    headerStatusLine = '还没有快捷卡，先建一张';
  } else if (selectedIsToday && healthReminderLine) {
    headerStatusLine = healthReminderLine;
  } else {
    const boundaryLabel = `逻辑日 ${pad2(healthDayBoundary.hour)}:${pad2(healthDayBoundary.minute)} 起`;
    if (selectedIsToday) {
      const parts = ['今天'];
      if (todayScheduleLabel) parts.push(todayScheduleLabel);
      parts.push(boundaryLabel);
      headerStatusLine = parts.join(' · ');
    } else {
      headerStatusLine = `记录与趋势 · 逻辑日 ${selectedDate.getMonth() + 1}/${selectedDate.getDate()}`;
    }
  }

  return {
    selectedIsToday,
    dateLabel,
    weekNavLabel,
    canGoNextWeek,
    headerEyebrow,
    headerStatusDotColor,
    headerStatusLine,
  };
}
