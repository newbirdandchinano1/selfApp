/**
 * 我的 Tab · 本地 hub 聚合（3.B.5）：非 page-api。
 * 只读 repositories / 纯组装 DTO；禁止打 REST、禁止 React。
 * 拉数灌库走 profile-page-api；本文件由 hooks/profile aggregation 消费。
 */
import {
  formatDietaryPrefsSummary,
  isDietaryPrefsEmpty,
  loadDietaryPrefs,
  type DietaryPrefs,
} from '@/lib/home/dietary-prefs';
import { getDatabase } from '@/lib/database';
import { acceptanceProgress, parseAcceptanceCriteria } from '@/lib/life-road/life-road-acceptance';
import { currentCalendarYear } from '@/lib/life-road/life-road-limits';
import {
  currentCalendarMonth,
} from '@/lib/life-road/life-road-node-model';
import {
  EMPTY_MONTH_PROJECT_PROGRESS,
  loadMonthProjectProgress,
  type MonthProjectProgress,
} from '@/lib/life-road/month-project-progress';
import type {
  RoadWeekTaskTreeAcceptance,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import {
  buildRoadMindMap,
  resolveYearFocusDetail,
  resolveYearFocusLine,
  type YearFocusKind,
} from '@/lib/life-road/life-road-tree';
import { getHabitCheckInWeekMeta } from '@/lib/repositories/habits/habit-check-in';
import { listDailyReviewsBetween } from '@/lib/repositories/insights/daily-review-journal';
import { getWeeklyReviewJournalByWeek } from '@/lib/repositories/insights/weekly-review-journal';
import { getCurrentWeekRange } from '@/lib/repositories/insights/weekly-review';
import { listWeightLogsLastNDays } from '@/lib/repositories/health/weight-log';
import { getLifeDirectionLocal } from '@/lib/repositories/life-road/life-direction';
import { getLifeRoadNodesLocal } from '@/lib/repositories/life-road/life-road-node';
import { getPointsEarnedAndSpentBetween } from '@/lib/repositories/points/points';
import { countAllProjectCompletionLogs } from '@/lib/repositories/projects/project-completion-logs';
import { countDoneTasksCompletedBetween } from '@/lib/repositories/tasks/task';
import { listWishBoardItems } from '@/lib/repositories/wish-board/wish-board';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { roundPoints } from '@/lib/reward-points';
import {
  EMPTY_ROAD_WEEK_PREVIEW,
  listLinkedProjectsForRoadHub,
  loadProfileRoadWeekPreview,
  projectsByMonthIdFromLinked,
  type ProfileRoadWeekPreview,
} from '@/lib/profile/profile-road-week';

export type ProfileCompletenessItem = {
  key: 'birthday' | 'height' | 'weight' | 'persona' | 'dietary';
  label: string;
  filled: boolean;
  tab: 'basic' | 'persona' | 'body';
};

export type ProfileWishProgress = {
  nearestWishTitle: string | null;
  nearestWishCost: number;
  pointsBalance: number;
  pointsNeeded: number;
  canRedeemNearest: boolean;
  /** 余额足以兑换的在售心愿件数 */
  redeemableCount: number;
  weekEarned: number;
  weekSpent: number;
};

export type ProfileWeekRhythm = {
  weekStartYmd: string;
  weekEndYmd: string;
  habitCheckInTotal: number;
  /** 习惯 × 已过天数，用于「9 / 11」分母 */
  habitExpectedSlots: number;
  activeHabitCount: number;
  habitCheckInRatePercent: number;
  tasksCompleted: number;
  /** 较上周任务完成数差；无上周数据时为 null */
  tasksDeltaVsLastWeek: number | null;
  dailyReviewDays: number;
  daysElapsedInclusive: number;
  weeklyReviewDone: boolean;
  /** 本周一至日：是否有日复盘；长度 7 */
  dayStrip: boolean[];
  /** 今天在 strip 中的下标，未落在本周则为 -1 */
  todayStripIndex: number;
};

export type ProfileWeightTrend = {
  latestKg: number | null;
  points: { ymd: string; weight_kg: number }[];
  /** 近 30 天首末体重差（末 − 首）；不足 2 点为 null */
  deltaKg: number | null;
  lastRecordYmd: string | null;
};

export type ProfileArchiveSummary = {
  goal: string;
  lifestyle: string;
  workoutDaysLabel: string;
  personaFilled: boolean;
  personaCharCount: number;
  dietarySummary: string;
  dietaryEmpty: boolean;
};

/** 资料待完善芯片（设计稿：画像 / 饮食 / 生日 / 身高体重） */
export type ProfileFillChip = {
  key: 'persona' | 'dietary' | 'birthday' | 'body';
  label: string;
  filled: boolean;
  tab: 'basic' | 'persona' | 'body';
};

/** 我的页道路摘要：空态用方向/焦点；有内容时主展本周推进树 */
export type ProfileRoadHub = {
  direction: string | null;
  /** 当前月 / 季 / 年目标短句，择一 */
  yearFocus: string | null;
  /** 焦点层级（有 yearFocus 时有值） */
  focusKind: YearFocusKind | null;
  /** 「今年焦点」旁短标签，如「11月航标」 */
  focusTag: string | null;
  /** 卡片右上角 glance，如「11 月 · 月目标」 */
  glance: string | null;
  /** 焦点验收进度；无验收标准时 total=0 */
  focusDone: number;
  focusTotal: number;
  /** 高于今年的节点条数（多年 + 更远） */
  aboveYearCount: number;
  /** 今年年/季/月节点数（未放弃） */
  yearNodeCount: number;
  /** 今年已抵达节点数 */
  arrivedCount: number;
  /** 有内容的月（1–12），供道路卡空态判断 */
  monthsWithContent: number[];
  /** 本周推进日期区间文案，如 12/8–12/14 */
  weekRangeLabel: string | null;
  weekDone: number;
  weekTotal: number;
  weekEmptyReason: RoadWeekTasksEmptyReason;
  /** 本周推进树（任务预览已截断） */
  weekTree: RoadWeekTaskTreeAcceptance[];
  /** 任务数超过卡片预览上限 */
  weekHasMore: boolean;
  /** 本月目标绑定项目的任务综合进度 */
  monthProjectProgress: MonthProjectProgress;
  /** 读缓存失败时非空；UI 显示错误+重试，不编造清单 */
  error: string | null;
};

export type ProfileHubStats = {
  completeness: ProfileCompletenessItem[];
  /** 设计稿四枚芯片 */
  fillChips: ProfileFillChip[];
  filledCount: number;
  totalCount: number;
  completenessPercent: number;
  missingCount: number;
  /** 生日推算西式星座；无生日为 null */
  zodiacLabel: string | null;
  wish: ProfileWishProgress;
  week: ProfileWeekRhythm;
  weightTrend: ProfileWeightTrend;
  archive: ProfileArchiveSummary;
  dietary: DietaryPrefs;
  road: ProfileRoadHub;
  menuCounts: {
    completionLogs: number;
    memos: number;
    recipes: number;
  };
};

function weekFieldsFromPreview(week: ProfileRoadWeekPreview): Pick<
  ProfileRoadHub,
  | 'weekRangeLabel'
  | 'weekDone'
  | 'weekTotal'
  | 'weekEmptyReason'
  | 'weekTree'
  | 'weekHasMore'
> {
  return {
    weekRangeLabel: week.weekRangeLabel,
    weekDone: week.weekDone,
    weekTotal: week.weekTotal,
    weekEmptyReason: week.weekEmptyReason,
    weekTree: week.weekTree,
    weekHasMore: week.hasMore,
  };
}

const EMPTY_ROAD: ProfileRoadHub = {
  direction: null,
  yearFocus: null,
  focusKind: null,
  focusTag: null,
  glance: null,
  focusDone: 0,
  focusTotal: 0,
  aboveYearCount: 0,
  yearNodeCount: 0,
  arrivedCount: 0,
  monthsWithContent: [],
  ...weekFieldsFromPreview(EMPTY_ROAD_WEEK_PREVIEW),
  monthProjectProgress: EMPTY_MONTH_PROJECT_PROGRESS,
  error: null,
};

/** 从本地缓存组装道路 hub；失败不抛，写入 error */
async function loadRoadHub(): Promise<ProfileRoadHub> {
  try {
    const [direction, nodes, linked] = await Promise.all([
      getLifeDirectionLocal(),
      getLifeRoadNodesLocal(),
      listLinkedProjectsForRoadHub().catch(() => []),
    ]);
    const projectsByMonthId = projectsByMonthIdFromLinked(linked);
    const model = buildRoadMindMap(nodes, projectsByMonthId);
    const focus = resolveYearFocusDetail(model);
    const progress = focus?.node
      ? acceptanceProgress(parseAcceptanceCriteria(focus.node.extra_data))
      : { done: 0, total: 0 };
    const cy = currentCalendarYear();
    const yearScoped = nodes.filter(
      (n) =>
        (n.kind === 'year' || n.kind === 'quarter' || n.kind === 'month') &&
        n.calendar_year === cy &&
        n.status !== 'dropped',
    );
    const currentYearBranch = model.years.find((y) => y.isCurrent) ?? model.years[0];
    const yearMonths = (currentYearBranch?.quarters ?? []).flatMap((q) => q.months);
    const monthsWithContent = yearMonths
      .filter((m) => Boolean(m.node?.title?.trim()) || m.projects.length > 0)
      .map((m) => m.month);
    const week = await loadProfileRoadWeekPreview(model, linked).catch(() => EMPTY_ROAD_WEEK_PREVIEW);
    const cm = currentCalendarMonth();
    const currentMonthSlot = yearMonths.find((m) => m.month === cm);
    const monthProjectProgress = await loadMonthProjectProgress(
      (currentMonthSlot?.projects ?? []).map((p) => p.id),
    ).catch(() => EMPTY_MONTH_PROJECT_PROGRESS);
    return {
      direction: direction?.body?.trim() || null,
      yearFocus: focus?.title ?? resolveYearFocusLine(model),
      focusKind: focus?.kind ?? null,
      focusTag: focus?.focusTag ?? null,
      glance: focus?.glance ?? null,
      focusDone: progress.done,
      focusTotal: progress.total,
      aboveYearCount: model.aboveYear.length,
      yearNodeCount: yearScoped.length,
      arrivedCount: yearScoped.filter((n) => n.status === 'arrived').length,
      monthsWithContent,
      ...weekFieldsFromPreview(week),
      monthProjectProgress,
      error: null,
    };
  } catch (e) {
    if (__DEV__) console.warn('[profile-hub] road load failed', e);
    return {
      ...EMPTY_ROAD,
      error: e instanceof Error ? e.message : '道路加载失败',
    };
  }
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function localYmd(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseWorkoutDays(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((d): d is string => typeof d === 'string' && d.trim().length > 0);
  } catch {
    return [];
  }
}

function daysInclusive(startYmd: string, endYmd: string): number {
  const [ys, ms, ds] = startYmd.split('-').map(Number);
  const [ye, me, de] = endYmd.split('-').map(Number);
  const a = new Date(ys, (ms ?? 1) - 1, ds ?? 1);
  const b = new Date(ye, (me ?? 1) - 1, de ?? 1);
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);
  return Math.max(1, diff + 1);
}

function buildCompleteness(user: UserRow | null, dietaryEmpty: boolean): ProfileCompletenessItem[] {
  return [
    {
      key: 'birthday',
      label: '生日',
      filled: Boolean(user?.birthday?.trim()),
      tab: 'basic',
    },
    {
      key: 'height',
      label: '身高',
      filled: Boolean(user && user.height > 0),
      tab: 'body',
    },
    {
      key: 'weight',
      label: '体重',
      filled: Boolean(user && user.weight > 0),
      tab: 'body',
    },
    {
      key: 'persona',
      label: '人物画像',
      filled: Boolean(user?.persona_portrait?.trim()),
      tab: 'persona',
    },
    {
      key: 'dietary',
      label: '饮食偏好',
      filled: !dietaryEmpty,
      tab: 'body',
    },
  ];
}

function buildFillChips(user: UserRow | null, dietaryEmpty: boolean): ProfileFillChip[] {
  return [
    {
      key: 'persona',
      label: '人物画像',
      filled: Boolean(user?.persona_portrait?.trim()),
      tab: 'persona',
    },
    {
      key: 'dietary',
      label: '饮食偏好',
      filled: !dietaryEmpty,
      tab: 'body',
    },
    {
      key: 'birthday',
      label: '生日',
      filled: Boolean(user?.birthday?.trim()),
      tab: 'basic',
    },
    {
      key: 'body',
      label: '身高体重',
      filled: Boolean(user && user.height > 0 && user.weight > 0),
      tab: 'body',
    },
  ];
}

/** 西式星座中文名（按月日） */
export function zodiacLabelFromBirthday(birthday: string | null | undefined): string | null {
  const raw = birthday?.trim();
  if (!raw || raw.length < 10) return null;
  const m = Number(raw.slice(5, 7));
  const d = Number(raw.slice(8, 10));
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const names = [
    '摩羯座',
    '水瓶座',
    '双鱼座',
    '白羊座',
    '金牛座',
    '双子座',
    '巨蟹座',
    '狮子座',
    '处女座',
    '天秤座',
    '天蝎座',
    '射手座',
  ];
  /** 当月此日（含）起进入下一星座 */
  const nextStarts = [20, 19, 21, 20, 21, 22, 23, 23, 23, 24, 23, 22];
  const idx = d < nextStarts[m - 1] ? (m + 11) % 12 : m % 12;
  return names[idx];
}

function addDaysYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + delta);
  return localYmd(dt);
}

