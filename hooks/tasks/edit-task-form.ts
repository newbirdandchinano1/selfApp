/**
 * edit-task 表单纯规则（无 React）。
 * 快照 / 优先级映射 / 子任务草稿；落库经 edit-task-persist。
 */
import { taskPriorityToKey, type TaskPriorityKey } from '@/hooks/composer/task-priority';
import {
  acceptanceChecklistToLines,
  parseAcceptanceChecklist,
  resolveTaskNoteText,
} from '@/lib/acceptance-criteria';
import {
  DEFAULT_TODO_ICON,
  normalizeEntityIcon,
  parseIconFromExtraData,
} from '@/lib/constants/entity-icon-choices';
import { getIsLongTermTask } from '@/lib/tasks/long-term-task';
import { parseNoteImageUris } from '@/lib/memo/note-image-extra';
import {
  parseBoundHabitIdsFromExtraData,
  parseProgressCounters,
  type ProgressCounter,
  type TaskPriority,
  type TaskRow,
  type TaskStatus,
} from '@/hooks/tasks/edit-task-entity-writes';
import { normalizeRewardPoints, parseRewardPointsFromExtraData } from '@/lib/reward-points';
import {
  buildDeadlineTextFromSchedule,
  dueDateFromScheduleMeta,
  formatDate,
  type DateLimitYmd,
} from '@/lib/tasks/schedule-inherit';
import type { PickedScheduleMeta } from '@/lib/tasks/schedule-picker-bridge';
import {
  formatNextTaskReminderLine,
  formatTaskReminderLabel,
} from '@/lib/tasks/task-reminder-schedule';

export type PriorityKey = TaskPriorityKey;
export type TaskScheduleMeta = PickedScheduleMeta;
export type { DateLimitYmd };

export type SubtaskDraft = {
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
  note?: string | null;
  schedule?: TaskScheduleMeta | null;
  /** Sheet 回传的数值优先级（1–4）；列表草稿仍用字符串 priority */
  priorityValue?: number;
  estimatedMinutes?: number;
};

export type EditTaskFormSnapshot = {
  title: string;
  entityIcon: string;
  status: TaskStatus;
  acceptanceCriteria: string;
  note: string;
  noteImageUris: string[];
  priority: PriorityKey;
  deadlineText: string;
  reminderText: string;
  repeatText: string;
  scheduleMeta: TaskScheduleMeta | null;
  boundHabitIds: string[];
  progressCounters: ProgressCounter[];
  isLongTermTask: boolean;
  rewardPointsText: string;
};

export function normalizeEditTaskStatus(raw: string | null | undefined): TaskStatus {
  if (
    raw === 'doing' ||
    raw === 'done' ||
    raw === 'blocked' ||
    raw === 'cancelled' ||
    raw === 'shelved' ||
    raw === 'todo'
  ) {
    return raw;
  }
  return 'todo';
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

export function toTaskPriority(value?: string): TaskPriority {
  const text = (value ?? '').toLowerCase();
  if (text.includes('不紧急不重要')) return 1;
  if (text.includes('不紧急重要')) return 2;
  if (text.includes('紧急不重要')) return 3;
  if (text.includes('紧急重要')) return 4;
  return 0;
}

export function fromTaskPriority(value: TaskPriority): string {
  if (value >= 4) return '紧急重要';
  if (value === 3) return '紧急不重要';
  if (value === 2) return '不紧急重要';
  if (value === 1) return '不紧急不重要';
  return '';
}

export function mapTaskRowToSubtask(task: TaskRow): SubtaskDraft {
  const extraData = parseTaskExtraData(task.extra_data);
  const reminder = typeof extraData.reminder === 'string' ? extraData.reminder : '';
  const repeat = typeof extraData.repeat === 'string' ? extraData.repeat : '';
  const priorityLabel = fromTaskPriority(task.priority);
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
    note: task.note ?? '',
  };
}

export function mapPriorityTextToKey(label: string): PriorityKey {
  if (label.includes('不紧急不重要')) return 'not-urgent-not-important';
  if (label.includes('不紧急重要')) return 'not-urgent-important';
  if (label.includes('紧急不重要')) return 'urgent-not-important';
  if (label.includes('紧急重要')) return 'urgent-important';
  return 'not-urgent-not-important';
}

