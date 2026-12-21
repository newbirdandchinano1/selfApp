/**
 * habit-manage 页实体读/写门面。
 * Screen 经此调用，不再直连 repository / habit-reminder-notifications。
 */
import {
  getHabitById,
  getHabits,
  deleteHabit as deleteHabitById,
  updateHabit,
} from '@/lib/repositories/habits/habit';
import {
  cancelHabitReminder,
  resyncHabitReminder,
} from '@/lib/services/habit-reminder';
import {
  isBreakHabitSucceeded,
  parseBreakHabitCycle,
  restartBreakHabit,
  syncBreakHabitCompletions,
} from '@/lib/repositories/habits/habit-break-success';
import {
  isBuildHabitSucceeded,
  parseBuildHabitCycle,
  syncBuildHabitCompletions,
} from '@/lib/repositories/habits/habit-build-success';
import { loadHabitCheckInPageData } from '@/lib/repositories/habits/habit-check-in';
import { getHabitContexts } from '@/lib/repositories/habits/habit-context';
import {
  computeConsecutiveGoalMetDays,
  isHabitDayGoalMet,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
} from '@/lib/repositories/habits/habit-goal';
import { habitKindLabel, parseHabitKind, type HabitKind } from '@/lib/repositories/habits/habit-kind';
import {
  formatHabitReminderClock,
  parseHabitReminder,
} from '@/lib/repositories/habits/habit-reminder-meta';
import { isHabitShelved, mergeHabitShelved } from '@/lib/repositories/habits/habit-shelve';
import { parseHabitSubHabitsMeta } from '@/lib/repositories/habits/habit-sub';
import {
  computeTaskPeriodGoalProgress,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
} from '@/lib/repositories/habits/habit-task-period';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';

export type { HabitKind, HabitRow };

export {
  computeConsecutiveGoalMetDays,
  computeTaskPeriodGoalProgress,
  formatHabitReminderClock,
  habitKindLabel,
  isBreakHabitSucceeded,
  isBuildHabitSucceeded,
  isHabitDayGoalMet,
  isHabitShelved,
  parseBreakHabitCycle,
  parseBuildHabitCycle,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
  parseHabitKind,
  parseHabitReminder,
  parseHabitSubHabitsMeta,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
};

export async function loadHabits() {
  return getHabits();
}

export async function loadHabitContextsList() {
  return getHabitContexts();
}

export async function loadHabitCheckInPage() {
  return loadHabitCheckInPageData();
}

export async function syncHabitSuccessFlags() {
  await syncBreakHabitCompletions();
  await syncBuildHabitCompletions();
}

export async function deleteHabitEntity(habitId: string) {
  return deleteHabitById(habitId);
}

export async function restartBreakHabitEntity(habitId: string) {
  return restartBreakHabit(habitId);
}

/** 搁置 / 恢复习惯；搁置时取消本地提醒，恢复时按配置重登记 */
export async function setHabitShelvedEntity(habitId: string, shelved: boolean): Promise<void> {
  const habit = await getHabitById(habitId);
  if (!habit) {
    throw new Error('习惯不存在或已删除');
  }
  if (isHabitShelved(habit.extra_data) === shelved) return;
  const extra = mergeHabitShelved(habit.extra_data, shelved);
  await updateHabit(habitId, { extra_data: extra });
  if (shelved) {
    void cancelHabitReminder(habitId);
  } else {
    void resyncHabitReminder(habitId);
  }
}

export { cancelHabitReminder };
