/**
 * habit-context 页实体读/写门面。
 * Screen 经此调用，不再直连 repository。
 */
import { getHabits } from '@/lib/repositories/habits/habit';
import {
  createHabitContext,
  deleteHabitContexts,
  getHabitContexts,
  renameHabitContext,
  updateHabitContextsSortOrder,
} from '@/lib/repositories/habits/habit-context';

export async function loadHabitContexts() {
  return getHabitContexts();
}

export async function loadHabits() {
  return getHabits();
}

export async function createHabitContextEntity(name: string) {
  return createHabitContext(name);
}

export async function deleteHabitContextEntities(ids: string[]) {
  return deleteHabitContexts(ids);
}

export async function renameHabitContextEntity(id: string, name: string) {
  return renameHabitContext(id, name);
}

export async function updateHabitContextsSortOrderEntity(ids: string[]) {
  return updateHabitContextsSortOrder(ids);
}
