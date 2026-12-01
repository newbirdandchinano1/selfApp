/**
 * edit-project 加载 / 保存 / 删除 / 加任务桥接编排（无 React / 无 JSX）。
 * 经 edit-project-entity-writes 落库；表单规则在 edit-project-form。
 */
import { taskPriorityKeyToNumber, taskPriorityToKey, type TaskPriorityKey } from '@/hooks/composer/task-priority';
import { extractDueDateFromDeadlineText } from '@/hooks/entity-form';
import {
  acceptanceChecklistToLines,
  createEmptyAcceptanceItem,
  linesToAcceptanceChecklist,
  mergeAcceptanceChecklistIntoExtraData,
  parseAcceptanceChecklist,
  type AcceptanceCriterionItem,
} from '@/lib/acceptance-criteria';
import {
  beginCloudSqliteDirtyIgnoreBatch,
  endCloudSqliteDirtyIgnoreBatch,
} from '@/lib/cloud-sql-dirty-track';
import {
  DEFAULT_PROJECT_ICON,
  DEFAULT_TODO_ICON,
  mergeIconIntoExtraObject,
  normalizeEntityIcon,
  resolveProjectDisplayIcon,
} from '@/lib/constants/entity-icon-choices';
import { clearProjectFrogFields } from '@/lib/tasks/frog-assignment';
import {
  getIsLongTermProject,
  mergeLongTermProjectIntoExtraData,
  mergeLongTermTaskIntoExtraData,
} from '@/lib/tasks/long-term-task';
import { mergeLifeWeekKeyIntoExtraData, parseLifeWeekKey } from '@/lib/life-road/project-road-link';
import {
  mergeNoteImageUrisIntoExtraData,
  mergeNoteImageUrisIntoExtraObject,
  noteImageUrisEqual,
  parseNoteImageUris,
  parseNoteImageUrisFromObject,
} from '@/lib/memo/note-image-extra';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import {
  mergeProgressHabitBindingsIntoExtraData,
  parseProgressHabitBindings,
  stampProgressHabitBindingsSinceYmd,
  validateProgressHabitBindingsForSave,
  type ProjectProgressHabitBinding,
} from '@/lib/repositories/projects/project-progress-habits';
import {
  mergeProgressCountersIntoExtraData,
  parseProgressCounters,
  stampProgressCountersSinceYmd,
  validateProgressCountersForSave,
  type ProgressCounter,
} from '@/lib/repositories/progress/progress-counters';
import {
  mergePrerequisiteIdsIntoExtraData,
  parsePrerequisiteProjectIds,
  validatePrerequisiteSelection,
} from '@/lib/repositories/projects/project-prerequisites';
import { ensureProjectScheduleMetaForSave } from '@/lib/repositories/projects/project-schedule-save';
import type {
  ProjectCategoryRow,
  ProjectRow,
  ProjectStatus,
} from '@/lib/repositories/projects/project.types';
import { normalizeProjectStatus } from '@/lib/repositories/projects/project.types';
import { clearCancelledAt, mergeCancelledAt } from '@/lib/repositories/workflow-status';
import {
  mergeRewardPointsIntoExtraObject,
  normalizeRewardPoints,
  parseRewardPointsFromExtraData,
} from '@/lib/reward-points';
import {
  dueDateFromScheduleMeta,
  hasDateLimitBounds,
  mergeDateLimit,
  resolveInheritedDefaultSchedule,
  scheduleMetaHasConcreteDates,
  scheduleMetaToDateLimit,
} from '@/lib/tasks/schedule-inherit';
import { formatTaskReminderLabel } from '@/lib/tasks/task-reminder-schedule';
import type { TaskExecutionEventWithTitle } from '@/lib/repositories/tasks/task-execution-events';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import {
  applyInheritedScheduleToProjectTasks,
  beginProjectDbTransaction,
  bindOwnerNoteImages,
  commitProjectDbTransaction,
  countIncompleteProjectTasks,
  createTaskEntity,
  deleteProjectEntity,
  ensureOwnerNoteImagesRemote,
  loadHabitContexts,
  loadHabits,
  loadMonthGoals,
  loadProjectById,
  loadProjectCategories,
  loadProjects,
  loadRecentExecutionEvents,
  loadTasksByProjectId,
  markProjectDeleteTablesDirty,
  markProjectSaveTablesDirty,
  pushProjectDeleteSync,
  pushProjectSaveSync,
  releaseOwnerNoteImagesRemoved,
  rollbackProjectDbTransaction,
  updateProjectEntity,
  updateTaskEntity,
} from '@/hooks/tasks/edit-project-entity-writes';
import {
  buildDeadlineTextFromSchedule,
  collectAllSubtaskIds,
  collectTaskTreeIds,
  flattenSubtasksWithParents,
  formatDate,
  isProjectSubtaskUnchanged,
  mapTaskTreeToSubtaskNodes,
  normalizeProjectCategoryId,
  parseProjectExtraData,
  parseTaskExtraData,
  resolveProjectCategoryIdForSave,
  type ProjectExtraData,
  type ProjectScheduleMeta,
  type Subtask,
  type SubtaskNode,
} from '@/hooks/tasks/edit-project-form';

