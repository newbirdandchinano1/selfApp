import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { ensureLocalRowPresent } from '@/lib/api-local-row';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { readApiTable } from '@/lib/api-read';
import { compareDatetimeDesc, isYmdInRange, matchesOverviewScope, ymdFromDatetime } from '@/lib/api-read-helpers';
import { taskHasRepeatingSchedule } from '@/lib/tasks/task-repeat-schedule';
import { getDatabase } from '../../database.native';

export type TaskExecutionEventAction = 'completed' | 'reopened';

/** 热力图聚合只读本地，避免 REST 全量拉取 reconcile 覆盖刚写入的事件 */
const HEATMAP_EVENT_READ_OPTS = { serverFallback: true, cacheOnly: true as const };

type TaskRowLite = {
  id: string;
  title?: string | null;
  project_id?: string | null;
  parent_task_id?: string | null;
  status?: string;
  extra_data?: string | null;
};

type EventRowLite = {
  id: string;
  task_id: string;
  action: string;
  created_at: string;
  task_title?: string | null;
};

/**
 * 非重复待办：整条任务只保留最新一次操作（撤销则从热力图消失，再完成只计今天）。
 * 重复待办：同一任务 + 本地日只保留最新一次。
 * 仅当最新为 completed 时计入热力图。
 */
function filterNetCompletedTaskEvents<T extends EventRowLite>(
  events: T[],
  repeatingTaskIds: Set<string>,
): T[] {
  const latestByKey = new Map<string, T>();
  for (const e of events) {
    const day = ymdFromDatetime(e.created_at);
    if (!day) continue;
    const groupKey = repeatingTaskIds.has(e.task_id) ? `${e.task_id}\0${day}` : e.task_id;
    const prev = latestByKey.get(groupKey);
    if (!prev || compareDatetimeDesc(prev.created_at, e.created_at) > 0) {
      latestByKey.set(groupKey, e);
    }
  }
  return [...latestByKey.values()].filter((e) => e.action === 'completed');
}

export type TaskExecutionEventWithTitle = {
  id: string;
  task_id: string;
  action: string;
  created_at: string;
  task_title: string | null;
};

type ScopedExecutionEvents = {
  events: TaskExecutionEventWithTitle[];
  repeatingTaskIds: Set<string>;
};

async function loadScopedExecutionEvents(): Promise<ScopedExecutionEvents> {
  const [events, tasks] = await Promise.all([
    readApiTable<EventRowLite>('task_execution_events', HEATMAP_EVENT_READ_OPTS),
    readApiTable<TaskRowLite>('tasks', HEATMAP_EVENT_READ_OPTS),
  ]);
  const taskById = new Map(tasks.map(t => [t.id, t]));
  const repeatingTaskIds = new Set<string>();
  for (const t of tasks) {
    if (taskHasRepeatingSchedule(t.extra_data ?? null)) repeatingTaskIds.add(t.id);
  }
  return {
    repeatingTaskIds,
    events: events
      .filter(e => {
        const t = taskById.get(e.task_id);
        return t && matchesOverviewScope(t);
      })
      .map(e => {
        const t = taskById.get(e.task_id);
        const title = t?.title?.trim() || e.task_title?.trim() || null;
        return { id: e.id, task_id: e.task_id, action: e.action, created_at: e.created_at, task_title: title };
      }),
  };
}

