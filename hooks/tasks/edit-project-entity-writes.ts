/**
 * edit-project 页实体读/写门面（项目/任务/习惯/道路/附图）。
 * Screen 经此调用，不再直连 repository / note-images。
 * 项目主写已是 server-first；保存/删除不再 await 脏表推送。
 */
import {
  bindNoteImages,
  ensureNoteImagesRemote,
  releaseRemovedNoteImages,
} from '@/lib/memo/note-images';
import { getHabits } from '@/lib/repositories/habits/habit';
import { getHabitContexts } from '@/lib/repositories/habits/habit-context';
import { getMonthGoalsLocal } from '@/lib/repositories/life-road/life-road-node';
import {
  deleteProject,
  getProjectById,
  getProjectCategories,
  getProjects,
  updateProject,
} from '@/lib/repositories/projects/project';
import type { UpdateProjectInput } from '@/lib/repositories/projects/project.types';
import {
  getRecentExecutionEventsForTaskIds,
} from '@/lib/repositories/tasks/task-execution-events';
import {
  countIncompleteTasksByProjectId,
  createTask,
  getTasksByProjectId,
  updateTask,
} from '@/lib/repositories/tasks/task';
import type { CreateTaskInput, UpdateTaskInput } from '@/lib/repositories/tasks/task.types';
import { applyProjectScheduleToAllTasks } from '@/lib/tasks/tighten-task-schedules';

export async function loadProjectById(projectId: string) {
  return getProjectById(projectId);
}

export async function loadProjects() {
  return getProjects();
}

export async function loadProjectCategories() {
  return getProjectCategories();
}

export async function updateProjectEntity(
  projectId: string,
  input: UpdateProjectInput,
) {
  return updateProject(projectId, input);
}

export async function deleteProjectEntity(projectId: string) {
  return deleteProject(projectId);
}

export async function loadTasksByProjectId(projectId: string) {
  return getTasksByProjectId(projectId);
}

export async function createTaskEntity(
  input: CreateTaskInput,
  opts?: Parameters<typeof createTask>[1],
) {
  return createTask(input, opts);
}

export async function updateTaskEntity(
  taskId: string,
  input: UpdateTaskInput,
  opts?: Parameters<typeof updateTask>[2],
) {
  return updateTask(taskId, input, opts);
}

export async function countIncompleteProjectTasks(projectId: string) {
  return countIncompleteTasksByProjectId(projectId);
}

export async function loadRecentExecutionEvents(taskIds: string[], limit: number) {
  return getRecentExecutionEventsForTaskIds(taskIds, limit);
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

export async function ensureOwnerNoteImagesRemote(
  ...args: Parameters<typeof ensureNoteImagesRemote>
) {
  return ensureNoteImagesRemote(...args);
}

export async function bindOwnerNoteImages(
  ...args: Parameters<typeof bindNoteImages>
) {
  return bindNoteImages(...args);
}

export async function releaseOwnerNoteImagesRemoved(
  ...args: Parameters<typeof releaseRemovedNoteImages>
) {
  return releaseRemovedNoteImages(...args);
}

export async function applyInheritedScheduleToProjectTasks(
  ...args: Parameters<typeof applyProjectScheduleToAllTasks>
) {
  return applyProjectScheduleToAllTasks(...args);
}
