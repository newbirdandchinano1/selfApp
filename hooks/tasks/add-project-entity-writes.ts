/**
 * add-project 页实体读/写门面（项目/任务/习惯/道路/附图/同步）。
 * Screen 经此调用，不再直连 repository / note-images / sync-manager。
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
import { flushPendingTables } from '@/lib/services/page-dirty-push';

export const ADD_PROJECT_SAVE_SYNC_TABLES = [
  'projects',
  'project_categories',
  'tags',
  'tag_links',
] as const;

export const ADD_PROJECT_SAVE_WITH_TASKS_SYNC_TABLES = [
  ...ADD_PROJECT_SAVE_SYNC_TABLES,
  'tasks',
] as const;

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

export async function addProjectNameDuplicate(name: string) {
  return isProjectNameDuplicate(name);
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

export async function syncAddProjectCreation(hasInitialTasks: boolean) {
  const tables = hasInitialTasks
    ? [...ADD_PROJECT_SAVE_WITH_TASKS_SYNC_TABLES]
    : [...ADD_PROJECT_SAVE_SYNC_TABLES];
  await flushPendingTables(tables, {
    awaitSync: true,
    rethrow: true,
    quiet: true,
    onlyTables: tables,
  });
}
