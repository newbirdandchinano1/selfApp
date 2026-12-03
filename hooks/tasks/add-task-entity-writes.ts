/**
 * add-task 页实体读/写门面（任务/项目/附图/同步）。
 * Screen 经此调用，不再直连 repository / note-images / sync-manager / api-local-row。
 */
import { ensureLocalRowForWrite } from '@/lib/api-local-row';
import {
  bindNoteImages,
  ensureNoteImagesRemote,
  releaseRemovedNoteImages,
} from '@/lib/memo/note-images';
import { INBOX_PROJECT_CATEGORY_ID } from '@/lib/repositories/projects/constants';
import { getProjectById } from '@/lib/repositories/projects/project';
import {
  mergeProgressCountersIntoExtraDataString,
  parseProgressCounters,
  stampProgressCountersSinceYmd,
  validateProgressCountersForSave,
  type ProgressCounter,
} from '@/lib/repositories/progress/progress-counters';
import { createTask, deleteTask, updateTask } from '@/lib/repositories/tasks/task';
import {
  isTaskTerminalStatus,
  type TaskPriority,
  type TaskRow,
  type TaskStatus,
} from '@/lib/repositories/tasks/task.types';
import type { CreateTaskInput, UpdateTaskInput } from '@/lib/repositories/tasks/task.types';
export const ADD_TASK_INBOX_PROJECT_CATEGORY_ID = INBOX_PROJECT_CATEGORY_ID;

export type { ProgressCounter, TaskPriority, TaskRow, TaskStatus };

export {
  isTaskTerminalStatus,
  mergeProgressCountersIntoExtraDataString,
  parseProgressCounters,
  stampProgressCountersSinceYmd,
  validateProgressCountersForSave,
};

export async function loadProjectById(projectId: string) {
  return getProjectById(projectId);
}

export async function ensureTaskLocalRow(taskId: string) {
  return ensureLocalRowForWrite<TaskRow>('tasks', taskId);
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

export async function deleteTaskEntity(taskId: string) {
  return deleteTask(taskId);
}

export async function ensureOwnerNoteImagesRemote(
  ...args: Parameters<typeof ensureNoteImagesRemote>
) {
  return ensureNoteImagesRemote(...args);
}

export async function bindOwnerNoteImages(...args: Parameters<typeof bindNoteImages>) {
  return bindNoteImages(...args);
}

export async function releaseOwnerRemovedNoteImages(
  ...args: Parameters<typeof releaseRemovedNoteImages>
) {
  return releaseRemovedNoteImages(...args);
}

/** @deprecated P4.3：脏表推送已退役 */
export async function markAddTaskTablesDirty(_tables: string[]) {
  // no-op
}

/** @deprecated P4.3 */
export async function pushAddTaskSync(_opts?: { quiet?: boolean; awaitSync?: boolean }) {
  // no-op
}

/** @deprecated P4.3 */
export async function syncAddTaskAfterSave(_tables: string[]) {
  // no-op
}

/** @deprecated P4.3：主写已 server-first，不再冲刷附属 pending */
export async function flushAddTaskCreation(_tables: string[]) {
  // no-op
}