export type EditProjectHydrated = {
  project: ProjectRow;
  title: string;
  entityIcon: string;
  selectedCategoryId: string | null;
  status: ProjectStatus;
  priority: TaskPriorityKey;
  acceptanceItems: AcceptanceCriterionItem[];
  notes: string;
  noteImageUris: string[];
  projectExtraData: ProjectExtraData;
  scheduleMeta: ProjectScheduleMeta | null;
  reminderText: string;
  repeatText: string;
  deadlineText: string;
  prerequisiteProjectIds: string[];
  progressHabitBindings: ProjectProgressHabitBinding[];
  progressCounters: ProgressCounter[];
  isLongTermProject: boolean;
  selectedMonthGoalId: string | null;
  selectedWeekKey: string | null;
  rewardPointsText: string;
  taskTree: TaskTreeNode[];
  subtasks: SubtaskNode[];
  persistedTaskIds: string[];
};

export type LoadEditProjectResult =
  | { ok: true; data: EditProjectHydrated }
  | { ok: false; reason: 'missing' | 'error'; error?: unknown };

export async function loadEditProjectDetail(projectId: string): Promise<LoadEditProjectResult> {
  try {
    const project = await loadProjectById(projectId);
    if (!project) return { ok: false, reason: 'missing' };
    const longTerm = getIsLongTermProject(project.extra_data);
    const checklist = parseAcceptanceChecklist(
      project.extra_data,
      longTerm ? project.note : null,
      null,
    );
    const extraData = parseProjectExtraData(project.extra_data);
    const loadedSchedule = (extraData.schedule ?? null) as ProjectScheduleMeta | null;
    const projectTasks = await loadTasksByProjectId(projectId);
    const tree = mapTaskTreeToSubtaskNodes(projectTasks);
    return {
      ok: true,
      data: {
        project,
        title: project.name,
        entityIcon: resolveProjectDisplayIcon(project.name, project.extra_data),
        selectedCategoryId: normalizeProjectCategoryId(project.category_id),
        status: normalizeProjectStatus(project.status),
        priority: taskPriorityToKey(project.priority ?? 0),
        acceptanceItems: checklist.length > 0 ? checklist : [createEmptyAcceptanceItem()],
        notes: longTerm ? '' : (project.note ?? ''),
        noteImageUris: longTerm ? [] : parseNoteImageUris(project.extra_data),
        projectExtraData: extraData,
        scheduleMeta: loadedSchedule,
        reminderText: loadedSchedule ? formatTaskReminderLabel(loadedSchedule) : '',
        repeatText:
          loadedSchedule?.repeatOption === '不重复' ? '' : loadedSchedule?.repeatSummary ?? '',
        deadlineText:
          buildDeadlineTextFromSchedule(loadedSchedule) ||
          (project.due_date ? formatDate(project.due_date) : ''),
        prerequisiteProjectIds: parsePrerequisiteProjectIds(project.extra_data),
        progressHabitBindings: parseProgressHabitBindings(project.extra_data),
        progressCounters: parseProgressCounters(project.extra_data),
        isLongTermProject: longTerm,
        selectedMonthGoalId: project.life_month_goal_id?.trim()
          ? project.life_month_goal_id
          : project.life_bet_id?.trim()
            ? project.life_bet_id
            : null,
        selectedWeekKey: parseLifeWeekKey(project.extra_data),
        rewardPointsText: String(parseRewardPointsFromExtraData(project.extra_data)),
        taskTree: projectTasks,
        subtasks: tree,
        persistedTaskIds: collectAllSubtaskIds(tree),
      },
    };
  } catch (error) {
    return { ok: false, reason: 'error', error };
  }
}

