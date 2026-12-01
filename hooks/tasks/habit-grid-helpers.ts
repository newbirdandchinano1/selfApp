import { isHabitSkippedOn } from '@/hooks/bridges/repositories/habits/habit-skip';
import {
  isHabitDayDisplayCompleted,
} from '@/hooks/bridges/repositories/habits/habit-goal';
import { habitKindBadgeLabel, type HabitKind } from '@/hooks/bridges/repositories/habits/habit-kind';
import {
  countTaskHabitPeriodCompletions,
  getTaskHabitTasksViewState,
  hasLocalCheckInsInTaskPeriod,
  parseTaskRepeatPeriod,
} from '@/hooks/bridges/repositories/habits/habit-task-period';
import {
  hasActiveSubHabits,
  type HabitSubItem,
} from '@/hooks/bridges/repositories/habits/habit-sub';

export type HabitSection = {
  id: string;
  title: string;
  items: Array<{
    id: string;
    icon: string;
    name: string;
    note: string | null;
    rewardPoints: number;
    todayCount: number;
    dailyGoal: number | null;
    incrementCap: number | null;
    kind: HabitKind;
    extraData: string | null;
    periodProgress: number | null;
    periodGoal: number | null;
    taskShowPeriodCheck: boolean;
    taskCompletionCount?: number;
    displayCompleted: boolean;
    hasTodayRecord?: boolean;
    hasSubHabits?: boolean;
    subHabits?: HabitSubItem[];
    subHabitCompletedCount?: number;
  }>;
};

export type HabitGridItem = HabitSection['items'][number];

export function habitKindLabel(kind: HabitKind): string {
  return habitKindBadgeLabel(kind);
}

/** 周期配额重复周期 → 卡片徽章短标签 */
export function taskPeriodShortLabel(extraData: string | null): string {
  const period = parseTaskRepeatPeriod(extraData);
  if (period === '每日') return '今日';
  if (period === '每周') return '本周';
  if (period === '每月') return '本月';
  return '本年';
}

/** 任务页小习惯卡片是否已达今日完成态（完成后点击为撤销） */
export function isHabitGridItemCompletedToday(
  item: HabitGridItem,
  logicalTodayYmd: string,
): boolean {
  if (isHabitSkippedOn(item.extraData, logicalTodayYmd)) return true;
  const hasSubs = Boolean(item.hasSubHabits || hasActiveSubHabits(item.extraData));
  if (hasSubs) {
    if (item.kind === 'break') {
      return Boolean(item.displayCompleted) || Boolean(item.hasTodayRecord);
    }
    const total = item.subHabits?.length ?? 0;
    if (total > 0) {
      return (item.subHabitCompletedCount ?? 0) >= total || Boolean(item.displayCompleted);
    }
    return Boolean(item.displayCompleted);
  }
  if (item.kind === 'task') {
    const hasPeriodGoal =
      typeof item.periodGoal === 'number' && Number.isFinite(item.periodGoal) && item.periodGoal > 0;
    if (!hasPeriodGoal) {
      const goal = item.dailyGoal != null && item.dailyGoal > 0 ? item.dailyGoal : 1;
      return Math.max(0, Math.floor(item.todayCount ?? 0)) >= goal;
    }
    return item.taskShowPeriodCheck || Boolean(item.displayCompleted);
  }
  if (
    item.kind === 'build' &&
    item.dailyGoal != null &&
    item.dailyGoal > 0 &&
    item.todayCount < item.dailyGoal
  ) {
    return false;
  }
  return isHabitDayDisplayCompleted({
    kind: item.kind,
    todayCount: item.todayCount,
    dailyGoal: item.dailyGoal,
    hasDayRecord: item.kind === 'break' ? item.hasTodayRecord : undefined,
    ymd: logicalTodayYmd,
    logicalTodayYmd,
  });
}

type HabitCycleTab = '每天' | '每周定期' | '每周N天' | '每月定期' | '每月N天';

const HABIT_CN_WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

type HabitScheduleMeta = {
  activeTab?: HabitCycleTab | string;
  selectedDays?: unknown;
  weeklyNDays?: unknown;
  monthlyFilter?: unknown;
  monthlySpecificDays?: unknown;
  monthlyNDays?: unknown;
};

function parseHabitSchedule(extraData: string | null): HabitScheduleMeta | null {
  if (!extraData) return null;
  try {
    const p = JSON.parse(extraData) as { schedule?: unknown };
    const s = p?.schedule;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
    return s as HabitScheduleMeta;
  } catch {
    return null;
  }
}

