/**
 * 重复待办滚动写路径（恢复为待办 / 清脏指派）。
 * 纯解析与判定见 `@/lib/tasks/task-repeat-schedule`。
 */

import { insertTaskExecutionEvent } from '@/lib/repositories/tasks/task-execution-events';
import { updateTask } from '@/lib/repositories/tasks/task-writes';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import {
  getCompletedLogicalYmd,
  getRepeatDoneOnYmd,
  isTaskRepeatDueOnLogicalDay,
  parseTaskRepeatExtraObject,
  parseTaskRepeatSchedule,
  patchExtraDataOnRepeatRollover,
} from '@/lib/tasks/task-repeat-schedule';

export type {
  TaskRepeatOption,
  TaskRepeatSchedule,
} from '@/lib/tasks/task-repeat-schedule';
export {
  getCompletedLogicalYmd,
  getRepeatDoneOnYmd,
  getTaskRepeatDisplayText,
  isTaskRepeatDueOnLogicalDay,
  parseTaskRepeatSchedule,
  patchExtraDataOnRepeatRollover,
  patchExtraDataOnRepeatTaskComplete,
  patchExtraDataOnRepeatTaskReopen,
  taskHasRepeatingSchedule,
} from '@/lib/tasks/task-repeat-schedule';

function collectFrogAssignDatesFromExtra(extra: Record<string, unknown>): string[] {
  const dates = new Set<string>();
  if (Array.isArray(extra.frogAssignedDates)) {
    for (const item of extra.frogAssignedDates) {
      if (typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.trim())) {
        dates.add(item.trim());
      }
    }
  }
  if (typeof extra.frogAssignedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(extra.frogAssignedOn.trim())) {
    dates.add(extra.frogAssignedOn.trim());
  }
  return [...dates].sort();
}

/** 已滚动到新周期但仍残留旧指派日的脏数据（升级前遗留） */
function patchExtraDataPruneStaleFrogAfterRollover(extraData: string | null): string | null {
  const base = parseTaskRepeatExtraObject(extraData);
  const rolloverYmd =
    typeof base.repeatLastRolloverYmd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(base.repeatLastRolloverYmd.trim())
      ? base.repeatLastRolloverYmd.trim()
      : '';
  if (!rolloverYmd) return null;

  const frogDates = collectFrogAssignDatesFromExtra(base);
  const sessionDone =
    typeof base.frogSessionCompletedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(base.frogSessionCompletedOn.trim())
      ? base.frogSessionCompletedOn.trim()
      : '';
  const hasStaleAssign = frogDates.length > 0 && frogDates.every((d) => d < rolloverYmd);
  const hasStaleSession = Boolean(sessionDone && sessionDone < rolloverYmd);
  if (!hasStaleAssign && !hasStaleSession) return null;

  if (hasStaleAssign) {
    delete base.frogAssignedOn;
    delete base.frogAssignedDates;
  }
  if (hasStaleSession) {
    delete base.frogSessionCompletedOn;
  }
  return JSON.stringify(base);
}

function shouldRolloverRepeatingTask(
  task: TaskRow,
  logicalTodayYmd: string,
  boundary: TasksDayBoundary,
): boolean {
  if (task.status !== 'done') return false;
  const schedule = parseTaskRepeatSchedule(task.extra_data);
  if (!schedule) return false;
  if (!isTaskRepeatDueOnLogicalDay(logicalTodayYmd, schedule)) return false;

  const doneOn = getRepeatDoneOnYmd(task.extra_data) ?? getCompletedLogicalYmd(task.completed_at, boundary);
  if (doneOn === logicalTodayYmd) return false;
  return true;
}

function shouldPruneStaleFrogAfterRepeatRollover(task: TaskRow): boolean {
  if (task.status !== 'todo' && task.status !== 'doing') return false;
  if (!parseTaskRepeatSchedule(task.extra_data)) return false;
  return patchExtraDataPruneStaleFrogAfterRollover(task.extra_data) != null;
}

/**
 * 在重复日将上一周期已完成的待办恢复为「待办」。
 * @returns 实际更新的任务条数
 */
export async function applyRepeatingTaskRollovers(
  tasks: TaskRow[],
  logicalTodayYmd: string,
  boundary: TasksDayBoundary,
): Promise<number> {
  let changed = 0;
  for (const task of tasks) {
    if (shouldRolloverRepeatingTask(task, logicalTodayYmd, boundary)) {
      try {
        await updateTask(task.id, {
          status: 'todo',
          completed_at: null,
          extra_data: patchExtraDataOnRepeatRollover(task.extra_data, logicalTodayYmd),
        }, { deferSync: true });
        try {
          await insertTaskExecutionEvent(task.id, 'reopened', task.title ?? null, { deferSync: true });
        } catch (e) {
          console.warn('记录重复待办恢复事件失败', task.id, e);
        }
        changed += 1;
      } catch (e) {
        console.warn('重复待办刷新失败', task.id, e);
      }
      continue;
    }

    // 升级前已滚动但仍带着旧「已指派」的脏数据：打开任务页时清掉
    if (!shouldPruneStaleFrogAfterRepeatRollover(task)) continue;
    const pruned = patchExtraDataPruneStaleFrogAfterRollover(task.extra_data);
    if (!pruned) continue;
    try {
      await updateTask(task.id, { extra_data: pruned }, { deferSync: true });
      changed += 1;
    } catch (e) {
      console.warn('清除重复待办过期青蛙指派失败', task.id, e);
    }
  }
  return changed;
}
