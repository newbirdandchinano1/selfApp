/**
 * 独立待办用例写入协调（无 React）：
 * 快捷新建、搁置/激活/放弃/恢复、删除、升级项目、优先级写入与 sheet 目标构造。
 */
import type { QuickPriorityTarget } from '@/components/tasks/QuickPrioritySheet';
import {
  writeProjectUpdate,
  writeTaskCreate,
  writeTaskDelete,
  writeTaskUpdate,
} from '@/hooks/tasks/tasks-entity-writes';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import {
  DEFAULT_TODO_ICON,
  mergeIconIntoExtraData,
} from '@/lib/constants/entity-icon-choices';
import {
  resolveProjectDueYmdForPriority,
  resolveTaskDueYmdForPriority,
  shouldLockNonUrgentPriority,
} from '@/lib/tasks/due-soon-priority-bump';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { isProjectScheduleExpired } from '@/lib/repositories/projects/project-schedule-status';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import {
  markTaskCancelled,
  uncancelTask,
} from '@/lib/repositories/projects/sync-workflow-status';
import { insertTaskExecutionEvent } from '@/lib/repositories/tasks/task-execution-events';
import type { CreateTaskInput, TaskRow } from '@/lib/repositories/tasks/task.types';
import { normalizeTaskPriority } from '@/lib/repositories/tasks/task.types';
import {
  DEFAULT_NEW_TODO_REWARD_POINTS,
  mergeRewardPointsIntoExtraData,
} from '@/lib/reward-points';
import { isStandaloneTodoOverdue } from '@/lib/tasks/standalone-todo-visibility';
import {
  upgradeStandaloneTodoToProject,
  type UpgradeStandaloneTodoResult,
} from '@/lib/tasks/standalone-todo-to-project';

export type QuickStandaloneTodoBuild = {
  id: string;
  optimisticTask: TaskRow;
  createInput: CreateTaskInput;
};

/** 构造快捷独立待办的乐观行 + 写入入参 */
export function buildQuickStandaloneTodo(title: string): QuickStandaloneTodoBuild {
  const id = makeTimestampEntityId('tsk_', 8);
  const now = formatTaskAuditDatetimeLocal();
  const quickExtra = mergeRewardPointsIntoExtraData(
    mergeIconIntoExtraData(null, DEFAULT_TODO_ICON, DEFAULT_TODO_ICON),
    DEFAULT_NEW_TODO_REWARD_POINTS,
  );
  const optimisticTask: TaskRow = {
    id,
    project_id: null,
    category_id: null,
    parent_task_id: null,
    title,
    description: null,
    note: null,
    status: 'todo',
    priority: 0,
    due_date: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
    sync_status: 'synced',
    extra_data: quickExtra,
    sort_order: 0,
  };
  return {
    id,
    optimisticTask,
    createInput: {
      id,
      project_id: null,
      category_id: null,
      parent_task_id: null,
      title,
      note: null,
      status: 'todo',
      priority: 0,
      due_date: null,
      extra_data: quickExtra,
    },
  };
}

export async function writeQuickStandaloneTodoCreate(
  input: CreateTaskInput,
): Promise<void> {
  await writeTaskCreate(input);
}

/** 激活搁置待办：写状态 + 尽力记 reopened 事件 */
export async function writeActivateShelvedTodo(
  taskId: string,
  taskTitle: string | null,
): Promise<void> {
  await writeTaskUpdate(taskId, { status: 'todo', completed_at: null });
  try {
    await insertTaskExecutionEvent(taskId, 'reopened', taskTitle);
  } catch (logErr) {
    console.warn('记录待办激活事件失败', logErr);
  }
}

export async function writeShelveStandaloneTodo(taskId: string): Promise<void> {
  await writeTaskUpdate(taskId, { status: 'shelved', completed_at: null });
}

export async function writeCancelStandaloneTodo(
  taskId: string,
  logicalTodayYmd: string,
): Promise<void> {
  await markTaskCancelled(taskId, logicalTodayYmd);
}

export async function writeUncancelStandaloneTodo(taskId: string): Promise<void> {
  await uncancelTask(taskId);
}

export async function writeDeleteStandaloneTodo(taskId: string): Promise<void> {
  await writeTaskDelete(taskId);
}

export async function writeUpgradeStandaloneTodo(
  taskId: string,
): Promise<UpgradeStandaloneTodoResult> {
  return upgradeStandaloneTodoToProject(taskId);
}

export async function writeTodoPriority(
  taskId: string,
  priority: 0 | 1 | 2 | 3 | 4,
): Promise<void> {
  await writeTaskUpdate(taskId, { priority: normalizeTaskPriority(priority) });
}

export async function writeProjectPriority(
  projectId: string,
  priority: 0 | 1 | 2 | 3 | 4,
): Promise<void> {
  await writeProjectUpdate(projectId, { priority: normalizeTaskPriority(priority) });
}

export function buildQuickPriorityTargetForTodo(
  task: TaskRow,
  logicalTodayYmd: string,
): QuickPriorityTarget {
  const overdue = isStandaloneTodoOverdue(task, logicalTodayYmd);
  const dueYmd = resolveTaskDueYmdForPriority(task);
  return {
    kind: 'task',
    id: task.id,
    title: task.title?.trim() || '待办',
    priority: normalizeTaskPriority(task.priority),
    lockNonUrgent: shouldLockNonUrgentPriority(logicalTodayYmd, dueYmd, { overdue }),
  };
}

export function buildQuickPriorityTargetForProject(
  project: ProjectRow,
  logicalTodayYmd: string,
): QuickPriorityTarget {
  const overdue = isProjectScheduleExpired(project, logicalTodayYmd);
  const dueYmd = resolveProjectDueYmdForPriority(project);
  return {
    kind: 'project',
    id: project.id,
    title: project.name?.trim() || '项目',
    priority: normalizeTaskPriority(project.priority),
    lockNonUrgent: shouldLockNonUrgentPriority(logicalTodayYmd, dueYmd, { overdue }),
  };
}