function formatMd(ymd: string): string {
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  return `${m}.${String(d).padStart(2, '0')}`;
}

/** 激励卡：最近可兑换心愿、可兑件数、本周积分收支。与 hub.wish 同一套算法。 */
export async function loadProfileWishProgress(pointsBalance: number): Promise<ProfileWishProgress> {
  const { startYmd, endYmd } = getCurrentWeekRange();
  const [wishItems, weekPoints] = await Promise.all([
    listWishBoardItems().catch(() => []),
    getPointsEarnedAndSpentBetween(startYmd, endYmd),
  ]);
  const activeWishes = (wishItems ?? []).filter((w) => w.status === 'active');
  const priced = activeWishes
    .map((w) => ({ title: w.title.trim() || '未命名心愿', cost: roundPoints(w.cost_points) }))
    .filter((w) => w.cost > 0)
    .sort((a, b) => a.cost - b.cost);
  const nearest = priced[0] ?? null;
  const balance = roundPoints(pointsBalance);
  const nearestCost = nearest?.cost ?? 0;
  const pointsNeeded = nearest ? Math.max(0, roundPoints(nearestCost - balance)) : 0;
  return {
    nearestWishTitle: nearest?.title ?? null,
    nearestWishCost: nearestCost,
    pointsBalance: balance,
    pointsNeeded,
    canRedeemNearest: Boolean(nearest && pointsNeeded <= 0),
    redeemableCount: priced.filter((w) => w.cost <= balance).length,
    weekEarned: weekPoints.earned,
    weekSpent: weekPoints.spent,
  };
}