export async function insertTaskExecutionEvent(
  taskId: string,
  action: TaskExecutionEventAction,
  taskTitle: string | null,
  opts?: { deferSync?: boolean },
): Promise<void> {
  const taskReady = await ensureLocalRowPresent('tasks', taskId);
  if (!taskReady) {
    throw new Error('任务尚未同步到本地，无法记录执行事件');
  }
  const id = makeTimestampEntityId('tevt_', 8);
  const createdAt = formatTaskAuditDatetimeLocal();

  if (opts?.deferSync) {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT INTO task_execution_events (id, task_id, action, created_at, task_title, sync_status)
       VALUES (?, ?, ?, ?, ?, 'pending_create')`,
      [id, taskId, action, createdAt, taskTitle?.trim() || null],
    );
    invalidateInflightApiTableFetch('task_execution_events');
    return;
  }

  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    isDuplicateRecordApiError,
    apiUpdateRecord,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id,
    task_id: taskId,
    action,
    created_at: createdAt,
    task_title: taskTitle?.trim() || null,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>(
        'task_execution_events',
        payload,
      );
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>(
        'task_execution_events',
        id,
        payload,
      );
    }
    assertCrudRowPersisted(serverRow, '执行事件');
    await hydrateLocalFromServerRow('task_execution_events', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('执行事件', e);
  }
  invalidateInflightApiTableFetch('task_execution_events');
}

/** 某一本地日内的全部执行事件（含完成与恢复），按时间正序 */
export async function getTaskExecutionEventsForLocalDay(ymd: string): Promise<TaskExecutionEventWithTitle[]> {
  const { events } = await loadScopedExecutionEvents();
  return events
    .filter(e => ymdFromDatetime(e.created_at) === ymd)
    .sort((a, b) => compareDatetimeDesc(a.created_at, b.created_at) * -1);
}

/** 某一本地日内仍有效的「标记完成」记录（取消完成后再完成只计一次） */
export async function getNetCompletedTaskEventsForLocalDay(ymd: string): Promise<TaskExecutionEventWithTitle[]> {
  const { events, repeatingTaskIds } = await loadScopedExecutionEvents();
  return filterNetCompletedTaskEvents(events, repeatingTaskIds)
    .filter(e => ymdFromDatetime(e.created_at) === ymd)
    .sort((a, b) => compareDatetimeDesc(a.created_at, b.created_at) * -1);
}

export async function getTaskExecutionEventsByAction(
  action: TaskExecutionEventAction,
  limit = 500
): Promise<TaskExecutionEventWithTitle[]> {
  return getTaskExecutionEventsByActionPage(action, limit, 0);
}

export async function getTaskExecutionEventsByActionPage(
  action: TaskExecutionEventAction,
  limit: number,
  offset: number
): Promise<TaskExecutionEventWithTitle[]> {
  const { events } = await loadScopedExecutionEvents();
  return events
    .filter(e => e.action === action)
    .sort((a, b) => compareDatetimeDesc(a.created_at, b.created_at))
    .slice(offset, offset + limit);
}

export async function countTaskExecutionEventsInScope(): Promise<number> {
  return (await loadScopedExecutionEvents()).events.length;
}

export async function countTaskExecutionEventsByAction(action: TaskExecutionEventAction): Promise<number> {
  return (await loadScopedExecutionEvents()).events.filter(e => e.action === action).length;
}

export async function getRecentTaskExecutionEvents(limit: number): Promise<TaskExecutionEventWithTitle[]> {
  return getRecentTaskExecutionEventsPage(limit, 0);
}

/**
 * 某任务及其子孙的最近执行事件（完成 / 恢复），按时间倒序。
 * 直查本地 SQLite，不限 overview 独立待办口径。
 */
export async function getRecentExecutionEventsForTaskIds(
  taskIds: string[],
  limit = 3,
): Promise<TaskExecutionEventWithTitle[]> {
  const ids = [...new Set(taskIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0 || limit <= 0) return [];
  const db = await getDatabase();
  if (!db) return [];
  const placeholders = ids.map(() => '?').join(',');
  const rows = await db.getAllAsync<EventRowLite>(
    `SELECT id, task_id, action, created_at, task_title
       FROM task_execution_events
      WHERE sync_status != 'pending_delete'
        AND task_id IN (${placeholders})
      ORDER BY created_at DESC
      LIMIT ?`,
    [...ids, limit],
  );
  return (rows ?? []).map((e) => ({
    id: e.id,
    task_id: e.task_id,
    action: e.action,
    created_at: e.created_at,
    task_title: e.task_title?.trim() || null,
  }));
}

export async function getRecentTaskExecutionEventsPage(
  limit: number,
  offset: number
): Promise<TaskExecutionEventWithTitle[]> {
  const { events } = await loadScopedExecutionEvents();
  return events
    .sort((a, b) => compareDatetimeDesc(a.created_at, b.created_at))
    .slice(offset, offset + limit);
}

/** 按本地日历日返回已完成待办的 task_id 集合（与热力图口径一致，仅计 net completed） */
export async function getTaskCompletedTaskIdsByDayRange(
  startYmd: string,
  endYmd: string,
): Promise<Map<string, Set<string>>> {
  const { events, repeatingTaskIds } = await loadScopedExecutionEvents();
  const m = new Map<string, Set<string>>();
  for (const e of filterNetCompletedTaskEvents(events, repeatingTaskIds)) {
    const day = ymdFromDatetime(e.created_at);
    if (!day || !isYmdInRange(day, startYmd, endYmd)) continue;
    const set = m.get(day) ?? new Set<string>();
    set.add(e.task_id);
    m.set(day, set);
  }
  return m;
}

/** 按本地日历日统计「标记完成」次数 */
export async function getTaskCompletionCountsByDayRange(startYmd: string, endYmd: string): Promise<Map<string, number>> {
  const { events, repeatingTaskIds } = await loadScopedExecutionEvents();
  const m = new Map<string, number>();
  for (const e of filterNetCompletedTaskEvents(events, repeatingTaskIds)) {
    const day = ymdFromDatetime(e.created_at);
    if (!day || !isYmdInRange(day, startYmd, endYmd)) continue;
    m.set(day, (m.get(day) ?? 0) + 1);
  }
  return m;
}

export async function getFirstCompletedEventDayYmd(): Promise<string | null> {
  const { events, repeatingTaskIds } = await loadScopedExecutionEvents();
  const netEvents = filterNetCompletedTaskEvents(events, repeatingTaskIds);
  if (netEvents.length === 0) return null;
  const days = netEvents
    .map(e => ymdFromDatetime(e.created_at))
    .filter((d): d is string => Boolean(d))
    .sort();
  return days[0] ?? null;
}

export async function getTaskGlobalInsightCounts(): Promise<{
  totalActive: number;
  open: number;
  doneOrCancelled: number;
  recurring: number;
  completedEvents: number;
  reopenedEvents: number;
}> {
  const [tasks, scopedEvents] = await Promise.all([
    readApiTable<TaskRowLite>('tasks', HEATMAP_EVENT_READ_OPTS),
    loadScopedExecutionEvents(),
  ]);
  const scoped = tasks.filter(matchesOverviewScope);
  const open = scoped.filter(t => t.status !== 'done' && t.status !== 'cancelled').length;
  const doneOrCancelled = scoped.filter(t => t.status === 'done' || t.status === 'cancelled').length;
  const recurring = scoped.filter(t => taskHasRepeatingSchedule(t.extra_data ?? null)).length;
  return {
    totalActive: scoped.length,
    open,
    doneOrCancelled,
    recurring,
    completedEvents: scopedEvents.events.filter(e => e.action === 'completed').length,
    reopenedEvents: scopedEvents.events.filter(e => e.action === 'reopened').length,
  };
}
