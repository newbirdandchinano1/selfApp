/**
 * tasks 域 public API（3.C.2）。
 * 对齐 task + frog + execution + habit-binding 导出面。
 * 既有 deep-import 路径保持兼容；新代码优先本门面。
 *
 * @see REPO_TASKS.md
 */

export type {
  TaskStatus,
  TaskPriority,
  TaskRow,
  CreateTaskInput,
  UpdateTaskInput,
  TaskCategoryRow,
  CreateTaskCategoryInput,
  UpdateTaskCategoryInput,
} from './task.types';
export {
  isTaskTerminalStatus,
  isTaskShelvedStatus,
  isTaskActiveStatus,
  normalizeTaskPriority,
} from './task.types';

export type { TaskTreeNode, ParentTaskCascadeChange, TaskWriteOptions, TaskOverviewListFilter, TaskDueDayAggregateRow } from './task';
export {
  createTask,
  updateTask,
  deleteTask,
  getTaskById,
  getTasksByIds,
  getTasks,
  getTasksForOverviewList,
  getTasksDueOnDate,
  getTaskDueDayAggregatesForRange,
  countDoneTasksCompletedBetween,
  getTasksByProjectId,
  getProjectTaskTreeMap,
  getChildTasksByParentTaskId,
  getTaskTreeByRootTaskId,
  buildTaskTreeFromRows,
  countTaskTreeNodes,
  reorderProjectTaskSiblings,
  countIncompleteDescendantTasks,
  getEligibleParentTaskCandidates,
  cascadeParentTaskStatusAfterChildChange,
  countIncompleteTasksByProjectId,
  getTaskCompletionStatsByProjectId,
  getTaskCompletionStatsByProjectIds,
  deleteTasksByProjectId,
  clearProjectTasksCategoryIds,
  assignProjectIdToTaskSubtree,
  createTaskCategory,
  getTaskCategories,
  reorderTaskCategories,
  updateTaskCategory,
  deleteTaskCategory,
} from './task';

export {
  insertFrogCompletionEvent,
  getFrogCompletedTaskIdsByDayRange,
  getFrogCompletionCountsByDayRange,
  getFrogCompletionsForAssignedDay,
  backfillFrogCompletionEventsFromTasks,
  frogCompletionItemToSnapshotTaskRow,
  isFrogSubjectDeleted,
  FROG_SUBJECT_DELETED_KEY,
} from './frog-completion-events';
export type {
  FrogCompletionEventAction,
  FrogCompletionSubject,
  FrogCompletionDayItem,
} from './frog-completion-events';

export {
  insertTaskExecutionEvent,
  getTaskExecutionEventsForLocalDay,
  getNetCompletedTaskEventsForLocalDay,
  getTaskExecutionEventsByAction,
  getTaskExecutionEventsByActionPage,
  countTaskExecutionEventsInScope,
  countTaskExecutionEventsByAction,
  getRecentTaskExecutionEvents,
  getRecentExecutionEventsForTaskIds,
  getRecentTaskExecutionEventsPage,
  getTaskCompletedTaskIdsByDayRange,
  getTaskCompletionCountsByDayRange,
  getFirstCompletedEventDayYmd,
  getTaskGlobalInsightCounts,
} from './task-execution-events';
export type {
  TaskExecutionEventAction,
  TaskExecutionEventWithTitle,
} from './task-execution-events';

export {
  parseBoundHabitIdsFromExtraData,
  parseBoundHabitIdFromExtraData,
  mergeBoundHabitIdsIntoExtraData,
  mergeBoundHabitIdIntoExtraData,
  taskHasBoundHabit,
  isHabitGoalMetForTaskBinding,
  getTodayHabitCount,
  areAllBoundHabitsGoalMet,
  completeTasksBoundToHabitIfGoalMet,
  tryCompleteTaskByBoundHabits,
  syncAllHabitBoundTaskCompletions,
} from './task-habit-binding';
export type {
  HabitBoundTaskSyncChange,
  CompleteTasksBoundToHabitResult,
} from './task-habit-binding';

export {
  ensureTaskCategoryMirrorLocally,
  ensureProjectToTaskCategoryMirrorTriggers,
} from './task-category-mirror';