export type EditProjectCatalogs = {
  categories: ProjectCategoryRow[];
  allProjects: ProjectRow[];
  monthGoals: LifeRoadNodeRow[];
  habitContexts: { id: string; name: string }[];
  allHabits: HabitRow[];
};

export async function loadEditProjectCatalogs(): Promise<EditProjectCatalogs> {
  const empty: EditProjectCatalogs = {
    categories: [],
    allProjects: [],
    monthGoals: [],
    habitContexts: [],
    allHabits: [],
  };
  try {
    empty.categories = await loadProjectCategories();
  } catch (error) {
    console.warn('加载项目分类失败', error);
  }
  try {
    empty.allProjects = await loadProjects();
  } catch (error) {
    console.warn('加载项目列表失败', error);
  }
  try {
    empty.monthGoals = await loadMonthGoals();
  } catch (error) {
    console.warn('加载月目标失败', error);
  }
  try {
    const [contexts, habits] = await Promise.all([loadHabitContexts(), loadHabits()]);
    empty.habitContexts = contexts.map((c) => ({ id: c.id, name: c.name }));
    empty.allHabits = habits;
  } catch (error) {
    console.warn('加载小习惯列表失败', error);
  }
  return empty;
}

export async function refreshProjectActivityEvents(
  tree: TaskTreeNode[],
): Promise<TaskExecutionEventWithTitle[]> {
  const ids = collectTaskTreeIds(tree);
  if (ids.length === 0) return [];
  try {
    return await loadRecentExecutionEvents(ids, 5);
  } catch (error) {
    console.warn('加载项目活动失败', error);
    return [];
  }
}

export async function reloadEditProjectSubtasks(projectId: string): Promise<{
  taskTree: TaskTreeNode[];
  subtasks: SubtaskNode[];
  persistedTaskIds: string[];
  activityEvents: TaskExecutionEventWithTitle[];
} | null> {
  try {
    const projectTasks = await loadTasksByProjectId(projectId);
    const tree = mapTaskTreeToSubtaskNodes(projectTasks);
    const activityEvents = await refreshProjectActivityEvents(projectTasks);
    return {
      taskTree: projectTasks,
      subtasks: tree,
      persistedTaskIds: collectAllSubtaskIds(tree),
      activityEvents,
    };
  } catch (error) {
    console.warn('刷新项目任务失败', error);
    return null;
  }
}

