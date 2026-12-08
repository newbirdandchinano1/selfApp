/**
 * edit-project 表单纯规则（无 React）。
 * 树进度 / subtask map / week plan / deadline 文案等；落库经 edit-project-persist。
 */
import { extractDueDateFromDeadlineText } from '@/hooks/entity-form/validation';
import { resolveTaskNoteText } from '@/lib/acceptance-criteria';
import { getIsLongTermTask } from '@/lib/tasks/long-term-task';
import {
  getFrogAssignedDates,
  hasActiveFrogAssignment,
} from '@/lib/tasks/frog-assignment';
import { noteImageUrisEqual, parseNoteImageUris, parseNoteImageUrisFromObject } from '@/lib/memo/note-image-extra';
import { INBOX_PROJECT_CATEGORY_ID } from '@/lib/repositories/projects/constants';
import { toYmd } from '@/lib/tasks/schedule-inherit';
import { formatScheduleTimeHm } from '@/lib/schedule/meta';
import type { PickedScheduleMeta } from '@/lib/tasks/schedule-picker-bridge';
import { parseBoundHabitIdsFromExtraData } from '@/lib/repositories/tasks/task-habit-binding';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskPriority, TaskRow } from '@/lib/repositories/tasks/task.types';

export type WeekPlanItem = {
  id: string;
  title: string;
  ymd: string;
  dayLabel: string;
  timeLabel: string;
  inGrid: boolean;
};

export type Subtask = {
  id: string;
  title: string;
  done: boolean;
  priority?: string;
  priorityLabel?: string;
  deadline?: string;
  deadlineText?: string;
  reminder?: string;
  reminderText?: string;
  repeat?: string;
  repeatText?: string;
  note?: string;
  noteImageUris?: string[];
  acceptanceCriteria?: string;
  schedule?: ProjectScheduleMeta | null;
  boundHabitIds?: string[];
  isLongTermTask?: boolean;
  icon?: string;
};

export type SubtaskNode = Subtask & { children: SubtaskNode[] };

export type ProjectScheduleMeta = PickedScheduleMeta;

export type ProjectExtraData = {
  schedule?: ProjectScheduleMeta | null;
  [key: string]: unknown;
};

export type DateLimitYmd = {
  start?: string;
  end?: string;
};

export function formatFrogAssignDayLabel(ymd: string, todayYmd: string): string {
  if (ymd === todayYmd) return '今天';
  try {
    const d = new Date(`${ymd}T12:00:00`);
    const week = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()] ?? '';
    return `周${week}`;
  } catch {
    return ymd.slice(5);
  }
}

export function getProjectTreeTaskProgress(nodes: TaskTreeNode[]): {
  total: number;
  done: number;
  ratio: number;
} {
  let total = 0;
  let done = 0;
  const walk = (list: TaskTreeNode[]) => {
    for (const n of list) {
      total += 1;
      if (n.status === 'done' || n.status === 'cancelled') done += 1;
      const ch = Array.isArray(n.children) ? n.children : [];
      if (ch.length > 0) walk(ch);
    }
  };
  walk(nodes);
  return { total, done, ratio: total > 0 ? done / total : 0 };
}

export function countFrogLeaves(nodes: TaskTreeNode[], todayYmd: string): number {
  let n = 0;
  const walk = (list: TaskTreeNode[]) => {
    for (const node of list) {
      const children = Array.isArray(node.children) ? node.children : [];
      if (children.length === 0 && hasActiveFrogAssignment(node.extra_data, todayYmd)) n += 1;
      if (children.length > 0) walk(children);
    }
  };
  walk(nodes);
  return n;
}

export function collectTaskTreeIds(nodes: TaskTreeNode[]): string[] {
  return nodes.flatMap((n) => [n.id, ...collectTaskTreeIds(n.children ?? [])]);
}

export function collectLeafTasks(nodes: TaskTreeNode[]): TaskTreeNode[] {
  const leaves: TaskTreeNode[] = [];
  const walk = (list: TaskTreeNode[]) => {
    for (const node of list) {
      const children = Array.isArray(node.children) ? node.children : [];
      if (children.length === 0) leaves.push(node);
      else walk(children);
    }
  };
  walk(nodes);
  return leaves;
}

export function formatHmFromScheduleTime(raw: string | null | undefined): string {
  return formatScheduleTimeHm(raw);
}

export function formatActivityWhen(createdAt: string, todayYmd: string): string {
  const trimmed = createdAt.trim();
  const day = trimmed.slice(0, 10);
  const timeMatch = /(\d{2}):(\d{2})/.exec(trimmed);
  const hm = timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    if (day === todayYmd) return hm || '今天';
    try {
      const d = new Date(`${day}T12:00:00`);
      const t = new Date(`${todayYmd}T12:00:00`);
      const diff = Math.round((t.getTime() - d.getTime()) / 86400000);
      if (diff === 1) return '昨天';
      if (diff > 1 && diff < 7) return `${diff} 天前`;
    } catch {
      /* ignore */
    }
    const [, m, dd] = day.split('-');
    return `${Number(m)}/${Number(dd)}`;
  }
  return hm || trimmed.slice(5, 16);
}

