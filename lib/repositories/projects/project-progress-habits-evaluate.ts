/**
 * 项目进度燃料 · 评价 / 燃料口径（3.C.4）。
 */
import { getCheckInsMapByHabitId } from '@/lib/repositories/habits/habit-check-in';
import {
  computeBuildExpectedGoalProgress,
  computeConsecutiveGoalMetDays,
  formatBuildExpectedGoalShort,
  isBreakHabitDayCompleted,
  isHabitDayGoalMet,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
} from '@/lib/repositories/habits/habit-goal';
import { parseHabitKind } from '@/lib/repositories/habits/habit-kind';
import { getHabitById } from '@/lib/repositories/habits/habit';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import { getLogicalLocalYmd, loadTasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import type { ProjectRow } from './project.types';
import {
  filterCheckInsSinceYmd,
  parseProgressHabitBindings,
  PROGRESS_HABIT_TARGET_DAYS_MAX,
  PROGRESS_HABIT_TARGET_DAYS_MIN,
  resolveBindingSinceYmd,
  type ProgressFuelMode,
  type ProjectProgressHabitBinding,
  type ProjectProgressHabitBindingCheck,
  type ProjectProgressHabitsEvaluation,
} from './project-progress-habits-bindings';

export function isHabitDayCountedForProjectProgress(
  habit: Pick<HabitRow, 'extra_data'>,
  opts: {
    todayCount: number;
    hasDayRecord: boolean;
    ymd: string;
    logicalTodayYmd: string;
  },
): boolean {
  const kind = parseHabitKind(habit.extra_data);
  const dailyGoal = parseHabitDailyGoal(habit.extra_data, kind);
  if (kind === 'break') {
    return isBreakHabitDayCompleted({
      todayCount: opts.todayCount,
      dailyGoal,
      hasDayRecord: opts.hasDayRecord,
      ymd: opts.ymd,
      logicalTodayYmd: opts.logicalTodayYmd,
    });
  }
  return isHabitDayGoalMet({
    kind,
    todayCount: opts.todayCount,
    dailyGoal,
    hasDayRecord: opts.hasDayRecord,
    ymd: opts.ymd,
    logicalTodayYmd: opts.logicalTodayYmd,
  });
}

/** 回退：习惯打卡表中达标天数（一天最多计 1） */
export function countHabitProgressGoalMetDays(
  habit: Pick<HabitRow, 'extra_data'>,
  checkIns: Record<string, number>,
  logicalTodayYmd: string,
): number {
  let days = 0;
  for (const ymd of Object.keys(checkIns)) {
    const todayCount = Math.max(0, Math.floor(Number(checkIns[ymd]) || 0));
    const hasDayRecord = Object.prototype.hasOwnProperty.call(checkIns, ymd);
    if (
      isHabitDayCountedForProjectProgress(habit, {
        todayCount,
        hasDayRecord,
        ymd,
        logicalTodayYmd,
      })
    ) {
      days += 1;
    }
  }
  return days;
}

export type HabitNativeProgressFuel = {
  mode: Exclude<ProgressFuelMode, 'fallback_days'>;
  target: number;
  unitLabel: string;
  kindLabel: string;
  /** 如「21 天」「连续 30 天」「100 次」 */
  goalShort: string;
};

/** 从习惯自身目标解析进度燃料口径；无则 null（选择器应排除） */
export function resolveHabitNativeProgressFuel(
  habit: Pick<HabitRow, 'extra_data'>,
): HabitNativeProgressFuel | null {
  const kind = parseHabitKind(habit.extra_data);
  if (kind === 'build') {
    const expected = parseBuildHabitExpectedGoal(habit.extra_data);
    if (!expected) return null;
    const mode: HabitNativeProgressFuel['mode'] =
      expected.type === 'times'
        ? 'build_times'
        : expected.type === 'consecutive_days'
          ? 'build_consecutive'
          : 'build_days';
    return {
      mode,
      target: expected.value,
      unitLabel: expected.type === 'times' ? '次' : '天',
      kindLabel: '养成',
      goalShort: formatBuildExpectedGoalShort(expected),
    };
  }
  if (kind === 'break') {
    const consecutive = parseHabitConsecutiveTargetDays(habit.extra_data);
    if (consecutive == null) return null;
    return {
      mode: 'break_consecutive',
      target: consecutive,
      unitLabel: '天',
      kindLabel: '戒除',
      goalShort: `连续 ${consecutive} 天`,
    };
  }
  return null;
}

/** 绑定时写入的 target_days 快照（优先习惯自身目标） */
export function snapshotProgressTargetDaysForHabit(
  habit: Pick<HabitRow, 'extra_data'>,
  fallback = 21,
): number {
  const native = resolveHabitNativeProgressFuel(habit);
  if (native) {
    return Math.min(
      PROGRESS_HABIT_TARGET_DAYS_MAX,
      Math.max(PROGRESS_HABIT_TARGET_DAYS_MIN, native.target),
    );
  }
  return Math.min(
    PROGRESS_HABIT_TARGET_DAYS_MAX,
    Math.max(PROGRESS_HABIT_TARGET_DAYS_MIN, fallback),
  );
}

function evaluateOneBinding(params: {
  binding: ProjectProgressHabitBinding;
  habit: HabitRow | null;
  checkIns: Record<string, number>;
  logicalTodayYmd: string;
  projectCreatedAt?: string | null;
}): ProjectProgressHabitBindingCheck {
  const { binding, habit, checkIns, logicalTodayYmd, projectCreatedAt } = params;
  const sinceYmd = resolveBindingSinceYmd(binding, projectCreatedAt);
  const windowedCheckIns = filterCheckInsSinceYmd(checkIns, sinceYmd);

  if (!habit) {
    return {
      habitId: binding.habitId,
      title: '未知习惯',
      kind: 'unknown',
      mode: 'fallback_days',
      kindLabel: '习惯',
      progressCaption: `达标日 0/${binding.targetDays} 天`,
      unitLabel: '天',
      targetDays: binding.targetDays,
      doneDays: 0,
      missing: true,
      ratio: 0,
    };
  }

  const kind = parseHabitKind(habit.extra_data);
  const dailyGoal = parseHabitDailyGoal(habit.extra_data, kind);
  const native = resolveHabitNativeProgressFuel(habit);
  const title = habit.name.trim() || '未命名习惯';

  let mode: ProgressFuelMode = 'fallback_days';
  let target = binding.targetDays;
  let done = 0;
  let unitLabel = '天';
  let kindLabel = kind === 'break' ? '戒除' : kind === 'build' ? '养成' : '习惯';

  if (native) {
    mode = native.mode;
    target = native.target;
    unitLabel = native.unitLabel;
    kindLabel = native.kindLabel;
    if (native.mode === 'break_consecutive') {
      done = computeConsecutiveGoalMetDays({
        checkIns: windowedCheckIns,
        endYmd: logicalTodayYmd,
        kind: 'break',
        dailyGoal,
        logicalTodayYmd,
        maxLookback: Math.max(target, 1),
        minYmd: sinceYmd ?? null,
      });
    } else {
      const expected = parseBuildHabitExpectedGoal(habit.extra_data)!;
      done = computeBuildExpectedGoalProgress({
        expectedGoal: expected,
        checkIns: windowedCheckIns,
        dailyGoal,
        endYmd: logicalTodayYmd,
        kind: 'build',
      });
    }
  } else {
    done = countHabitProgressGoalMetDays(habit, windowedCheckIns, logicalTodayYmd);
  }

  const cappedDone = Math.min(target, Math.max(0, done));
  const ratio = target > 0 ? Math.min(1, cappedDone / target) : 0;
  const progressCaption =
    mode === 'break_consecutive' || mode === 'build_consecutive'
      ? `${kindLabel}连续 ${cappedDone}/${target} ${unitLabel}`
      : mode === 'build_times'
        ? `${kindLabel} ${cappedDone}/${target} ${unitLabel}`
        : mode === 'fallback_days'
          ? `达标日 ${cappedDone}/${target} ${unitLabel}`
          : `${kindLabel} ${cappedDone}/${target} ${unitLabel}`;

  return {
    habitId: binding.habitId,
    title,
    kind,
    mode,
    kindLabel,
    progressCaption,
    unitLabel,
    targetDays: target,
    doneDays: cappedDone,
    missing: false,
    ratio,
  };
}

function emptyEvaluation(
  bindings: ProjectProgressHabitBinding[] = [],
): ProjectProgressHabitsEvaluation {
  return {
    bindings,
    checks: [],
    doneDays: 0,
    targetDays: 0,
    ratio: null,
    full: false,
  };
}

/** 占位 / 缺失时的泛化标题；有 lookup 时应被真实习惯名替换 */
const GENERIC_HABIT_PROGRESS_TITLES = new Set(['习惯', '未知习惯', '未命名习惯']);

export type HabitProgressTitleLookup = ReadonlyMap<
  string,
  string | { name: string; icon?: string }
>;

function lookupHabitProgressTitle(
  habitId: string,
  habitTitleById?: HabitProgressTitleLookup | null,
): string {
  if (!habitTitleById) return '';
  const raw = habitTitleById.get(habitId);
  if (typeof raw === 'string') return raw.trim();
  if (raw && typeof raw.name === 'string') return raw.name.trim();
  return '';
}

/** 优先保留已解析的具体标题；泛化标题用 lookup 回填 */
export function resolveHabitProgressTitle(
  habitId: string,
  currentTitle: string,
  habitTitleById?: HabitProgressTitleLookup | null,
): string {
  const current = currentTitle.trim();
  const fromLookup = lookupHabitProgressTitle(habitId, habitTitleById);
  if (fromLookup && (!current || GENERIC_HABIT_PROGRESS_TITLES.has(current))) {
    return fromLookup;
  }
  if (current && !GENERIC_HABIT_PROGRESS_TITLES.has(current)) return current;
  return fromLookup || current || '习惯';
}

/** 用已加载的习惯名回填评价轨标题（占位 / 未知 / 未命名） */
export function enrichProgressHabitsEvaluationTitles(
  evaluation: ProjectProgressHabitsEvaluation,
  habitTitleById?: HabitProgressTitleLookup | null,
): ProjectProgressHabitsEvaluation {
  if (!habitTitleById || habitTitleById.size === 0) return evaluation;
  let changed = false;
  const checks = evaluation.checks.map((check) => {
    const nextTitle = resolveHabitProgressTitle(check.habitId, check.title, habitTitleById);
    if (nextTitle === check.title) return check;
    changed = true;
    return { ...check, title: nextTitle };
  });
  return changed ? { ...evaluation, checks } : evaluation;
}

/**
 * 列表占位：有绑定但评价尚未回填时，立刻画出 0 进度轨（避免「不打卡就不显示」）。
 * 若传入 habitTitleById，占位轨直接显示习惯名，避免长时间只显示「习惯」。
 */
export function buildProgressHabitsPlaceholderEvaluation(
  extraData: string | null | undefined,
  habitTitleById?: HabitProgressTitleLookup | null,
): ProjectProgressHabitsEvaluation | null {
  const bindings = parseProgressHabitBindings(extraData);
  if (bindings.length === 0) return null;
  const checks: ProjectProgressHabitBindingCheck[] = bindings.map((b) => ({
    habitId: b.habitId,
    title: resolveHabitProgressTitle(b.habitId, '习惯', habitTitleById),
    kind: 'unknown',
    mode: 'fallback_days',
    kindLabel: '习惯',
    progressCaption: `达标日 0/${b.targetDays} 天`,
    unitLabel: '天',
    targetDays: b.targetDays,
    doneDays: 0,
    missing: false,
    ratio: 0,
  }));
  const targetDays = checks.reduce((s, c) => s + c.targetDays, 0);
  return {
    bindings,
    checks,
    doneDays: 0,
    targetDays,
    ratio: 0,
    full: false,
  };
}

export async function evaluateProjectProgressHabits(
  extraData: string | null | undefined,
  opts?: {
    logicalTodayYmd?: string;
    habitById?: ReadonlyMap<string, HabitRow | null>;
    checkInsByHabitId?: ReadonlyMap<string, Record<string, number>>;
    /** 旧数据无 since_ymd 时，用项目创建日落成计入起点 */
    projectCreatedAt?: string | null;
  },
): Promise<ProjectProgressHabitsEvaluation> {
  const bindings = parseProgressHabitBindings(extraData);
  if (bindings.length === 0) return emptyEvaluation();

  let logicalTodayYmd = opts?.logicalTodayYmd;
  if (!logicalTodayYmd) {
    const boundary = await loadTasksDayBoundary();
    logicalTodayYmd = getLogicalLocalYmd(new Date(), boundary);
  }

  const checks: ProjectProgressHabitBindingCheck[] = [];
  for (const binding of bindings) {
    const habit =
      opts?.habitById?.has(binding.habitId)
        ? (opts.habitById.get(binding.habitId) ?? null)
        : await getHabitById(binding.habitId);
    const checkIns =
      opts?.checkInsByHabitId?.get(binding.habitId) ??
      (await getCheckInsMapByHabitId(binding.habitId));
    checks.push(
      evaluateOneBinding({
        binding,
        habit,
        checkIns,
        logicalTodayYmd,
        projectCreatedAt: opts?.projectCreatedAt,
      }),
    );
  }

  const usable = checks.filter((c) => c.targetDays > 0);
  if (usable.length === 0) {
    return {
      bindings,
      checks,
      doneDays: 0,
      targetDays: 0,
      ratio: null,
      full: false,
    };
  }

  const sumDone = usable.reduce((s, c) => s + c.doneDays, 0);
  const sumTarget = usable.reduce((s, c) => s + c.targetDays, 0);
  const ratio =
    usable.reduce((s, c) => s + c.ratio, 0) / usable.length;
  const full = usable.every((c) => c.ratio >= 1);

  return {
    bindings,
    checks,
    doneDays: sumDone,
    targetDays: sumTarget,
    ratio: Math.min(1, ratio),
    full,
  };
}

/**
 * 列表页批量评价：预热 habit / 打卡 map，避免 N+1。
 * 仅对含 progress_habit_bindings 的项目写入结果；无绑定不占位。
 */
export async function evaluateProjectsProgressHabitsMap(
  projects: readonly ProjectRow[],
  opts?: { logicalTodayYmd?: string },
): Promise<Map<string, ProjectProgressHabitsEvaluation>> {
  const result = new Map<string, ProjectProgressHabitsEvaluation>();
  const withBindings = projects.filter(
    (p) => parseProgressHabitBindings(p.extra_data).length > 0,
  );
  if (withBindings.length === 0) return result;

  let logicalTodayYmd = opts?.logicalTodayYmd;
  if (!logicalTodayYmd) {
    const boundary = await loadTasksDayBoundary();
    logicalTodayYmd = getLogicalLocalYmd(new Date(), boundary);
  }

  const habitIds = new Set<string>();
  for (const project of withBindings) {
    for (const b of parseProgressHabitBindings(project.extra_data)) {
      habitIds.add(b.habitId);
    }
  }

  const habitById = new Map<string, HabitRow | null>();
  const checkInsByHabitId = new Map<string, Record<string, number>>();
  await Promise.all(
    [...habitIds].map(async (id) => {
      habitById.set(id, await getHabitById(id));
      checkInsByHabitId.set(id, await getCheckInsMapByHabitId(id));
    }),
  );

  await Promise.all(
    withBindings.map(async (project) => {
      try {
        const evaluation = await evaluateProjectProgressHabits(project.extra_data, {
          logicalTodayYmd,
          habitById,
          checkInsByHabitId,
          projectCreatedAt: project.created_at,
        });
        // 零进度 ratio=0 也要写入，否则未打卡时列表不出轨
        if (evaluation.checks.length > 0 || evaluation.ratio != null) {
          result.set(project.id, evaluation);
        }
      } catch (err) {
        console.warn('批量评价项目习惯进度失败', project.id, err);
      }
    }),
  );

  return result;
}
