/**
 * 任务读路径（列表 / 单条 / 总览 / 截止日）（3.C.2）
 * 对外仍经 `@/lib/repositories/tasks/task` 或 `@/lib/repositories/tasks` 再导出。
 */

import {
  ymdFromAuditDatetime,
} from '@/lib/api-mysql-datetime';
import {
  compareDatetimeDesc,
  matchesOverviewScope,
  sortByUpdatedDesc,
  ymdFromDatetime,
} from '@/lib/api-read-helpers';
import { isYmdInRange } from '@/lib/date';
import { taskHasRepeatingSchedule } from '@/lib/tasks/task-repeat-schedule';
import { getDatabase } from '../../database.native';
import type { TaskRow } from './task.types';
import { loadAllTasks } from './task-local';

export async function getTaskById(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<TaskRow>(
    `SELECT * FROM tasks WHERE id = ? AND sync_status != 'pending_delete' LIMIT 1`,
    [id],
  );
  return row ?? null;
}

/** 按 id 批量读任务（去重）；用于日程提醒等避免 N+1 */
export async function getTasksByIds(ids: string[]): Promise<TaskRow[]> {
  const unique = [...new Set(ids.map(id => id.trim()).filter(Boolean))];
  if (unique.length === 0) return [];
  const db = await getDatabase();
  const placeholders = unique.map(() => '?').join(',');
  const rows = await db.getAllAsync<TaskRow>(
    `SELECT * FROM tasks WHERE id IN (${placeholders}) AND sync_status != 'pending_delete'`,
    unique,
  );
  return rows ?? [];
}

export async function getTasks(opts?: { forceRefresh?: boolean }) {
  const rows = await loadAllTasks(opts);
  return sortByUpdatedDesc(rows);
}

export type TaskOverviewListFilter = 'open' | 'doneOrCancelled' | 'totalActive' | 'recurring';

/** 待办总览概况卡片：按统计维度列出当前任务（与 getTaskGlobalInsightCounts 口径一致） */
export async function getTasksForOverviewList(filter: TaskOverviewListFilter): Promise<TaskRow[]> {
  const scoped = (await loadAllTasks()).filter(matchesOverviewScope);
  let filtered = scoped;
  if (filter === 'open') {
    filtered = scoped.filter(t => t.status !== 'done' && t.status !== 'cancelled');
  } else if (filter === 'doneOrCancelled') {
    filtered = scoped.filter(t => t.status === 'done' || t.status === 'cancelled');
  } else if (filter === 'recurring') {
    filtered = scoped.filter(t => taskHasRepeatingSchedule(t.extra_data));
  }
  return sortByUpdatedDesc(filtered);
}

/**
 * 统计 completed_at 落在 [startYmd, endYmd] 且 status=done 的任务数（本地）。
 * 供 profile-hub 本周节奏；无库返回 0。
 */
export async function countDoneTasksCompletedBetween(
  startYmd: string,
  endYmd: string,
): Promise<number> {
  const db = await getDatabase();
  if (!db) return 0;
  const tasks = await db.getAllAsync<{ status?: string; completed_at?: string | null }>(
    `SELECT status, completed_at FROM tasks WHERE sync_status != 'pending_delete'`,
  );
  return (tasks ?? []).filter((t) => {
    if (t.status !== 'done' || !t.completed_at) return false;
    const day = ymdFromAuditDatetime(t.completed_at);
    return day != null && isYmdInRange(day, startYmd, endYmd);
  }).length;
}

/** 截止日为指定本地日（YYYY-MM-DD）的任务，含子任务，按优先级与截止时间排序。 */
export async function getTasksDueOnDate(ymd: string) {
  const rows = await loadAllTasks();
  return rows
    .filter(t => {
      const day = ymdFromDatetime(t.due_date);
      return day === ymd;
    })
    .sort((a, b) => {
      const pa = a.priority ?? 0;
      const pb = b.priority ?? 0;
      if (pa !== pb) return pb - pa;
      const da = a.due_date ? Date.parse(a.due_date) : 0;
      const db = b.due_date ? Date.parse(b.due_date) : 0;
      if (da !== db) return da - db;
      return compareDatetimeDesc(a.updated_at, b.updated_at);
    });
}

export type TaskDueDayAggregateRow = {
  day: string;
  total: number;
  done: number;
};

/** 区间内每日截止任务数与已完成数（done/cancelled 视为 done），用于日历热力统计。 */
export async function getTaskDueDayAggregatesForRange(startYmd: string, endYmd: string): Promise<TaskDueDayAggregateRow[]> {
  const rows = await loadAllTasks();
  const byDay = new Map<string, { total: number; done: number }>();
  for (const t of rows) {
    const day = ymdFromDatetime(t.due_date);
    if (!day || day < startYmd || day > endYmd) continue;
    const agg = byDay.get(day) ?? { total: 0, done: 0 };
    agg.total += 1;
    if (t.status === 'done' || t.status === 'cancelled') agg.done += 1;
    byDay.set(day, agg);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, v]) => ({ day, total: v.total, done: v.done }));
}
