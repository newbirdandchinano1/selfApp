/**
 * add-habit 表单纯规则（无 React）：类型/常量/标签派生/extra_data 拼装/行→快照。
 */
import { DEFAULT_HABIT_ICON } from '@/lib/constants/entity-icon-choices';
import {
  normalizeHabitExecutionRange,
  parseHabitExecutionTime,
} from '@/lib/repositories/habits/habit-execution-time';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import { ensureBreakHabitCycleExtra } from '@/lib/repositories/habits/habit-break-success';
import {
  isBuildHabitSucceeded,
  mergeBuildHabitCycleExtra,
} from '@/lib/repositories/habits/habit-build-success';
import {
  type BuildHabitExpectedGoalType,
  normalizeBuildHabitExpectedGoal,
  parseBuildHabitExpectedGoal,
} from '@/lib/repositories/habits/habit-goal';
import {
  DEFAULT_TASK_REPEAT_PERIOD,
  normalizeTaskExpectedGoal,
  TASK_REPEAT_PERIODS,
  type TaskRepeatPeriod,
} from '@/lib/repositories/habits/habit-task-period';
import { type HabitKind, parseHabitKind } from '@/lib/repositories/habits/habit-kind';
import {
  normalizeHabitRewardPoints,
  parseHabitRewardPoints,
} from '@/lib/repositories/habits/habit-reward-points';
import { isHabitShelved } from '@/lib/repositories/habits/habit-shelve';
import {
  mergeSubHabitsIntoExtraData,
  parseHabitSubHabitsMeta,
  type HabitSubItem,
} from '@/lib/repositories/habits/habit-sub';
import { getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import { isHabitSchedulePlaceableCycle } from '@/lib/schedule/habit-virtual-placement';

export type ExpectedGoalTab = 'none' | BuildHabitExpectedGoalType;
export type CycleTab = '每天' | '每周定期' | '每周N天' | '每月定期' | '每月N天';
export type TileKey = 'sub' | 'expected' | 'reminder' | 'cycle' | null;

export const CYCLE_TABS: CycleTab[] = ['每天', '每周定期', '每月定期'];
export const BUILD_N_DAYS_TABS: CycleTab[] = ['每周N天', '每月N天'];
export const TASK_CYCLE_TABS: TaskRepeatPeriod[] = [...TASK_REPEAT_PERIODS];
export const BUILD_EXPECTED_GOAL_TABS: { key: BuildHabitExpectedGoalType; label: string }[] = [
  { key: 'days', label: '累计天数' },
  { key: 'times', label: '累计次数' },
  { key: 'consecutive_days', label: '连续天数' },
];
export const BUILD_EXPECTED_CONDITION_TABS: { key: ExpectedGoalTab; label: string }[] = [
  { key: 'none', label: '不设' },
  ...BUILD_EXPECTED_GOAL_TABS,
];
export const WORK_DAYS = ['周一', '周二', '周三', '周四', '周五'];
export const WEEKEND_DAYS = ['周六', '周日'];
export const MONTH_FILTERS = ['上旬', '中旬', '下旬', '单号', '双号', '全选'];
export const PRESET_MONTHLY_N_DAYS = [5, 10, 15, 20, 25];
export const DEFAULT_QUANTIFY_UNIT = '次';
export const HABIT_NOTE_MAX_LEN = 50;
export const HABIT_KIND_BUILD = '#AFC38E';
export const HABIT_KIND_BREAK_BORDER = '#C47055';
export const HABIT_KIND_TASK = '#D6974B';

export function defaultReminderTime(): Date {
  const d = new Date();
  d.setHours(20, 0, 0, 0);
  return d;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function pickParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function deriveToneByContext(context: string): string {
  const map: Record<string, string> = {
    起床: '#EFE5E9',
    晨间: '#F4EBE3',
    中午: '#F4EBE3',
    午间: '#EFF5E1',
    晚间: '#EFE1DF',
    睡前: '#E1EFEB',
    全天: '#EFE1DF',
  };
  return map[context] ?? '#EFE1DF';
}

export function deriveTagByCycle(opts: {
  habitKind: HabitKind;
  activeTab: string;
  weeklyNDays: number;
  monthlyNDays: number;
}): string {
  const { habitKind, activeTab, weeklyNDays, monthlyNDays } = opts;
  if (habitKind === 'break') return '每天';
  if (habitKind === 'task') {
    return (TASK_CYCLE_TABS as string[]).includes(activeTab) ? activeTab : DEFAULT_TASK_REPEAT_PERIOD;
  }
  if (activeTab === '每天') return '每天';
  if (activeTab === '每周N天') return `每周${weeklyNDays}天`;
  if (activeTab === '每月N天') return `每月${monthlyNDays}天`;
  if (activeTab === '每周定期') return '每周定期';
  if (activeTab === '每月定期') return '每月定期';
  return '每天';
}

export function buildCycleTabsForActive(activeTab: string): CycleTab[] {
  if ((BUILD_N_DAYS_TABS as string[]).includes(activeTab)) {
    return [...CYCLE_TABS, activeTab as CycleTab];
  }
  return CYCLE_TABS;
}

export function buildSchedulePlacementHint(opts: {
  habitKind: HabitKind;
  activeTab: string;
  executionAllDay: boolean;
}): string | null {
  const { habitKind, activeTab, executionAllDay } = opts;
  if (habitKind !== 'build' && habitKind !== 'task') return null;
  const cycleExtra = JSON.stringify({ habitKind, schedule: { activeTab } });
  if (!isHabitSchedulePlaceableCycle(cycleExtra)) return null;
  if (executionAllDay) {
    return '默认全天不入日程表；在量化记录指定执行时间段后才会按循环日入格';
  }
  if (habitKind === 'build' && (activeTab === '每周N天' || activeTab === '每月N天')) {
    return '已指定时间段：按循环入格；本周期完成天数达标后，剩余日格子不再显示';
  }
  if (habitKind === 'task') {
    return '已指定时间段：按循环入格；本周期完成预期目标后，剩余日格子不再显示';
  }
  return '已指定时间段：按循环日入格日程表';
}

export function buildCycleSummary(opts: {
  habitKind: HabitKind;
  activeTab: string;
  weeklyNDays: number;
  monthlyNDays: number;
}): string {
  const { habitKind, activeTab, weeklyNDays, monthlyNDays } = opts;
  if (habitKind === 'break') return '每天（固定）';
  if (habitKind === 'task') return String(activeTab);
  if (activeTab === '每周N天') return `每周${weeklyNDays}天`;
  if (activeTab === '每月N天') return `每月${monthlyNDays}天`;
  return String(activeTab);
}

export function buildExpectedSummary(opts: {
  habitKind: HabitKind;
  expectedGoalTab: ExpectedGoalTab;
  expectedGoalValue: number;
}): string {
  const { habitKind, expectedGoalTab, expectedGoalValue } = opts;
  if (habitKind !== 'build') return '';
  if (expectedGoalTab === 'none') return '未设';
  if (expectedGoalTab === 'times') return `累计 ${expectedGoalValue} 次`;
  if (expectedGoalTab === 'consecutive_days') return `连续 ${expectedGoalValue} 天`;
  return `累计 ${expectedGoalValue} 天`;
}

export type AddHabitFormSnapshot = {
  habitName: string;
  habitIcon: string;
  selectedContext: string;
  habitNote: string;
  habitKind: HabitKind;
  rewardPointsText: string;
  breakPenaltyText: string;
  cleanRewardText: string;
  goalRewardText: string;
  activeTab: string;
  selectedDays: string[];
  weeklyNDays: number;
  monthlyNDays: number;
  monthlySpecificDays: number[];
  activeMonthlyFilter: string;
  quantifyEnabled: boolean;
  unitInput: string;
  eachPlus: number;
  dailyGoal: number | null;
  consecutiveTargetDays: number | null;
  expectedGoalTab: ExpectedGoalTab;
  expectedGoalValue: number;
  reminderEnabled: boolean;
  reminderTime: Date;
  reminderIntensity: 'soft' | 'normal' | 'strong';
  executionAllDay: boolean;
  executionStartTime: Date;
  executionEndTime: Date;
  subHabitsEnabled: boolean;
  subHabits: HabitSubItem[];
};

export function parseHabitRowToFormSnapshot(
  row: HabitRow,
  dayBoundary: TasksDayBoundary,
): Partial<AddHabitFormSnapshot> & {
  contextToEnsure?: string;
} {
  const out: Partial<AddHabitFormSnapshot> & {
    contextToEnsure?: string;
    habitShelved?: boolean;
  } = {
    habitName: row.name ?? '',
    habitIcon: row.icon ?? '🥛',
    selectedContext: row.context?.trim() ?? '',
    habitNote: row.note?.trim() ? row.note.trim().slice(0, HABIT_NOTE_MAX_LEN) : '',
    habitKind: parseHabitKind(row.extra_data),
    rewardPointsText: String(parseHabitRewardPoints(row.extra_data)),
    habitShelved: isHabitShelved(row.extra_data),
  };
  const rawCtx = row.context?.trim() ?? '';
  if (rawCtx) out.contextToEnsure = rawCtx;

  try {
    const extra = row.extra_data ? (JSON.parse(row.extra_data) as Record<string, unknown>) : {};
    const breakRewards = extra.breakRewards;
    if (breakRewards && typeof breakRewards === 'object' && !Array.isArray(breakRewards)) {
      const values = breakRewards as Record<string, unknown>;
      out.breakPenaltyText = String(values.penalty ?? 0);
      out.cleanRewardText = String(values.clean ?? 0);
      out.goalRewardText = String(values.goal ?? 0);
    } else if (parseHabitKind(row.extra_data) === 'break') {
      out.breakPenaltyText = '0';
      out.cleanRewardText = '0';
      out.goalRewardText = String(parseHabitRewardPoints(row.extra_data));
    }
  } catch {
    /* ignore */
  }

  if (!row.extra_data) return out;
  try {
    const parsed = JSON.parse(row.extra_data) as any;
    const schedule = parsed?.schedule;
    const quantifyEnabledRaw = parsed?.quantifyEnabled;
    const quantify = parsed?.quantify;
    const kindFromExtra = parseHabitKind(row.extra_data);

    if (schedule?.activeTab && typeof schedule.activeTab === 'string') {
      const v = schedule.activeTab;
      if (kindFromExtra === 'task' && (TASK_CYCLE_TABS as string[]).includes(v)) {
        out.activeTab = v;
      } else if (kindFromExtra !== 'task') {
        out.activeTab = v;
      }
    }
    if (Array.isArray(schedule?.selectedDays)) {
      const next = schedule.selectedDays.filter((d: unknown): d is string => typeof d === 'string');
      if (next.length > 0) out.selectedDays = next;
    }
    if (typeof schedule?.weeklyNDays === 'number') {
      out.weeklyNDays = Math.max(1, Math.min(7, Math.round(schedule.weeklyNDays)));
    }
    if (typeof schedule?.monthlyFilter === 'string') {
      out.activeMonthlyFilter = schedule.monthlyFilter;
    }
    if (Array.isArray(schedule?.monthlySpecificDays)) {
      const next = schedule.monthlySpecificDays.filter(
        (d: unknown): d is number => typeof d === 'number',
      );
      if (next.length > 0) out.monthlySpecificDays = next.slice(0, 31);
    }
    if (typeof schedule?.monthlyNDays === 'number') {
      out.monthlyNDays = Math.max(1, Math.min(31, Math.round(schedule.monthlyNDays)));
    }

    if (typeof quantifyEnabledRaw === 'boolean') out.quantifyEnabled = quantifyEnabledRaw;
    if (quantify && typeof quantify === 'object') {
      if (typeof quantify.unit === 'string') out.unitInput = quantify.unit;
      if (typeof quantify.eachPlus === 'number') {
        out.eachPlus = Math.max(1, Math.min(99, Math.round(quantify.eachPlus)));
      }
      if (kindFromExtra === 'task') {
        out.dailyGoal = null;
      } else if (quantify.dailyGoal === null) {
        out.dailyGoal = kindFromExtra === 'break' ? 1 : null;
      } else if (typeof quantify.dailyGoal === 'number') {
        const g = Math.round(quantify.dailyGoal);
        if (kindFromExtra === 'break') out.dailyGoal = Math.min(99, Math.max(1, g));
        else if (g <= 0) out.dailyGoal = null;
        else out.dailyGoal = Math.min(99, Math.max(1, g));
      }
      if (kindFromExtra === 'break') {
        if (typeof quantify.consecutiveTargetDays === 'number') {
          const d = Math.round(quantify.consecutiveTargetDays);
          out.consecutiveTargetDays = d < 1 ? null : Math.min(999, d);
        } else {
          out.consecutiveTargetDays = null;
        }
      }
      const expected = parseBuildHabitExpectedGoal(row.extra_data);
      if (expected) {
        out.expectedGoalTab = expected.type;
        out.expectedGoalValue = expected.value;
      } else {
        out.expectedGoalTab = 'none';
      }
    }

    const rem = parsed?.reminder;
    if (rem && typeof rem === 'object' && !Array.isArray(rem) && rem.enabled === true) {
      out.reminderEnabled = true;
      const hh = typeof rem.hour === 'number' ? rem.hour : 20;
      const mm = typeof rem.minute === 'number' ? rem.minute : 0;
      const d = defaultReminderTime();
      d.setHours(
        Math.max(0, Math.min(23, Math.round(hh))),
        Math.max(0, Math.min(59, Math.round(mm))),
        0,
        0,
      );
      out.reminderTime = d;
      const inten = (rem as { intensity?: unknown }).intensity;
      out.reminderIntensity =
        inten === 'soft' || inten === 'strong' || inten === 'normal' ? inten : 'normal';
    } else {
      out.reminderEnabled = false;
      out.reminderIntensity = 'normal';
    }

    const execution = parseHabitExecutionTime(row.extra_data, dayBoundary);
    if (execution.allDay) {
      out.executionAllDay = true;
    } else {
      out.executionAllDay = false;
      const start = defaultReminderTime();
      start.setHours(execution.startHour, execution.startMinute, 0, 0);
      out.executionStartTime = start;
      const end = defaultReminderTime();
      end.setHours(execution.endHour, execution.endMinute, 0, 0);
      out.executionEndTime = end;
    }
    const subMeta = parseHabitSubHabitsMeta(row.extra_data);
    out.subHabitsEnabled = subMeta.enabled;
    out.subHabits = subMeta.items;
  } catch {
    /* ignore */
  }
  return out;
}

export type BuildHabitExtraDataInput = AddHabitFormSnapshot & {
  isEditMode: boolean;
  existingExtra: Record<string, unknown>;
  dayBoundary: TasksDayBoundary;
  taskRepeatPeriod: TaskRepeatPeriod;
};

export function buildHabitExtraData(input: BuildHabitExtraDataInput): string {
  const existingExtra = { ...input.existingExtra };
  delete existingExtra.completion_reward;
  const unitResolved = input.unitInput.trim() || DEFAULT_QUANTIFY_UNIT;
  const reminderPayload = input.reminderEnabled
    ? {
        enabled: true as const,
        hour: input.reminderTime.getHours(),
        minute: input.reminderTime.getMinutes(),
        intensity: input.reminderIntensity,
      }
    : { enabled: false as const };

  const resolvedDailyGoal =
    input.habitKind === 'task'
      ? null
      : input.habitKind === 'break'
        ? Math.min(99, Math.max(1, input.dailyGoal ?? 1))
        : input.dailyGoal !== null && input.dailyGoal < 1
          ? null
          : input.dailyGoal;

  const prevExpectedGoal = input.isEditMode
    ? parseBuildHabitExpectedGoal(JSON.stringify(existingExtra))
    : null;
  const nextTaskExpectedGoal =
    input.habitKind === 'task' &&
    input.expectedGoalTab !== 'none' &&
    (input.expectedGoalTab === 'days' || input.expectedGoalTab === 'times')
      ? normalizeTaskExpectedGoal(input.taskRepeatPeriod, {
          type: input.expectedGoalTab,
          value: input.expectedGoalValue,
        })
      : null;
  const nextBuildExpectedGoal =
    input.habitKind === 'build' &&
    input.expectedGoalTab !== 'none' &&
    (input.expectedGoalTab === 'days' ||
      input.expectedGoalTab === 'times' ||
      input.expectedGoalTab === 'consecutive_days')
      ? normalizeBuildHabitExpectedGoal({
          type: input.expectedGoalTab,
          value: input.expectedGoalValue,
        })
      : null;

  const taskQuantifyExtra =
    input.habitKind === 'task' && nextTaskExpectedGoal ? { expectedGoal: nextTaskExpectedGoal } : {};
  const buildQuantifyExtra =
    input.habitKind === 'build' && nextBuildExpectedGoal
      ? { expectedGoal: nextBuildExpectedGoal }
      : {};

  const breakRewardsPayload =
    input.habitKind === 'break'
      ? {
          penalty: normalizeHabitRewardPoints(input.breakPenaltyText),
          clean: normalizeHabitRewardPoints(input.cleanRewardText),
          goal: normalizeHabitRewardPoints(input.goalRewardText),
        }
      : null;

  const extraDataRaw = mergeSubHabitsIntoExtraData(
    JSON.stringify({
      ...existingExtra,
      habitKind: input.habitKind,
      ...(breakRewardsPayload
        ? { breakRewards: breakRewardsPayload }
        : { reward_points: normalizeHabitRewardPoints(input.rewardPointsText) }),
      quantifyEnabled: input.quantifyEnabled,
      quantify: input.quantifyEnabled
        ? {
            unit: unitResolved,
            eachPlus: input.eachPlus,
            dailyGoal: resolvedDailyGoal,
            ...(input.habitKind === 'break'
              ? {
                  consecutiveTargetDays:
                    input.consecutiveTargetDays == null
                      ? null
                      : Math.min(999, Math.max(1, input.consecutiveTargetDays)),
                }
              : {}),
            ...taskQuantifyExtra,
            ...buildQuantifyExtra,
          }
        : input.habitKind === 'task' && nextTaskExpectedGoal
          ? { expectedGoal: nextTaskExpectedGoal }
          : input.habitKind === 'build' && nextBuildExpectedGoal
            ? { expectedGoal: nextBuildExpectedGoal }
            : null,
      schedule:
        input.habitKind === 'task'
          ? {
              activeTab: (TASK_CYCLE_TABS as string[]).includes(input.activeTab)
                ? input.activeTab
                : DEFAULT_TASK_REPEAT_PERIOD,
            }
          : input.habitKind === 'break'
            ? { activeTab: '每天' }
            : {
                activeTab: input.activeTab,
                selectedDays: input.selectedDays,
                weeklyNDays: input.weeklyNDays,
                monthlyFilter: input.activeMonthlyFilter,
                monthlySpecificDays: input.monthlySpecificDays,
                monthlyNDays: input.monthlyNDays,
              },
      reminder: reminderPayload,
      executionTime: input.executionAllDay
        ? { allDay: true }
        : normalizeHabitExecutionRange(
            {
              startHour: input.executionStartTime.getHours(),
              startMinute: input.executionStartTime.getMinutes(),
              endHour: input.executionEndTime.getHours(),
              endMinute: input.executionEndTime.getMinutes(),
            },
            input.dayBoundary,
          ),
    }),
    {
      enabled: input.subHabitsEnabled,
      items: input.subHabits,
    },
  );

  let extraData = extraDataRaw;
  if (input.habitKind === 'break') {
    let cycleStartedAt: string | null = null;
    if (!input.isEditMode) {
      cycleStartedAt = getLogicalLocalYmd(new Date(), input.dayBoundary);
    }
    extraData = ensureBreakHabitCycleExtra(extraDataRaw, cycleStartedAt);
    const extraObj = JSON.parse(extraData) as Record<string, unknown>;
    delete extraObj.buildHabitCycle;
    delete extraObj.completion_reward;
    delete extraObj.reward_points;
    extraData = JSON.stringify(extraObj);
  } else if (input.habitKind === 'build') {
    const extraObj = JSON.parse(extraData) as Record<string, unknown>;
    delete extraObj.breakHabitCycle;
    delete extraObj.completion_reward;
    let merged = JSON.stringify(extraObj);
    const goalRemoved = nextBuildExpectedGoal == null;
    const goalChanged =
      prevExpectedGoal != null &&
      nextBuildExpectedGoal != null &&
      (prevExpectedGoal.type !== nextBuildExpectedGoal.type ||
        prevExpectedGoal.value !== nextBuildExpectedGoal.value);
    if (goalRemoved || goalChanged || (goalRemoved && isBuildHabitSucceeded(merged))) {
      merged = mergeBuildHabitCycleExtra(merged, { completedAt: null, completedValue: null });
    }
    extraData = merged;
  } else if (input.habitKind === 'task') {
    const extraObj = JSON.parse(extraData) as Record<string, unknown>;
    delete extraObj.breakHabitCycle;
    delete extraObj.buildHabitCycle;
    delete extraObj.completion_reward;
    extraData = JSON.stringify(extraObj);
  }
  return extraData;
}

export { DEFAULT_HABIT_ICON };
