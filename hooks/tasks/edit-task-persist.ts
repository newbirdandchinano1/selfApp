/**
 * edit-task 加载 / 保存 / 删除 / 子任务创建编排（无 React / 无 JSX）。
 * 经 edit-task-entity-writes 落库；表单规则在 edit-task-form。
 */
import type { AddSubtaskDraft } from '@/hooks/entity-form';
import { extractDueDateFromDeadlineText } from '@/hooks/entity-form';
import {
  acceptanceChecklistToLines,
  mergeAcceptanceChecklistIntoExtraData,
  type AcceptanceCriterionItem,
} from '@/lib/acceptance-criteria';
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import {
  DEFAULT_TODO_ICON,
  mergeIconIntoExtraData,
} from '@/lib/constants/entity-icon-choices';
import { formatWriteError } from '@/lib/format-write-error';
import { mergeLongTermTaskIntoExtraData } from '@/lib/tasks/long-term-task';
import {
  mergeNoteImageUrisIntoExtraData,
  parseNoteImageUrisFromObject,
} from '@/lib/memo/note-image-extra';
import { notifyPageDataChanged } from '@/lib/page-api-session';
import {
  mergeRewardPointsIntoExtraData,
  normalizeRewardPoints,
} from '@/lib/reward-points';
import {
  applyScheduleMetaToLabels,
  dueDateFromScheduleMeta,
  extractScheduleLimitFromExtra,
  mergeDateLimit,
  projectDefinesSchedule,
  resolveInheritedDefaultSchedule,
  scheduleMetaHasConcreteDates,
  scheduleMetaToDateLimit,
  toYmd,
  type DateLimitYmd,
  type ScheduleMetaLike,
} from '@/lib/tasks/schedule-inherit';
import { isStandaloneTodoTask } from '@/lib/tasks/standalone-todo-task';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import {
  applyTaskCompletionPointsRewardEntity,
  bindOwnerNoteImages,
  cascadeParentTaskStatusAfterChildChange,
  countIncompleteDescendantTasks,
  createTaskEntity,
  deleteTaskEntity,
  EditTaskSaveTimeoutError,
  ensureOwnerNoteImagesRemote,
  insertTaskExecutionEventEntity,
  isTaskShelvedStatus,
  isTaskTerminalStatus,
  loadHabitContexts,
  loadHabits,
  loadProjectById,
  loadTaskById,
  mergeBoundHabitIdsIntoExtraData,
  mergeProgressCountersIntoExtraDataString,
  normalizeTaskPriority,
  patchEditTaskEntity,
  releaseOwnerNoteImagesRemoved,
  resyncTaskDeadlineReminder,
  stampProgressCountersSinceYmd,
  syncScheduleSlotReminders,
  tightenDescendantTasks,
  tryCompleteTaskByBoundHabitsEntity,
  updateTaskEntity,
  validateProgressCountersForSave,
  type HabitRow,
  type ProgressCounter,
  type TaskRow,
  type TaskStatus,
} from '@/hooks/tasks/edit-task-entity-writes';
import type { UpdateTaskInput } from '@/lib/repositories/tasks/task.types';
import {
  buildFormSnapshotFromFields,
  fromTaskPriority,
  mapPriorityTextToKey,
  normalizeEditTaskStatus,
  parseTaskExtraData,
  priorityKeyToLabel,
  toTaskPriority,
  type EditTaskFormSnapshot,
  type PriorityKey,
  type TaskScheduleMeta,
} from '@/hooks/tasks/edit-task-form';

const PAGE_API_KEY = 'edit-task';

export type HabitSection = {
  contextId: string;
  contextName: string;
  habits: HabitRow[];
};

export type SaveEditTaskInput = {
  taskId: string;
  snapshot: TaskRow;
  title: string;
  entityIcon: string;
  status: TaskStatus;
  acceptanceItems: AcceptanceCriterionItem[];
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
  inheritsProjectSchedule: boolean;
  projectScheduleMeta: ScheduleMetaLike | null;
  projectDateLimit: DateLimitYmd;
};

