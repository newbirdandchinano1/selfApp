/**
 * edit-task 页实体读/写门面（任务/项目/习惯/附图/同步/收紧/提醒/积分/执行事件/收件箱）。
 * Screen 经此调用，不再直连 repository / note-images / sync / tighten / reminder 等模块。
 */
import { apiPatchEditTask, type EditTaskPatchBody } from '@/lib/api/endpoints/tasks';
import {
  assertCrudRowPersisted,
  formatServerFirstWriteError,
  hydrateLocalFromServerRow,
} from '@/lib/api/server-first-write';
import { isAbortError } from '@/lib/cloud-fetch-retry';
import { getDatabase } from '@/lib/database';
import {
  bindNoteImages,
  ensureNoteImagesRemote,
  releaseRemovedNoteImages,
} from '@/lib/memo/note-images';
import { getHabits } from '@/lib/repositories/habits/habit';
import { getHabitContexts } from '@/lib/repositories/habits/habit-context';
import { getProjectById } from '@/lib/repositories/projects/project';
import { applyTaskCompletionPointsReward } from '@/lib/services/points-grant';
import {
  cascadeParentTaskStatusAfterChildChange as repoCascadeParentTaskStatusAfterChildChange,
  countIncompleteDescendantTasks as repoCountIncompleteDescendantTasks,
  createTask,
  deleteTask,
  getChildTasksByParentTaskId,
  getTaskById,
  updateTask,
} from '@/lib/repositories/tasks/task';
import { insertTaskExecutionEvent } from '@/lib/repositories/tasks/task-execution-events';
import { tryCompleteTaskByBoundHabits } from '@/lib/repositories/tasks/task-habit-binding';
import type { CreateTaskInput, UpdateTaskInput } from '@/lib/repositories/tasks/task.types';
import { attachPushOccFields } from '@/lib/sync-write-meta';
import { syncScheduleSlotReminderNotifications } from '@/lib/tasks/schedule-slot-reminder-notifications';
import { resyncTaskDeadlineReminderForTaskId } from '@/lib/tasks/task-deadline-reminder-notifications';
import { tightenDescendantTasksOf } from '@/lib/tasks/tighten-task-schedules';


export class EditTaskSaveTimeoutError extends Error {
  constructor(message = '保存超时，请检查网络后重试') {
    super(message);
    this.name = 'EditTaskSaveTimeoutError';
  }
}

export async function loadTaskById(taskId: string) {
  return getTaskById(taskId);
}

export async function loadChildTasks(parentTaskId: string) {
  return getChildTasksByParentTaskId(parentTaskId);
}

export async function loadProjectById(projectId: string) {
  return getProjectById(projectId);
}

export async function loadHabitContexts() {
  return getHabitContexts();
}

export async function loadHabits() {
  return getHabits();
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

/**
 * 编辑页专用：只把变更字段 PATCH 到 /pages/tasks/item/:id，再灌本地。
 * 超时抛 EditTaskSaveTimeoutError（UI 弹框）；不再走通用 /data/tasks CRUD。
 */
export async function patchEditTaskEntity(
  taskId: string,
  patch: UpdateTaskInput,
): Promise<Record<string, unknown>> {
  const keys = Object.keys(patch) as (keyof UpdateTaskInput)[];
  if (keys.length === 0) {
    const local = await getTaskById(taskId);
    if (!local) throw new Error('任务不存在');
    return local as unknown as Record<string, unknown>;
  }

  const db = await getDatabase();
  const localOcc = db
    ? await db.getFirstAsync<{ server_rev?: number | null }>(
        `SELECT server_rev FROM tasks WHERE id = ? LIMIT 1`,
        [taskId],
      )
    : null;

  const body = attachPushOccFields({
    ...patch,
    expected_rev: Number(localOcc?.server_rev ?? 0) || 0,
  }) as EditTaskPatchBody;

  try {
    const serverRow = await apiPatchEditTask(taskId, body);
    assertCrudRowPersisted(serverRow, '任务');
    await hydrateLocalFromServerRow('tasks', serverRow);
    return serverRow;
  } catch (e) {
    if (isAbortError(e) || e instanceof EditTaskSaveTimeoutError) {
      throw new EditTaskSaveTimeoutError();
    }
    throw formatServerFirstWriteError('任务', e);
  }
}

export async function deleteTaskEntity(taskId: string) {
  return deleteTask(taskId);
}

export async function countIncompleteDescendantTasks(taskId: string) {
  return repoCountIncompleteDescendantTasks(taskId);
}

export async function cascadeParentTaskStatusAfterChildChange(
  ...args: Parameters<typeof repoCascadeParentTaskStatusAfterChildChange>
) {
  return repoCascadeParentTaskStatusAfterChildChange(...args);
}

export async function insertTaskExecutionEventEntity(
  ...args: Parameters<typeof insertTaskExecutionEvent>
) {
  return insertTaskExecutionEvent(...args);
}

export async function applyTaskCompletionPointsRewardEntity(
  ...args: Parameters<typeof applyTaskCompletionPointsReward>
) {
  return applyTaskCompletionPointsReward(...args);
}

export async function tryCompleteTaskByBoundHabitsEntity(
  ...args: Parameters<typeof tryCompleteTaskByBoundHabits>
) {
  return tryCompleteTaskByBoundHabits(...args);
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

export async function tightenDescendantTasks(
  ...args: Parameters<typeof tightenDescendantTasksOf>
) {
  return tightenDescendantTasksOf(...args);
}

export async function resyncTaskDeadlineReminder(
  ...args: Parameters<typeof resyncTaskDeadlineReminderForTaskId>
) {
  return resyncTaskDeadlineReminderForTaskId(...args);
}

export async function syncScheduleSlotReminders() {
  return syncScheduleSlotReminderNotifications();
}

export async function acknowledgeTaskInbox(taskId: string) {
  const { acknowledgeInboxSources } = await import(
    '@/lib/repositories/notifications/notification-inbox'
  );
  return acknowledgeInboxSources({ entity: { kind: 'task', id: taskId } });
}

/** @deprecated P4.3：脏表推送已退役 */
export async function markTaskTablesDirty() {
  // no-op
}

/** @deprecated P4.3：主任务已专用 PATCH；不再后台冲刷 */
export async function pushTaskSync() {
  // no-op
}

export {
  isTaskShelvedStatus,
  isTaskTerminalStatus,
  normalizeTaskPriority,
} from '@/lib/repositories/tasks/task.types';
export type { TaskPriority, TaskRow, TaskStatus } from '@/lib/repositories/tasks/task.types';
export {
  mergeProgressCountersIntoExtraDataString,
  parseProgressCounters,
  stampProgressCountersSinceYmd,
  validateProgressCountersForSave,
} from '@/lib/repositories/progress/progress-counters';
export type { ProgressCounter } from '@/lib/repositories/progress/progress-counters';
export {
  mergeBoundHabitIdsIntoExtraData,
  parseBoundHabitIdsFromExtraData,
} from '@/lib/repositories/tasks/task-habit-binding';
export type { HabitRow } from '@/lib/repositories/habits/habit.types';
