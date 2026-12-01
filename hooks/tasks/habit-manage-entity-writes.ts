/**
 * habit-manage 页实体读/写门面。
 * Screen 经此调用，不再直连 repository / habit-reminder-notifications。
 */
import { getHabits, deleteHabit as deleteHabitById } from '@/lib/repositories/habits/habit';
import { cancelHabitReminder } from '@/lib/services/habit-reminder';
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

export { cancelHabitReminder };
