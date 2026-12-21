/**
 * add-habit 页实体写/读操作门面（习惯新建 / 编辑 / 删除 / 提醒 / 搁置）。
 * Screen 经此调用，不再直连 repository / page-api / 通知。
 * 习惯主写已是 server-first；保存成功即返回，不再 await 脏表推送。
 */
import { createHabit, deleteHabit, getHabitById, updateHabit } from '@/lib/repositories/habits/habit';
import { getCheckInsMapByHabitId } from '@/lib/repositories/habits/habit-check-in';
import { getHabitContexts } from '@/lib/repositories/habits/habit-context';
import { isHabitShelved, mergeHabitShelved } from '@/lib/repositories/habits/habit-shelve';
import {
  cancelHabitReminder,
  resyncHabitReminder,
  syncHabitReminder as syncHabitReminderService,
} from '@/lib/services/habit-reminder';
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

export async function getCheckInsByHabit(habitId: string) {
  return getCheckInsMapByHabitId(habitId);
}

export async function syncHabitReminder(
  input: Parameters<typeof syncHabitReminderService>[0],
) {
  return syncHabitReminderService(input);
}

export { cancelHabitReminder, isHabitShelved };

/** 搁置 / 恢复；搁置取消提醒，恢复按配置重登记 */
export async function setHabitShelvedEntity(habitId: string, shelved: boolean): Promise<void> {
  const habit = await getHabitById(habitId);
  if (!habit) {
    throw new Error('习惯不存在或已删除');
  }
  if (isHabitShelved(habit.extra_data) === shelved) return;
  await updateHabit(habitId, { extra_data: mergeHabitShelved(habit.extra_data, shelved) });
  if (shelved) {
    void cancelHabitReminder(habitId);
  } else {
    void resyncHabitReminder(habitId);
  }
}

export async function syncScheduleRemindersForHabit(
  habitId: string,
  checkIns: Awaited<ReturnType<typeof getCheckInsMapByHabitId>>,
) {
  return syncScheduleSlotRemindersForHabit(habitId, { checkIns });
}
