/**
 * add-habit 页实体写/读操作门面（习惯新建 / 编辑 / 删除 / 同步 / 提醒）。
 * Screen 经此调用，不再直连 repository / page-api / 通知；第 2 步 Hook 可继续收口业务规则。
 */
import { createHabit, deleteHabit, getHabitById, updateHabit } from '@/lib/repositories/habits/habit';
import { getCheckInsMapByHabitId } from '@/lib/repositories/habits/habit-check-in';
import { getHabitContexts } from '@/lib/repositories/habits/habit-context';
import {
  cancelHabitReminder,
  syncHabitReminder as syncHabitReminderService,
} from '@/lib/services/habit-reminder';
import { markTablesDirty, requestQuietPush } from '@/lib/services/page-dirty-push';
import { syncScheduleSlotRemindersForHabit } from '@/lib/tasks/schedule-slot-reminder-notifications';

export async function loadHabitContexts() {
  return getHabitContexts();
}

export async function loadHabitById(habitId: string) {
  return getHabitById(habitId);
}

export async function saveHabit(input: Parameters<typeof createHabit>[0]) {
  return createHabit(input);
}

export async function updateHabitEntity(habitId: string, input: Parameters<typeof updateHabit>[1]) {
  return updateHabit(habitId, input);
}

export async function deleteHabitEntity(habitId: string) {
  return deleteHabit(habitId);
}

export async function markHabitTablesDirty() {
  await markTablesDirty(['habits', 'tags', 'tag_links']);
}

export async function pushSync() {
  requestQuietPush();
}

export async function getCheckInsByHabit(habitId: string) {
  return getCheckInsMapByHabitId(habitId);
}

export async function syncHabitReminder(
  input: Parameters<typeof syncHabitReminderService>[0],
) {
  return syncHabitReminderService(input);
}

export { cancelHabitReminder };

export async function syncScheduleRemindersForHabit(habitId: string, checkIns: Awaited<ReturnType<typeof getCheckInsMapByHabitId>>) {
  return syncScheduleSlotRemindersForHabit(habitId, { checkIns });
}