export type SaveEditTaskOk = {
  ok: true;
  formSnapshot: EditTaskFormSnapshot;
  noteImageUris: string[];
  deadlineText: string;
  reminderText: string;
  repeatText: string;
  scheduleMeta: TaskScheduleMeta | null;
  inheritsProjectSchedule: boolean;
  projectScheduleMeta: ScheduleMetaLike | null;
  projectPriorityLabel: string | null;
  priority: PriorityKey | null;
  taskPatch: Partial<TaskRow> & {
    title: string;
    description: string | null;
    note: string | null;
    status: TaskStatus;
    priority: number;
    due_date: string | null;
    completed_at?: string | null;
    extra_data: string | null;
  };
};

export type SaveEditTaskFail = {
  ok: false;
  reason: 'empty_title' | 'counters' | 'timeout' | 'error';
  message?: string;
};

function sameTaskField(a: unknown, b: unknown): boolean {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return String(a) === String(b);
}

/** 相对 snapshot 只收集变更字段，供专用 PATCH（禁止整行覆写） */
function buildChangedEditTaskPatch(
  snapshot: TaskRow,
  next: {
    title: string;
    description: string | null;
    note: string | null;
    status: TaskStatus;
    priority: number;
    due_date: string | null;
    completed_at?: string | null;
    extra_data: string | null;
  },
): UpdateTaskInput {
  const patch: UpdateTaskInput = {};
  if (!sameTaskField(snapshot.title, next.title)) patch.title = next.title;
  if (!sameTaskField(snapshot.description, next.description)) patch.description = next.description;
  if (!sameTaskField(snapshot.note, next.note)) patch.note = next.note;
  if (!sameTaskField(snapshot.status, next.status)) patch.status = next.status;
  if (normalizeTaskPriority(snapshot.priority) !== normalizeTaskPriority(next.priority)) {
    patch.priority = normalizeTaskPriority(next.priority);
  }
  if (!sameTaskField(snapshot.due_date, next.due_date)) patch.due_date = next.due_date;
  if (next.completed_at !== undefined && !sameTaskField(snapshot.completed_at, next.completed_at)) {
    patch.completed_at = next.completed_at;
  }
  if (!sameTaskField(snapshot.extra_data, next.extra_data)) patch.extra_data = next.extra_data;
  return patch;
}

export type SaveEditTaskResult = SaveEditTaskOk | SaveEditTaskFail;

export async function loadEditTaskHabitSections(): Promise<HabitSection[]> {
  const [contexts, habits] = await Promise.all([loadHabitContexts(), loadHabits()]);
  const habitsByContext = new Map<string, HabitRow[]>();
  for (const habit of habits) {
    const list = habitsByContext.get(habit.context) ?? [];
    list.push(habit);
    habitsByContext.set(habit.context, list);
  }
  return contexts.map((ctx) => ({
    contextId: ctx.id,
    contextName: ctx.name,
    habits: habitsByContext.get(ctx.id) ?? [],
  }));
}

export async function createEditTaskSubtask(input: {
  draft: AddSubtaskDraft;
  parent: TaskRow;
  taskId: string;
  doneCount: number;
  totalCount: number;
}): Promise<{ successMessage: string }> {
  const { draft, parent, taskId, doneCount, totalCount } = input;
  const subtaskSchedule = draft.schedule ?? null;
  const dueDate = dueDateFromScheduleMeta(
    subtaskSchedule,
    extractDueDateFromDeadlineText(draft.deadline || draft.deadlineText || ''),
  );
  const payloadPriority = typeof draft.priority === 'number' ? draft.priority : 0;
  let subtaskPriority = normalizeTaskPriority(
    payloadPriority > 0 ? payloadPriority : parent.priority,
  );
  if (!(payloadPriority > 0) && parent.project_id) {
    const project = await loadProjectById(parent.project_id);
    if (project) subtaskPriority = normalizeTaskPriority(project.priority ?? 0);
  }
  await createTaskEntity({
    id: draft.id,
    project_id: parent.project_id,
    category_id: parent.category_id,
    parent_task_id: taskId,
    title: draft.title.trim() || '未命名任务',
    note: draft.note?.trim() || null,
    status: 'todo',
    priority: subtaskPriority,
    due_date: dueDate,
    extra_data: JSON.stringify({
      reminder: draft.reminder || draft.reminderText || '',
      repeat: draft.repeat || draft.repeatText || '',
      schedule: subtaskSchedule,
      ...(typeof draft.estimatedMinutes === 'number'
        ? { estimatedMinutes: draft.estimatedMinutes }
        : {}),
    }),
  });
  return {
    successMessage:
      totalCount > 0
        ? `子任务已添加 · 父任务进度 ${Math.round((doneCount / totalCount) * 100)}% → ${Math.round((doneCount / (totalCount + 1)) * 100)}%`
        : '子任务已添加',
  };
}