export type SaveEditProjectInput = {
  projectId: string;
  title: string;
  entityIcon: string;
  notes: string;
  noteImageUris: string[];
  acceptanceItems: AcceptanceCriterionItem[];
  deadlineText: string;
  scheduleMeta: ProjectScheduleMeta | null;
  projectExtraData: ProjectExtraData;
  subtasks: SubtaskNode[];
  prerequisiteProjectIds: string[];
  progressHabitBindings: ProjectProgressHabitBinding[];
  progressCounters: ProgressCounter[];
  isLongTermProject: boolean;
  selectedMonthGoalId: string | null;
  selectedWeekKey: string | null;
  rewardPointsText: string;
  priority: TaskPriorityKey;
  status: ProjectStatus;
  logicalTodayYmd: string;
  categoryTouched: boolean;
  selectedCategoryId: string | null;
  snapshotCategoryId: string | null | undefined;
  snapshotStatus: string | null | undefined;
  allProjects: ProjectRow[];
};

export type SaveEditProjectResult =
  | {
      ok: true;
      nextNoteImages: string[];
      nextExtraData: ProjectExtraData;
      syncFailed?: boolean;
    }
  | {
      ok: false;
      stage: 'validate' | 'write';
      message?: string;
      error?: unknown;
    };

export async function saveEditProject(input: SaveEditProjectInput): Promise<SaveEditProjectResult> {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    return { ok: false, stage: 'validate', message: '请输入项目名称后再保存。' };
  }

  const prereqValidation = validatePrerequisiteSelection(
    input.projectId,
    input.prerequisiteProjectIds,
    input.allProjects,
  );
  if (!prereqValidation.ok) {
    return { ok: false, stage: 'validate', message: prereqValidation.message };
  }

  const progressValidation = validateProgressHabitBindingsForSave(input.progressHabitBindings);
  if (!progressValidation.ok) {
    return { ok: false, stage: 'validate', message: progressValidation.message };
  }
  const stampedProgressBindings = stampProgressHabitBindingsSinceYmd(
    progressValidation.bindings,
    input.logicalTodayYmd,
    input.progressHabitBindings,
  );
  const countersValidation = validateProgressCountersForSave(input.progressCounters);
  if (!countersValidation.ok) {
    return { ok: false, stage: 'validate', message: countersValidation.message };
  }
  const stampedCounters = stampProgressCountersSinceYmd(
    countersValidation.counters,
    input.logicalTodayYmd,
    input.progressCounters,
  );

  let committed = false;
  let nextNoteImages = input.isLongTermProject ? [] : [...input.noteImageUris];
  let nextExtraAfterTasks = '';

  beginCloudSqliteDirtyIgnoreBatch();
  try {
    await beginProjectDbTransaction();
    const normalizedCategoryId = input.categoryTouched
      ? resolveProjectCategoryIdForSave(input.selectedCategoryId, input.snapshotCategoryId, true)
      : null;
    const writeOpts = { deferSync: true as const };
    const scheduleToSave = ensureProjectScheduleMetaForSave(input.scheduleMeta, input.deadlineText);
    const previousNoteImages = parseNoteImageUrisFromObject(
      input.projectExtraData as Record<string, unknown>,
    );
    if (nextNoteImages.length > 0) {
      nextNoteImages = await ensureOwnerNoteImagesRemote({
        localUris: nextNoteImages,
        owner: { table: 'projects', id: input.projectId },
      });
    }
    const baseExtra = { ...input.projectExtraData, schedule: scheduleToSave } as Record<
      string,
      unknown
    >;
    delete baseExtra.note_image_uri;
    delete baseExtra.note_image_uris;
    delete baseExtra.completion_habit_ids;
    const mergedExtra = mergeProgressCountersIntoExtraData(
      mergeProgressHabitBindingsIntoExtraData(
        mergePrerequisiteIdsIntoExtraData(baseExtra, input.prerequisiteProjectIds),
        stampedProgressBindings,
      ),
      stampedCounters,
    );
    delete (mergedExtra as Record<string, unknown>).completion_reward;
    const withReward = mergeRewardPointsIntoExtraObject(
      mergedExtra as Record<string, unknown>,
      normalizeRewardPoints(input.rewardPointsText),
    );
    const withIcon = mergeIconIntoExtraObject(withReward, input.entityIcon, DEFAULT_PROJECT_ICON);
    const withNoteImage = mergeNoteImageUrisIntoExtraObject(withIcon, nextNoteImages);
    const withLongTerm = mergeLongTermProjectIntoExtraData(
      JSON.stringify(withNoteImage),
      input.isLongTermProject,
    );
    const checklist = input.isLongTermProject ? input.acceptanceItems : [];
    const withRoadAcceptance = mergeLifeWeekKeyIntoExtraData(
      withLongTerm,
      input.selectedMonthGoalId ? input.selectedWeekKey : null,
    );
    const withAcceptance =
      mergeAcceptanceChecklistIntoExtraData(withRoadAcceptance, checklist) ?? withRoadAcceptance;
    nextExtraAfterTasks =
      input.subtasks.length > 0
        ? clearProjectFrogFields(withAcceptance) ?? withAcceptance
        : withAcceptance;
    const prevStatus = normalizeProjectStatus(input.snapshotStatus);
    const nextStatus = normalizeProjectStatus(input.status);
    if (nextStatus === 'cancelled' && prevStatus !== 'cancelled') {
      nextExtraAfterTasks = mergeCancelledAt(nextExtraAfterTasks, input.logicalTodayYmd);
    } else if (nextStatus !== 'cancelled') {
      nextExtraAfterTasks = clearCancelledAt(nextExtraAfterTasks) ?? nextExtraAfterTasks;
    }
    const projectDueDate = dueDateFromScheduleMeta(
      scheduleToSave,
      extractDueDateFromDeadlineText(input.deadlineText),
    );
    await updateProjectEntity(input.projectId, {
      ...(input.categoryTouched ? { category_id: normalizedCategoryId } : {}),
      life_month_goal_id: input.selectedMonthGoalId,
      life_bet_id: null,
      name: trimmedTitle,
      status: nextStatus,
      priority: taskPriorityKeyToNumber(input.priority),
      note: input.isLongTermProject
        ? acceptanceChecklistToLines(input.acceptanceItems) || null
        : input.notes.trim() || null,
      due_date: projectDueDate,
      extra_data: nextExtraAfterTasks,
    });
    await bindOwnerNoteImages({ table: 'projects', id: input.projectId }, nextNoteImages);
    await releaseOwnerNoteImagesRemoved(previousNoteImages, nextNoteImages);

    const projectFrame = mergeDateLimit(scheduleMetaToDateLimit(scheduleToSave), {
      end: projectDueDate ?? undefined,
    });
    const existingTasks = await loadTasksByProjectId(input.projectId);
    const existingTaskIds = new Set(collectAllSubtaskIds(mapTaskTreeToSubtaskNodes(existingTasks)));
    const existingTaskById = new Map<string, TaskRow>();
    const walkExistingTasks = (nodes: TaskTreeNode[]) => {
      for (const node of nodes) {
        existingTaskById.set(node.id, node);
        if (node.children.length > 0) walkExistingTasks(node.children);
      }
    };
    walkExistingTasks(existingTasks);

    const projectPriorityValue = taskPriorityKeyToNumber(input.priority);
    const flatWithParents = flattenSubtasksWithParents(input.subtasks, null);
    for (const { subtask, parent_task_id } of flatWithParents) {
      const existingTask = existingTaskById.get(subtask.id);
      const existingExtra = existingTask
        ? parseTaskExtraData(existingTask.extra_data)
        : parseTaskExtraData(null);
      const longTerm = subtask.isLongTermTask === true;
      const taskChecklist = longTerm
        ? linesToAcceptanceChecklist(subtask.acceptanceCriteria ?? '')
        : [];
      const previousTaskNoteImages = parseNoteImageUrisFromObject(existingExtra);
      let nextTaskNoteImages = longTerm ? [] : [...(subtask.noteImageUris ?? [])];
      if (nextTaskNoteImages.length > 0) {
        nextTaskNoteImages = await ensureOwnerNoteImagesRemote({
          localUris: nextTaskNoteImages,
          owner: { table: 'tasks', id: subtask.id },
        });
      }
      const extraWithoutNoteImage = { ...existingExtra };
      delete extraWithoutNoteImage.note_image_uri;
      delete extraWithoutNoteImage.note_image_uris;
      let taskExtra = mergeLongTermTaskIntoExtraData(
        JSON.stringify({
          ...extraWithoutNoteImage,
          reminder: subtask.reminder || subtask.reminderText || '',
          repeat: subtask.repeat || subtask.repeatText || '',
        }),
        longTerm,
      );
      taskExtra = mergeAcceptanceChecklistIntoExtraData(taskExtra, taskChecklist) ?? taskExtra;
      taskExtra = mergeNoteImageUrisIntoExtraData(taskExtra, nextTaskNoteImages) ?? taskExtra;
      const payload = {
        project_id: input.projectId,
        parent_task_id,
        title: subtask.title.trim() || '未命名任务',
        description: longTerm ? subtask.acceptanceCriteria?.trim() || null : null,
        note: longTerm ? null : subtask.note?.trim() || null,
        status: (subtask.done ? 'done' : 'todo') as TaskRow['status'],
        priority: projectPriorityValue,
        due_date: extractDueDateFromDeadlineText(subtask.deadline || subtask.deadlineText || ''),
        extra_data: taskExtra,
      };

      if (existingTaskIds.has(subtask.id)) {
        if (
          !existingTask ||
          !isProjectSubtaskUnchanged(existingTask, subtask, parent_task_id) ||
          existingTask.priority !== projectPriorityValue
        ) {
          await updateTaskEntity(subtask.id, payload, writeOpts);
          await bindOwnerNoteImages({ table: 'tasks', id: subtask.id }, nextTaskNoteImages);
          await releaseOwnerNoteImagesRemoved(previousTaskNoteImages, nextTaskNoteImages);
        }
      } else {
        await createTaskEntity(
          {
            id: subtask.id,
            ...payload,
            category_id: null,
          },
          writeOpts,
        );
        if (nextTaskNoteImages.length > 0) {
          await bindOwnerNoteImages({ table: 'tasks', id: subtask.id }, nextTaskNoteImages);
        }
      }
    }
    const editedSubtaskIds = new Set(flatWithParents.map((x) => x.subtask.id));
    for (const [tid, existingTask] of existingTaskById) {
      if (editedSubtaskIds.has(tid)) continue;
      if (existingTask.priority !== projectPriorityValue) {
        await updateTaskEntity(tid, { priority: projectPriorityValue }, writeOpts);
      }
    }
    const scheduleForInherit = scheduleMetaHasConcreteDates(scheduleToSave)
      ? scheduleToSave
      : hasDateLimitBounds(projectFrame)
        ? resolveInheritedDefaultSchedule(scheduleToSave, projectFrame)
        : null;
    if (scheduleForInherit) {
      await applyInheritedScheduleToProjectTasks(input.projectId, scheduleForInherit, writeOpts);
    }
    await commitProjectDbTransaction();
    committed = true;
  } catch (error) {
    try {
      await rollbackProjectDbTransaction();
    } catch {
      /* 无活动事务时 ROLLBACK 可能失败，忽略 */
    }
    return { ok: false, stage: 'write', error };
  } finally {
    endCloudSqliteDirtyIgnoreBatch();
  }

  if (!committed) return { ok: false, stage: 'write' };

  let syncFailed = false;
  try {
    await markProjectSaveTablesDirty();
    await pushProjectSaveSync();
  } catch (syncErr) {
    console.warn('项目保存后同步到服务器失败', syncErr);
    syncFailed = true;
  }

  return {
    ok: true,
    nextNoteImages,
    nextExtraData: parseProjectExtraData(nextExtraAfterTasks),
    syncFailed,
  };
}