export function activityActionLabel(action: string): string {
  if (action === 'completed') return '完成';
  if (action === 'reopened') return '恢复为待办';
  return action;
}

export function filterTreeHideCompleted(nodes: TaskTreeNode[]): TaskTreeNode[] {
  return nodes
    .filter((n) => n.status !== 'done' && n.status !== 'cancelled')
    .map((n) => ({
      ...n,
      children: filterTreeHideCompleted(n.children ?? []),
    }));
}

export function markDoneInTaskTree(nodes: TaskTreeNode[], taskId: string, done: boolean): TaskTreeNode[] {
  return nodes.map((n) => {
    if (n.id === taskId) {
      return { ...n, status: done ? 'done' : 'todo', completed_at: done ? new Date().toISOString() : null };
    }
    if (!n.children?.length) return n;
    return { ...n, children: markDoneInTaskTree(n.children, taskId, done) };
  });
}

export function formatDate(value: string): string {
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTime(value: string): string {
  return formatScheduleTimeHm(value) || value.slice(11, 16);
}

export function normalizeProjectCategoryId(categoryId: string | null | undefined): string | null {
  return !categoryId || categoryId === INBOX_PROJECT_CATEGORY_ID ? null : categoryId;
}

/** 未在弹窗中改分类时保留加载时的 category_id，避免 focus 重载把 selectedCategoryId 置空后误保存为未分类 */
export function resolveProjectCategoryIdForSave(
  selectedId: string | null,
  snapshotCategoryId: string | null | undefined,
  categoryTouched: boolean,
): string | null {
  if (categoryTouched) {
    return normalizeProjectCategoryId(selectedId);
  }
  return normalizeProjectCategoryId(snapshotCategoryId ?? selectedId);
}

export function parseProjectExtraData(raw: string | null): ProjectExtraData {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ProjectExtraData;
    }
    return {};
  } catch {
    return {};
  }
}