export function formatWeekRangeLabel(startYmd: string, endYmd: string): string {
  return `${formatMd(startYmd)} – ${formatMd(endYmd)}`;
}

export async function loadProfileHubStats(
  user: UserRow | null,
  pointsBalance: number,
): Promise<ProfileHubStats> {
  const { startYmd, endYmd } = getCurrentWeekRange();
  const todayYmd = localYmd();
  const elapsedEnd = todayYmd < endYmd ? todayYmd : endYmd;
  const daysElapsedInclusive = daysInclusive(startYmd, elapsedEnd);

  const dietary = await loadDietaryPrefs();
  const dietaryEmpty = isDietaryPrefsEmpty(dietary);

  const lastWeekStart = addDaysYmd(startYmd, -7);
  const lastWeekEnd = addDaysYmd(startYmd, -1);

  const [
    wish,
    weightLogs,
    dailyReviews,
    weeklyJournal,
    habitMeta,
    tasksDone,
    lastWeekTasks,
    road,
    menuCounts,
  ] = await Promise.all([
    loadProfileWishProgress(pointsBalance),
    listWeightLogsLastNDays(30, todayYmd).catch(() => []),
    listDailyReviewsBetween(startYmd, endYmd).catch(() => []),
    getWeeklyReviewJournalByWeek(startYmd).catch(() => null),
    getHabitCheckInWeekMeta(startYmd, elapsedEnd).catch(() => ({ checkIns: 0, habits: 0 })),
    countDoneTasksCompletedBetween(startYmd, elapsedEnd).catch(() => 0),
    countDoneTasksCompletedBetween(lastWeekStart, lastWeekEnd).catch(() => 0),
    loadRoadHub(),
    loadMenuCounts(),
  ]);

  const expectedSlots = Math.max(1, habitMeta.habits * daysElapsedInclusive);
  const habitRate = Math.min(100, Math.round((habitMeta.checkIns / expectedSlots) * 100));

  const reviewDays = new Set(
    (dailyReviews ?? []).map((r) => r.record_date_ymd).filter(Boolean),
  );
  const dayStrip = Array.from({ length: 7 }, (_, i) => reviewDays.has(addDaysYmd(startYmd, i)));
  let todayStripIndex = -1;
  for (let i = 0; i < 7; i++) {
    if (addDaysYmd(startYmd, i) === todayYmd) {
      todayStripIndex = i;
      break;
    }
  }

  const latestFromLog = weightLogs.length ? weightLogs[weightLogs.length - 1] : null;
  const latestKg =
    latestFromLog != null
      ? latestFromLog.weight_kg
      : user && user.weight > 0
        ? user.weight
        : null;
  const weightPoints = (weightLogs ?? []).map((r) => ({
    ymd: r.recorded_ymd,
    weight_kg: r.weight_kg,
  }));
  const weightDeltaKg =
    weightPoints.length >= 2
      ? Math.round(
          (weightPoints[weightPoints.length - 1].weight_kg - weightPoints[0].weight_kg) * 10,
        ) / 10
      : null;

  const workoutDays = parseWorkoutDays(user?.workout_days);
  const completeness = buildCompleteness(user, dietaryEmpty);
  const fillChips = buildFillChips(user, dietaryEmpty);
  const filledCount = completeness.filter((c) => c.filled).length;
  const totalCount = completeness.length;
  const personaText = user?.persona_portrait?.trim() ?? '';

  return {
    completeness,
    fillChips,
    filledCount,
    totalCount,
    completenessPercent: totalCount === 0 ? 0 : Math.round((filledCount / totalCount) * 100),
    missingCount: totalCount - filledCount,
    zodiacLabel: zodiacLabelFromBirthday(user?.birthday),
    wish,
    week: {
      weekStartYmd: startYmd,
      weekEndYmd: endYmd,
      habitCheckInTotal: habitMeta.checkIns,
      habitExpectedSlots: expectedSlots,
      activeHabitCount: habitMeta.habits,
      habitCheckInRatePercent: habitMeta.habits === 0 ? 0 : habitRate,
      tasksCompleted: tasksDone,
      tasksDeltaVsLastWeek: tasksDone - lastWeekTasks,
      dailyReviewDays: reviewDays.size,
      daysElapsedInclusive,
      weeklyReviewDone: Boolean(weeklyJournal),
      dayStrip,
      todayStripIndex,
    },
    weightTrend: {
      latestKg,
      points: weightPoints,
      deltaKg: weightDeltaKg,
      lastRecordYmd: latestFromLog?.recorded_ymd ?? null,
    },
    archive: {
      goal: (user?.goal ?? '无').trim() || '无',
      lifestyle: (user?.lifestyle ?? '').trim() || '未设置',
      workoutDaysLabel: workoutDays.length ? workoutDays.join(' / ') : '未设置',
      personaFilled: personaText.length > 0,
      personaCharCount: personaText.length,
      dietarySummary: formatDietaryPrefsSummary(dietary),
      dietaryEmpty,
    },
    dietary,
    road,
    menuCounts,
  };
}

/** memos / recipes 尚无独立 repository（留给 3.C）；仅角标 COUNT */
async function loadMenuCounts(): Promise<ProfileHubStats['menuCounts']> {
  const empty = { completionLogs: 0, memos: 0, recipes: 0 };
  try {
    const db = await getDatabase();
    if (!db) return empty;
    const [logs, memos, recipes] = await Promise.all([
      countAllProjectCompletionLogs().catch(() => 0),
      db
        .getFirstAsync<{ c: number }>(
          `SELECT COUNT(*) AS c FROM memos WHERE sync_status != 'pending_delete'`,
        )
        .catch(() => ({ c: 0 })),
      db
        .getFirstAsync<{ c: number }>(
          `SELECT COUNT(*) AS c FROM recipe_items WHERE sync_status != 'pending_delete'`,
        )
        .catch(() => ({ c: 0 })),
    ]);
    return {
      completionLogs: Number(logs ?? 0),
      memos: Number(memos?.c ?? 0),
      recipes: Number(recipes?.c ?? 0),
    };
  } catch {
    return empty;
  }
}
