/**
 * add-project 页实体读/写门面（项目/任务/习惯/道路/附图）。
 * Screen 经此调用，不再直连 repository / note-images。
 * 项目主写已是 server-first；创建成功即返回，不再 await 脏表推送。
 */
import { bindNoteImages, ensureNoteImagesRemote } from '@/lib/memo/note-images';
import { getHabits } from '@/lib/repositories/habits/habit';
import { getHabitContexts } from '@/lib/repositories/habits/habit-context';
import { getMonthGoalsLocal } from '@/lib/repositories/life-road/life-road-node';
import {
  createProject,
  getProjectCategories,
  getProjects,
  isProjectNameDuplicate,
} from '@/lib/repositories/projects/project';
import { createTask } from '@/lib/repositories/tasks/task';

export async function loadProjectCategories() {
  return getProjectCategories();
}

export async function loadProjects() {
  return getProjects();
}

export async function loadMonthGoals() {
  return getMonthGoalsLocal();
}

export async function loadHabits() {
  return getHabits();
}

export async function loadHabitContexts() {
  return getHabitContexts();
}

export async function addProjectNameDuplicate(
  name: string,
  scope?: Parameters<typeof isProjectNameDuplicate>[1],
) {
  return isProjectNameDuplicate(name, scope);
}

export async function addProjectEntity(input: Parameters<typeof createProject>[0]) {
  return createProject(input);
}

export async function addTaskEntity(
  input: Parameters<typeof createTask>[0],
  opts?: Parameters<typeof createTask>[1],
) {
  return createTask(input, opts);
}

export async function ensureOwnerNoteImagesRemote(
  ...args: Parameters<typeof ensureNoteImagesRemote>
) {
  return ensureNoteImagesRemote(...args);
}

export async function bindOwnerNoteImages(...args: Parameters<typeof bindNoteImages>) {
  return bindNoteImages(...args);
}