export function parseTaskExtraData(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function buildWeekPlanItems(
  nodes: TaskTreeNode[],
  weekStartYmd: string,
  weekEndYmd: string,
  todayYmd: string,
): WeekPlanItem[] {
  const leaves = collectLeafTasks(nodes).filter(
    (n) => n.status !== 'done' && n.status !== 'cancelled',
  );
  const items: WeekPlanItem[] = [];
  for (const leaf of leaves) {
    const frogInWeek = getFrogAssignedDates(leaf.extra_data).filter(
      (d) => d >= weekStartYmd && d <= weekEndYmd,
    );
    const extra = parseTaskExtraData(leaf.extra_data);
    const schedule =
      extra.schedule && typeof extra.schedule === 'object' && !Array.isArray(extra.schedule)
        ? (extra.schedule as ProjectScheduleMeta)
        : null;
    const dueYmd = leaf.due_date ? toYmd(leaf.due_date) : null;
    const scheduleDate = schedule?.date ? toYmd(schedule.date) : null;
    const rangeStart = schedule?.range?.start ? toYmd(schedule.range.start) : null;
    const rangeEnd = schedule?.range?.end ? toYmd(schedule.range.end) : null;

    let anchorYmd: string | null = null;
    if (frogInWeek.length > 0) {
      anchorYmd = frogInWeek[frogInWeek.length - 1]!;
    } else if (dueYmd && dueYmd >= weekStartYmd && dueYmd <= weekEndYmd) {
      anchorYmd = dueYmd;
    } else if (scheduleDate && scheduleDate >= weekStartYmd && scheduleDate <= weekEndYmd) {
      anchorYmd = scheduleDate;
    } else if (rangeStart && rangeEnd && rangeStart <= weekEndYmd && rangeEnd >= weekStartYmd) {
      anchorYmd = rangeStart >= weekStartYmd ? rangeStart : weekStartYmd;
    }
    if (!anchorYmd) continue;

    const timeLabel = schedule?.hasExactTime
      ? formatHmFromScheduleTime(schedule.startTime)
      : schedule?.allDay
        ? '全天'
        : '';
    items.push({
      id: leaf.id,
      title: leaf.title.trim() || '未命名任务',
      ymd: anchorYmd,
      dayLabel: formatFrogAssignDayLabel(anchorYmd, todayYmd),
      timeLabel,
      inGrid: frogInWeek.length > 0,
    });
  }
  return items.sort((a, b) => a.ymd.localeCompare(b.ymd) || a.title.localeCompare(b.title));
}

export function fromTaskPriority(value: TaskPriority): string {
  if (value >= 4) return '紧急重要';
  if (value === 3) return '紧急不重要';
  if (value === 2) return '不紧急重要';
  if (value === 1) return '不紧急不重要';
  return '';
}

export function mapTaskRowToSubtask(task: TaskRow): Subtask {
  const extraData = parseTaskExtraData(task.extra_data);
  const reminder = typeof extraData.reminder === 'string' ? extraData.reminder : '';
  const repeat = typeof extraData.repeat === 'string' ? extraData.repeat : '';
  const priorityLabel = fromTaskPriority(task.priority);
  const isLongTermTask = getIsLongTermTask(task.extra_data);
  return {
    id: task.id,
    title: task.title,
    done: task.status === 'done',
    priority: priorityLabel,
    priorityLabel,
    deadline: task.due_date ? formatDate(task.due_date) : '',
    deadlineText: task.due_date ? formatDate(task.due_date) : '',
    reminder,
    reminderText: reminder,
    repeat,
    repeatText: repeat,
    note: resolveTaskNoteText(task.note, task.description, isLongTermTask),
    noteImageUris: parseNoteImageUris(task.extra_data),
    acceptanceCriteria: task.description ?? '',
    boundHabitIds: parseBoundHabitIdsFromExtraData(task.extra_data),
    isLongTermTask,
  };
}

export function mapTaskTreeToSubtaskNodes(nodes: TaskTreeNode[]): SubtaskNode[] {
  return nodes.map((n) => ({
    ...mapTaskRowToSubtask(n),
    children: mapTaskTreeToSubtaskNodes(n.children),
  }));
}

export function collectAllSubtaskIds(nodes: SubtaskNode[]): string[] {
  return nodes.flatMap((n) => [n.id, ...collectAllSubtaskIds(n.children)]);
}

export function isProjectSubtaskUnchanged(
  existing: TaskRow,
  subtask: Subtask,
  parentTaskId: string | null,
): boolean {
  const existingExtra = parseTaskExtraData(existing.extra_data);
  const nextExtra = JSON.stringify({
    ...existingExtra,
    reminder: subtask.reminder || subtask.reminderText || '',
    repeat: subtask.repeat || subtask.repeatText || '',
  });
  const nextStatus = (subtask.done ? 'done' : 'todo') as TaskRow['status'];
  const nextDue = extractDueDateFromDeadlineText(subtask.deadline || subtask.deadlineText || '');
  const longTerm = subtask.isLongTermTask === true;
  const nextDescription = longTerm ? subtask.acceptanceCriteria?.trim() || null : null;
  const nextNote = longTerm ? null : subtask.note?.trim() || null;
  const nextNoteImages = longTerm ? [] : (subtask.noteImageUris ?? []);
  const existingNoteImages = parseNoteImageUrisFromObject(existingExtra);
  return (
    existing.title === (subtask.title.trim() || '未命名任务') &&
    (existing.description ?? null) === nextDescription &&
    (existing.note ?? null) === nextNote &&
    noteImageUrisEqual(existingNoteImages, nextNoteImages) &&
    existing.status === nextStatus &&
    (existing.due_date?.slice(0, 10) ?? null) === (nextDue ?? null) &&
    (existing.extra_data ?? null) === nextExtra &&
    (existing.parent_task_id ?? null) === (parentTaskId ?? null)
  );
}

export function flattenSubtasksWithParents(
  nodes: SubtaskNode[],
  parentId: string | null,
): Array<{ subtask: Subtask; parent_task_id: string | null }> {
  const out: Array<{ subtask: Subtask; parent_task_id: string | null }> = [];
  for (const n of nodes) {
    const { children, ...rest } = n;
    out.push({ subtask: rest, parent_task_id: parentId });
    out.push(...flattenSubtasksWithParents(children, n.id));
  }
  return out;
}

export function markDoneInSubtaskTree(nodes: SubtaskNode[], taskId: string, done: boolean): SubtaskNode[] {
  return nodes.map((n) => {
    if (n.id === taskId) return { ...n, done };
    if (n.children.length === 0) return n;
    return { ...n, children: markDoneInSubtaskTree(n.children, taskId, done) };
  });
}

export function buildDeadlineTextFromSchedule(schedule: ProjectScheduleMeta | null) {
  if (!schedule) return '';
  if (schedule.mode === 'time' && schedule.range) {
    const rangeStart = formatDate(schedule.range.start);
    const rangeEnd = formatDate(schedule.range.end);
    const rangeLabel = rangeStart === rangeEnd ? rangeStart : `${rangeStart} ~ ${rangeEnd}`;
    const timeLabel = schedule.allDay
      ? '全天'
      : `${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}`;
    return `${rangeLabel} ${timeLabel}`;
  }
  if (schedule.date) {
    const dateLabel = formatDate(schedule.date);
    const timeLabel = schedule.allDay
      ? '全天'
      : schedule.hasExactTime
        ? formatTime(schedule.startTime)
        : '';
    return timeLabel ? `${dateLabel} ${timeLabel}` : dateLabel;
  }
  return '';
}