export async function applyEditTaskParentChange(input: {
  taskId: string;
  nextParentId: string | null;
  projectDateLimit: DateLimitYmd;
}): Promise<{ parent: TaskRow | null; parentDateLimit: DateLimitYmd }> {
  const { taskId, nextParentId, projectDateLimit } = input;
  await updateTaskEntity(taskId, { parent_task_id: nextParentId });

  if (!nextParentId) {
    return { parent: null, parentDateLimit: {} };
  }

  const parent = await loadTaskById(nextParentId);
  const parentDateLimit = extractScheduleLimitFromExtra(
    parent?.extra_data ?? null,
    parent?.due_date ?? null,
  );
  const parentSchedule = (parseTaskExtraData(parent?.extra_data ?? null).schedule ??
    null) as TaskScheduleMeta | null;
  const parentFrame = mergeDateLimit(scheduleMetaToDateLimit(parentSchedule), {
    end: toYmd(parent?.due_date ?? undefined) ?? undefined,
  });
  const tightenFrame = mergeDateLimit(parentFrame, projectDateLimit);
  await tightenDescendantTasks(nextParentId, tightenFrame);
  return { parent, parentDateLimit };
}

export async function saveEditTask(input: SaveEditTaskInput): Promise<SaveEditTaskResult> {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    return { ok: false, reason: 'empty_title' };
  }

  const {
    taskId,
    snapshot,
    projectDateLimit,
  } = input;

  try {
    let meta = input.scheduleMeta;
    let deadlineForDue = input.deadlineText;
    let reminderForExtra = input.reminderText;
    let repeatForExtra = input.repeatText;
    let nextInheritsSchedule = input.inheritsProjectSchedule;
    let forcedProjectSchedule = input.projectScheduleMeta;
    let projectPriorityLabel: string | null = null;
    let priorityOut: PriorityKey | null = null;

    if (snapshot.project_id) {
      const project = await loadProjectById(snapshot.project_id);
      if (project) {
        const projLimit = extractScheduleLimitFromExtra(project.extra_data, project.due_date);
        nextInheritsSchedule = projectDefinesSchedule(project.extra_data, project.due_date);
        try {
          const parsed = project.extra_data
            ? (JSON.parse(project.extra_data) as { schedule?: ScheduleMetaLike })
            : {};
          forcedProjectSchedule = parsed.schedule ?? null;
          if (!scheduleMetaHasConcreteDates(forcedProjectSchedule) && nextInheritsSchedule) {
            forcedProjectSchedule = resolveInheritedDefaultSchedule(null, projLimit);
          }
        } catch {
          forcedProjectSchedule = nextInheritsSchedule
            ? resolveInheritedDefaultSchedule(null, projLimit)
            : null;
        }
        if (nextInheritsSchedule && forcedProjectSchedule) {
          const applied = applyScheduleMetaToLabels(forcedProjectSchedule);
          meta = applied.scheduleMeta as TaskScheduleMeta;
          deadlineForDue = applied.deadlineText;
          reminderForExtra = applied.reminderText;
          repeatForExtra = applied.repeatText;
        } else {
          forcedProjectSchedule = null;
          nextInheritsSchedule = false;
        }
      }
    }

    const nextStatus = input.status;
    const prevStatus = normalizeEditTaskStatus(snapshot.status);
    const shelving = isTaskShelvedStatus(nextStatus) && !nextInheritsSchedule;
    if (shelving) {
      meta = null;
      deadlineForDue = '';
      reminderForExtra = '';
      repeatForExtra = '';
    }

    const dueDate = shelving
      ? null
      : dueDateFromScheduleMeta(meta, extractDueDateFromDeadlineText(deadlineForDue));
    const parsedExtra = parseTaskExtraData(snapshot.extra_data);
    delete (parsedExtra as Record<string, unknown>).completion_reward;
    delete parsedExtra.autoPlaceIntoSchedule;
    const longTerm = input.isLongTermTask;
    const checklist = longTerm ? input.acceptanceItems : [];
    const acceptanceText = longTerm ? acceptanceChecklistToLines(checklist) : '';
    const noteToSave = longTerm ? null : input.note.trim() || null;
    const previousNoteImages = parseNoteImageUrisFromObject(parsedExtra);
    let nextNoteImages = longTerm ? [] : [...input.noteImageUris];
    if (nextNoteImages.length > 0) {
      nextNoteImages = await ensureOwnerNoteImagesRemote({
        localUris: nextNoteImages,
        owner: { table: 'tasks', id: taskId },
      });
    }
    delete parsedExtra.note_image_uri;
    delete parsedExtra.note_image_uris;
    const countersValidation = validateProgressCountersForSave(input.progressCounters);
    if (!countersValidation.ok) {
      return { ok: false, reason: 'counters', message: countersValidation.message };
    }
    const logicalTodayYmd = getLogicalLocalYmd(new Date(), getDayBoundarySync());
    const stampedCounters = stampProgressCountersSinceYmd(
      countersValidation.counters,
      logicalTodayYmd,
      input.progressCounters,
    );
    let mergedExtra = mergeIconIntoExtraData(
      mergeRewardPointsIntoExtraData(
        mergeLongTermTaskIntoExtraData(
          mergeProgressCountersIntoExtraDataString(
            mergeBoundHabitIdsIntoExtraData(
              JSON.stringify({
                ...parsedExtra,
                reminder: reminderForExtra,
                repeat: repeatForExtra,
                schedule: meta,
              }),
              input.boundHabitIds,
            ),
            stampedCounters,
          ) ?? '{}',
          longTerm,
        ),
        normalizeRewardPoints(input.rewardPointsText),
      ),
      input.entityIcon,
      DEFAULT_TODO_ICON,
    );
    mergedExtra = mergeAcceptanceChecklistIntoExtraData(mergedExtra, checklist) ?? mergedExtra;
    mergedExtra = mergeNoteImageUrisIntoExtraData(mergedExtra, nextNoteImages) ?? mergedExtra;

    let nextPriority = toTaskPriority(priorityKeyToLabel(input.priority));
    if (snapshot.project_id) {
      const project = await loadProjectById(snapshot.project_id);
      if (project) {
        nextPriority = project.priority ?? 0;
        const label = fromTaskPriority(nextPriority);
        projectPriorityLabel = label;
        priorityOut = mapPriorityTextToKey(label);
      }
    }

    const enteredDone = nextStatus === 'done' && prevStatus !== 'done';
    const leftDone = prevStatus === 'done' && nextStatus !== 'done';
    const nextCompletedAt = enteredDone
      ? snapshot.completed_at || formatTaskAuditDatetimeLocal()
      : leftDone || nextStatus === 'cancelled' || nextStatus === 'shelved'
        ? null
        : undefined;

    const nextFields = {
      title: trimmedTitle,
      description: acceptanceText || null,
      note: noteToSave,
      status: nextStatus,
      priority: nextPriority,
      due_date: dueDate,
      completed_at: nextCompletedAt,
      extra_data: mergedExtra,
    };
    const changedPatch = buildChangedEditTaskPatch(snapshot, nextFields);
    // 专用 PATCH：只提交变更字段；无变更则跳过远端（本地副作用仍可跑）
    if (Object.keys(changedPatch).length > 0) {
      await patchEditTaskEntity(taskId, changedPatch);
    }
    await bindOwnerNoteImages({ table: 'tasks', id: taskId }, nextNoteImages);
    await releaseOwnerNoteImagesRemoved(previousNoteImages, nextNoteImages);

    if (leftDone) {
      try {
        await applyTaskCompletionPointsRewardEntity(taskId, 'undo', mergedExtra);
      } catch (ptsErr) {
        console.warn('撤销任务完成积分失败', ptsErr);
      }
      if (isStandaloneTodoTask(snapshot)) {
        try {
          await insertTaskExecutionEventEntity(taskId, 'reopened', trimmedTitle);
        } catch (eventErr) {
          console.warn('记录任务重开事件失败', eventErr);
        }
      }
    }

    const wasTerminal = isTaskTerminalStatus(prevStatus);
    const nowTerminal = isTaskTerminalStatus(nextStatus);
    if (prevStatus !== nextStatus && wasTerminal !== nowTerminal) {
      // 级联父任务仍可能打远端；不阻塞保存成功路径（主任务已专用 PATCH）
      void cascadeParentTaskStatusAfterChildChange(taskId, nowTerminal).catch((cascadeErr) => {
        console.warn('级联更新父任务状态失败', cascadeErr);
      });
    }

    const parentFrame = mergeDateLimit(scheduleMetaToDateLimit(meta), {
      end: toYmd(dueDate ?? undefined) ?? undefined,
    });
    const tightenFrame = mergeDateLimit(parentFrame, projectDateLimit);
    if (!nextInheritsSchedule && !shelving) {
      // 子任务收紧走服务器优先；失败不阻塞主任务已保存成功
      void tightenDescendantTasks(taskId, tightenFrame).catch((tightenErr) => {
        console.warn('收紧子任务日程失败', tightenErr);
      });
    }

    try {
      await resyncTaskDeadlineReminder(taskId);
      void syncScheduleSlotReminders();
    } catch (remindErr) {
      console.warn('刷新待办提醒预约失败', remindErr);
    }

    const formSnapshot = buildFormSnapshotFromFields({
      title: trimmedTitle,
      entityIcon: input.entityIcon,
      status: nextStatus,
      acceptanceCriteria: acceptanceText,
      note: noteToSave ?? '',
      noteImageUris: nextNoteImages,
      priority: mapPriorityTextToKey(fromTaskPriority(nextPriority)),
      deadlineText: deadlineForDue,
      reminderText: reminderForExtra,
      repeatText: repeatForExtra,
      scheduleMeta: meta,
      boundHabitIds: input.boundHabitIds,
      progressCounters: input.progressCounters,
      isLongTermTask: longTerm,
      rewardPointsText: input.rewardPointsText,
    });

    if (
      input.boundHabitIds.length > 0 &&
      !isTaskTerminalStatus(nextStatus) &&
      !isTaskShelvedStatus(nextStatus)
    ) {
      try {
        await tryCompleteTaskByBoundHabitsEntity(taskId);
      } catch (syncErr) {
        console.warn('同步习惯绑定任务完成状态失败', syncErr);
      }
    }

    // server-first hydrate 走 dirty-ignore，不会自动清祖先会话；与删除路径一致，显式通知列表下次聚焦重读。
    notifyPageDataChanged(PAGE_API_KEY);

    return {
      ok: true,
      formSnapshot,
      noteImageUris: nextNoteImages,
      deadlineText: deadlineForDue,
      reminderText: reminderForExtra,
      repeatText: repeatForExtra,
      scheduleMeta: meta,
      inheritsProjectSchedule: nextInheritsSchedule,
      projectScheduleMeta: forcedProjectSchedule,
      projectPriorityLabel,
      priority: priorityOut,
      taskPatch: {
        title: trimmedTitle,
        description: acceptanceText || null,
        note: noteToSave,
        status: nextStatus,
        priority: nextPriority,
        due_date: dueDate,
        completed_at: nextCompletedAt,
        extra_data: mergedExtra,
      },
    };
  } catch (error) {
    console.warn('更新任务失败', error);
    if (error instanceof EditTaskSaveTimeoutError || /保存超时|请求超时|AbortError/i.test(
      error instanceof Error ? error.message : String(error),
    )) {
      return {
        ok: false,
        reason: 'timeout',
        message: '保存超时，请检查网络后重试。',
      };
    }
    const detail = formatWriteError(error, '任务保存失败，请稍后重试。');
    const syncHint = /同步|服务器|网络|登录/i.test(detail)
      ? detail
      : `${detail} 请检查网络与登录状态后重试。`;
    return { ok: false, reason: 'error', message: syncHint };
  }
}

export async function countIncompleteForDelete(taskId: string): Promise<number> {
  return countIncompleteDescendantTasks(taskId);
}

export function buildDeleteTaskMessage(incomplete: number): string {
  return incomplete > 0
    ? `该任务下有 ${incomplete} 个未完成子任务。\n\n确认删除该任务，并连同其所有子任务一起删除吗？（删除后在同步或恢复功能前无法找回）`
    : '删除后在同步或恢复功能前无法找回，确认删除吗？';
}

export async function deleteEditTask(taskId: string): Promise<void> {
  await deleteTaskEntity(taskId);
  notifyPageDataChanged(PAGE_API_KEY);
}

export { PAGE_API_KEY as EDIT_TASK_PAGE_API_KEY };