export function priorityKeyToLabel(key: PriorityKey): string {
  if (key === 'urgent-important') return '紧急重要';
  if (key === 'urgent-not-important') return '紧急不重要';
  if (key === 'not-urgent-important') return '不紧急重要';
  return '不紧急不重要';
}

export function buildFormSnapshotFromTask(task: TaskRow): EditTaskFormSnapshot {
  const priorityLabel = fromTaskPriority(task.priority);
  const extraData = parseTaskExtraData(task.extra_data);
  const reminder = typeof extraData.reminder === 'string' ? extraData.reminder : '';
  const repeat = typeof extraData.repeat === 'string' ? extraData.repeat : '';
  const loadedSchedule = (extraData.schedule ?? null) as TaskScheduleMeta | null;

  let deadlineText = task.due_date ? formatDate(task.due_date) : '';
  let reminderText = reminder;
  let repeatText = repeat;
  let scheduleMeta: TaskScheduleMeta | null = null;

  if (loadedSchedule) {
    scheduleMeta = loadedSchedule;
    const dueYmd = dueDateFromScheduleMeta(loadedSchedule, task.due_date);
    reminderText =
      formatNextTaskReminderLine({ dueYmd, schedule: loadedSchedule }) ||
      formatTaskReminderLabel(loadedSchedule);
    repeatText = loadedSchedule.repeatOption === '不重复' ? '' : loadedSchedule.repeatSummary;
    deadlineText =
      buildDeadlineTextFromSchedule(loadedSchedule) ||
      (task.due_date ? formatDate(task.due_date) : '');
  }

  const isLongTerm = getIsLongTermTask(task.extra_data);
  const checklist = parseAcceptanceChecklist(
    task.extra_data,
    task.description,
    isLongTerm ? task.note : null,
  );
  return {
    title: (task.title ?? '').trim(),
    entityIcon: parseIconFromExtraData(task.extra_data, DEFAULT_TODO_ICON),
    status: normalizeEditTaskStatus(task.status),
    acceptanceCriteria: isLongTerm ? acceptanceChecklistToLines(checklist) : '',
    note: resolveTaskNoteText(task.note, task.description, isLongTerm),
    noteImageUris: isLongTerm ? [] : parseNoteImageUris(task.extra_data),
    priority: mapPriorityTextToKey(priorityLabel),
    deadlineText,
    reminderText,
    repeatText,
    scheduleMeta,
    boundHabitIds: parseBoundHabitIdsFromExtraData(task.extra_data),
    progressCounters: parseProgressCounters(task.extra_data),
    isLongTermTask: isLongTerm,
    rewardPointsText: String(parseRewardPointsFromExtraData(task.extra_data)),
  };
}

export function buildFormSnapshotFromFields(input: {
  title: string;
  entityIcon: string;
  status: TaskStatus;
  acceptanceCriteria: string;
  note: string;
  noteImageUris: string[];
  priority: PriorityKey;
  deadlineText: string;
  reminderText: string;
  repeatText: string;
  scheduleMeta: TaskScheduleMeta | null;
  boundHabitIds: string[];
  progressCounters: ProgressCounter[];
  isLongTermTask: boolean;
  rewardPointsText: string;
}): EditTaskFormSnapshot {
  return {
    title: input.title.trim(),
    entityIcon: normalizeEntityIcon(input.entityIcon, DEFAULT_TODO_ICON),
    status: input.status,
    acceptanceCriteria: input.acceptanceCriteria.trim(),
    note: input.note.trim(),
    noteImageUris: input.noteImageUris,
    priority: input.priority,
    deadlineText: input.deadlineText,
    reminderText: input.reminderText,
    repeatText: input.repeatText,
    scheduleMeta: input.scheduleMeta,
    boundHabitIds: input.boundHabitIds,
    progressCounters: input.progressCounters,
    isLongTermTask: input.isLongTermTask,
    rewardPointsText: String(normalizeRewardPoints(input.rewardPointsText)),
  };
}

export function formSnapshotsEqual(a: EditTaskFormSnapshot, b: EditTaskFormSnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function priorityNumberToKey(value: TaskPriority): PriorityKey {
  return mapPriorityTextToKey(fromTaskPriority(value));
}

export { taskPriorityToKey };