/** 逻辑「今天」是否为该习惯循环模式下允许打卡的日历日 */
export function isHabitScheduledToday(extraData: string | null, d: Date = new Date()): boolean {
  const schedule = parseHabitSchedule(extraData);
  const tab = schedule?.activeTab;
  if (!tab || typeof tab !== 'string') return true;

  if (tab === '每天' || tab === '每周N天' || tab === '每月N天') return true;

  if (tab === '每周定期') {
    const selected = Array.isArray(schedule.selectedDays)
      ? schedule.selectedDays.filter((x): x is string => typeof x === 'string')
      : [];
    if (selected.length === 0) return false;
    const label = HABIT_CN_WEEKDAY_LABELS[d.getDay()];
    return selected.includes(label);
  }

  if (tab === '每月定期') {
    const dom = d.getDate();
    const days = Array.isArray(schedule.monthlySpecificDays)
      ? schedule.monthlySpecificDays.filter(
          (n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 31,
        )
      : [];
    if (days.length === 0) return false;
    return days.includes(dom);
  }

  return true;
}

/** 每周/每月「定期」在非打卡日从任务页小习惯列表中隐藏 */
export function isHabitHiddenByCalendarCycleOnTasks(
  extraData: string | null,
  logicalAnchor: Date,
): boolean {
  const schedule = parseHabitSchedule(extraData);
  const tab = schedule?.activeTab;
  if (tab !== '每周定期' && tab !== '每月定期') return false;
  return !isHabitScheduledToday(extraData, logicalAnchor);
}

export function applyHabitCountPatch(
  item: HabitGridItem,
  todayCount: number,
  periodDelta = 0,
  opts?: { hasTodayRecord?: boolean; logicalTodayYmd?: string },
): HabitGridItem {
  const next: HabitGridItem = { ...item, todayCount };
  if (opts?.hasTodayRecord !== undefined) {
    next.hasTodayRecord = opts.hasTodayRecord;
  } else if (item.kind === 'break') {
    next.hasTodayRecord = todayCount > 0 ? true : false;
  }
  if (
    periodDelta !== 0 &&
    item.kind === 'task' &&
    typeof item.periodProgress === 'number' &&
    typeof item.periodGoal === 'number'
  ) {
    const wasMet = item.periodProgress >= item.periodGoal;
    const nextProgress = Math.max(0, Math.min(item.periodGoal, item.periodProgress + periodDelta));
    const nowMet = nextProgress >= item.periodGoal;
    next.periodProgress = nextProgress;
    next.taskShowPeriodCheck = nowMet;
    if (!wasMet && nowMet) {
      next.taskCompletionCount = Math.max(0, (item.taskCompletionCount ?? 0) + 1);
    } else if (wasMet && !nowMet) {
      next.taskCompletionCount = Math.max(0, (item.taskCompletionCount ?? 0) - 1);
    }
  }
  const logicalTodayYmd = opts?.logicalTodayYmd;
  // 周期配额看周期进度；养成/戒除看当日目标
  next.displayCompleted =
    item.kind === 'task'
      ? next.taskShowPeriodCheck
      : isHabitDayDisplayCompleted({
          kind: item.kind,
          todayCount,
          dailyGoal: item.dailyGoal,
          hasDayRecord: item.kind === 'break' ? next.hasTodayRecord : undefined,
          ymd: logicalTodayYmd,
          logicalTodayYmd,
        });
  return next;
}

export function patchHabitSectionsCount(
  sections: HabitSection[],
  habitId: string,
  todayCount: number,
  periodDelta = 0,
  opts?: { hasTodayRecord?: boolean; logicalTodayYmd?: string },
): HabitSection[] {
  return sections.map((sec) => ({
    ...sec,
    items: sec.items.map((it) => {
      if (it.id !== habitId) return it;
      return applyHabitCountPatch(it, todayCount, periodDelta, opts);
    }),
  }));
}

/** 用本地打卡表覆盖网格次数 / 戒除记录态 / 任务周期进度（不打 habits-grid） */
export function overlayHabitSectionsWithLocalCheckIns(
  sections: HabitSection[],
  opts: {
    logicalTodayYmd: string;
    recordFlags: Map<string, boolean>;
    todayCounts: Map<string, number>;
    checkInsMaps: Map<string, Record<string, number>>;
  },
): HabitSection[] {
  const { logicalTodayYmd, recordFlags, todayCounts, checkInsMaps } = opts;
  return sections.map((section) => ({
    ...section,
    items: section.items.map((it) => {
      const hasSub = Boolean(it.hasSubHabits || hasActiveSubHabits(it.extraData));
      const hasLocalToday = todayCounts.has(it.id);
      const localToday = todayCounts.get(it.id);
      const todayCount = hasSub
        ? it.todayCount
        : hasLocalToday
          ? (localToday as number)
          : it.todayCount;
      const hasTodayRecord =
        it.kind === 'break'
          ? recordFlags.get(it.id) ?? (hasLocalToday ? false : todayCount > 0)
          : undefined;
      let periodProgress = it.periodProgress;
      let periodGoal = it.periodGoal;
      let taskShowPeriodCheck = it.taskShowPeriodCheck;
      let taskCompletionCount = it.taskCompletionCount ?? 0;
      if (it.kind === 'task') {
        const localMap = checkInsMaps.get(it.id) ?? {};
        // 首页不拉全量打卡：仅当本周期本地有记录时才用本地重算，否则保留 habits-grid 进度
        const canTrustLocalPeriod = hasLocalCheckInsInTaskPeriod({
          extraData: it.extraData,
          checkIns: localMap,
          logicalYmd: logicalTodayYmd,
        });
        if (!hasSub && canTrustLocalPeriod) {
          const view = getTaskHabitTasksViewState({
            extraData: it.extraData,
            checkIns: localMap,
            logicalYmd: logicalTodayYmd,
          });
          if (view) {
            periodProgress = view.periodProgress;
            periodGoal = view.periodGoal;
            taskShowPeriodCheck = view.showPeriodCheckOnViewDay;
          }
        }
        if (canTrustLocalPeriod) {
          taskCompletionCount = countTaskHabitPeriodCompletions({
            extraData: it.extraData,
            checkIns: localMap,
            logicalYmd: logicalTodayYmd,
          });
        }
      }
      return applyHabitCountPatch(
        {
          ...it,
          periodProgress,
          periodGoal,
          taskShowPeriodCheck,
          taskCompletionCount,
        },
        todayCount,
        0,
        {
          hasTodayRecord,
          logicalTodayYmd,
        },
      );
    }),
  }));
}

/** 周期配额重复周期 → 卡片徽章短标签 */

