/**
 * edit-task 页实体读/写门面（任务/项目/习惯/附图/同步/收紧/提醒/积分/执行事件/收件箱）。
 * Screen 经此调用，不再直连 repository / note-images / sync / tighten / reminder 等模块。
 */
import {
  bindNoteImages,
  ensureNoteImagesRemote,
  releaseRemovedNoteImages,
} from '@/lib/memo/note-images';
import { getHabits } from '@/lib/repositories/habits/habit';
import { getHabitContexts } from '@/lib/repositories/habits/habit-context';
import { getProjectById } from '@/lib/repositories/projects/project';
import { applyTaskCompletionPointsReward } from '@/lib/services/points-grant';
import { markTablesDirty, pushPending } from '@/lib/services/page-dirty-push';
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
import { syncScheduleSlotReminderNotifications } from '@/lib/tasks/schedule-slot-reminder-notifications';
import { resyncTaskDeadlineReminderForTaskId } from '@/lib/tasks/task-deadline-reminder-notifications';
import { tightenDescendantTasksOf } from '@/lib/tasks/tighten-task-schedules';

const TASK_SYNC_TABLES = ['tasks'] as const;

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

export async function markTaskTablesDirty() {
  await markTablesDirty([...TASK_SYNC_TABLES]);
}

export async function pushTaskSync() {
  await pushPending({ awaitSync: true, rethrow: true });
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
