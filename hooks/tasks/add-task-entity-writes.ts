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
import {
  markDirtyAndPushQuiet,
  markTablesDirty,
  pushPending,
  type RequestPushOpts,
} from '@/lib/services/page-dirty-push';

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

export async function markAddTaskTablesDirty(tables: string[]) {
  await markTablesDirty(tables);
}

export async function pushAddTaskSync(opts?: RequestPushOpts) {
  return pushPending(opts);
}

/** 新建/保存后：作用域 await 推送，避免杀进程或重开 App 时本地 pending 未上云被服务端快照冲掉 */
export async function syncAddTaskAfterSave(tables: string[]) {
  await markDirtyAndPushQuiet(tables);
}

export async function flushAddTaskCreation(tables: string[]) {
  const unique = [...new Set(tables.map((t) => t.trim()).filter(Boolean))];
  if (unique.length === 0) return;
  await markTablesDirty(unique);
  await pushPending({
    awaitSync: true,
    rethrow: true,
    quiet: true,
    onlyTables: unique,
  });
}