export async function deleteEditProject(projectId: string): Promise<{ ok: true } | { ok: false; error: unknown }> {
  try {
    await deleteProjectEntity(projectId);
    try {
      await markProjectDeleteTablesDirty();
      await pushProjectDeleteSync();
    } catch (syncErr) {
      console.warn('项目删除后同步到服务器失败', syncErr);
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function countIncompleteTasksForDelete(projectId: string): Promise<number> {
  return countIncompleteProjectTasks(projectId);
}

export async function createTaskFromAddTaskBridge(opts: {
  projectId: string;
  task: Subtask;
  priority: TaskPriorityKey;
  selectedCategoryId: string | null;
  snapshotCategoryId: string | null | undefined;
  categoryTouched: boolean;
}): Promise<
  | { ok: true; taskTree: TaskTreeNode[]; subtasks: SubtaskNode[]; activityEvents: TaskExecutionEventWithTitle[] }
  | { ok: false; error: unknown }
> {
  const normalizedCategoryId = resolveProjectCategoryIdForSave(
    opts.selectedCategoryId,
    opts.snapshotCategoryId,
    opts.categoryTouched,
  );
  const task = opts.task;
  try {
    const taskSchedule = (task.schedule ?? null) as ProjectScheduleMeta | null;
    const dueDate = dueDateFromScheduleMeta(
      taskSchedule,
      extractDueDateFromDeadlineText(task.deadline || task.deadlineText || ''),
    );
    const longTerm = task.isLongTermTask === true;
    const checklist = longTerm ? linesToAcceptanceChecklist(task.acceptanceCriteria ?? '') : [];
    let nextNoteImages = longTerm ? [] : [...(task.noteImageUris ?? [])];
    if (nextNoteImages.length > 0) {
      nextNoteImages = await ensureOwnerNoteImagesRemote({
        localUris: nextNoteImages,
        owner: { table: 'tasks', id: task.id },
      });
    }
    let taskExtra = mergeLongTermTaskIntoExtraData(
      JSON.stringify({
        reminder: task.reminder || task.reminderText || '',
        repeat: task.repeat || task.repeatText || '',
        schedule: taskSchedule,
        ...(task.icon?.trim()
          ? { icon: normalizeEntityIcon(task.icon, DEFAULT_TODO_ICON) }
          : {}),
      }),
      longTerm,
    );
    taskExtra = mergeAcceptanceChecklistIntoExtraData(taskExtra, checklist) ?? taskExtra;
    taskExtra = mergeNoteImageUrisIntoExtraData(taskExtra, nextNoteImages) ?? taskExtra;
    await createTaskEntity({
      id: task.id,
      project_id: opts.projectId,
      category_id: normalizedCategoryId,
      parent_task_id: null,
      title: task.title.trim() || '未命名任务',
      description: longTerm ? task.acceptanceCriteria?.trim() || null : null,
      note: longTerm ? null : task.note?.trim() || null,
      status: (task.done ? 'done' : 'todo') as TaskRow['status'],
      priority: taskPriorityKeyToNumber(opts.priority),
      due_date: dueDate,
      extra_data: taskExtra,
    });
    if (nextNoteImages.length > 0) {
      await bindOwnerNoteImages({ table: 'tasks', id: task.id }, nextNoteImages);
    }
    try {
      const projectTasks = await loadTasksByProjectId(opts.projectId);
      const activityEvents = await refreshProjectActivityEvents(projectTasks);
      return {
        ok: true,
        taskTree: projectTasks,
        subtasks: mapTaskTreeToSubtaskNodes(projectTasks),
        activityEvents,
      };
    } catch {
      return {
        ok: true,
        taskTree: [],
        subtasks: [{ ...task, children: [] }],
        activityEvents: [],
      };
    }
  } catch (error) {
    return { ok: false, error };
  }
}
