/**
 * edit-task 业务 Hook（2.G.3）：表单态/子任务/习惯绑定/保存删除协调。
 * 纯规则见 edit-task-form；落库见 edit-task-persist；无 JSX。
 */
import { extractDueDateFromDeadlineText } from '@/hooks/entity-form/validation';
import { taskPriorityKeyToNumber, taskPriorityToKey } from '@/hooks/composer/task-priority';
import {
  labelsFromPickerResult, type AddSubtaskDraft } from '@/hooks/entity-form';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  acceptanceChecklistToLines,
  createEmptyAcceptanceItem,
  parseAcceptanceChecklist,
  resolveTaskNoteText,
  type AcceptanceCriterionItem,
} from '@/lib/acceptance-criteria';
import { toast, Alert } from '@/lib/app-feedback';
import {
  DEFAULT_TODO_ICON,
  parseIconFromExtraData,
} from '@/lib/constants/entity-icon-choices';
import {
  bumpNonUrgentToUrgentPriority,
  getDeadlineEffectivePriority,
  isNonUrgentPriorityKey,
  resolveTaskDueYmdForPriority,
  shouldLockNonUrgentPriority,
} from '@/lib/tasks/due-soon-priority-bump';
import { formatWriteError } from '@/lib/format-write-error';
import {
  frogAssignedBlocksChildMessage,
  hasFrogAssignment,
} from '@/lib/tasks/frog-assignment';
import { getIsLongTermTask } from '@/lib/tasks/long-term-task';
import { noteImageUrisEqual, parseNoteImageUris } from '@/lib/memo/note-image-extra';
import { notifyPageDataChanged } from '@/lib/page-api-session';
import { parseRewardPointsFromExtraData } from '@/lib/reward-points';
import {
  applyScheduleMetaToLabels,
  buildDeadlineTextFromSchedule,
  dueDateFromScheduleMeta,
  extractScheduleLimitFromExtra,
  formatDate,
  mergeDateLimit,
  projectDefinesSchedule,
  resolveInheritedDefaultSchedule,
  scheduleMetaHasConcreteDates,
  scheduleMetaToDateLimit,
  toYmd,
  type ScheduleMetaLike,
} from '@/lib/tasks/schedule-inherit';
import {
  consumeSchedulePickerResult,
  normalizeRouteParam,
  type SchedulePickerInitPayload,
} from '@/lib/tasks/schedule-picker-bridge';
import { isStandaloneTodoTask, standaloneTodoEditorHref } from '@/lib/tasks/standalone-todo-task';
import { isTaskOverdueForList } from '@/lib/tasks/standalone-todo-visibility';
import { formatTaskReminderLabel } from '@/lib/tasks/task-reminder-schedule';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import {
  acknowledgeTaskInbox,
  isTaskShelvedStatus,
  loadChildTasks,
  loadProjectById,
  loadTaskById,
  normalizeTaskPriority,
  parseBoundHabitIdsFromExtraData,
  parseProgressCounters,
  updateTaskEntity,
  type HabitRow,
  type ProgressCounter,
  type TaskRow,
  type TaskStatus,
} from '@/hooks/tasks/edit-task-entity-writes';
import {
  buildFormSnapshotFromFields,
  buildFormSnapshotFromTask,
  formSnapshotsEqual,
  fromTaskPriority,
  mapPriorityTextToKey,
  mapTaskRowToSubtask,
  normalizeEditTaskStatus,
  parseTaskExtraData,
  type DateLimitYmd,
  type EditTaskFormSnapshot,
  type PriorityKey,
  type SubtaskDraft,
  type TaskScheduleMeta,
} from '@/hooks/tasks/edit-task-form';
import {
  EDIT_TASK_PAGE_API_KEY as PAGE_API_KEY,
  applyEditTaskParentChange,
  buildDeleteTaskMessage,
  countIncompleteForDelete,
  createEditTaskSubtask,
  deleteEditTask,
  loadEditTaskHabitSections,
  saveEditTask,
} from '@/hooks/tasks/edit-task-persist';
import { useFocusEffect, useIsFocused, useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type EditTaskScreenModel = Record<string, any>;

export function useEditTaskScreen() {
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const params = useLocalSearchParams<{ id?: string; source?: string; from?: string | string[] }>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { tf, fonts } = useTaskFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();

  const taskId = typeof params.id === 'string' ? params.id : '';
  /** 从任务详情进入编辑时，保存/删除后需跳过详情页，直接回到任务 Tab */
  const openedFromTaskDetail =
    params.from === 'task-detail' || (Array.isArray(params.from) && params.from[0] === 'task-detail');
  const scheduleSource =
    normalizeRouteParam(params.source as string | string[] | undefined) || `edit-task-${taskId || 'unknown'}`;
  const addSubtaskSource = `${scheduleSource}-add-subtask`;
  const pickParentTaskSource = `${scheduleSource}-pick-parent`;

  const [title, setTitle] = React.useState('');
  const [entityIcon, setEntityIcon] = React.useState(DEFAULT_TODO_ICON);
  const [status, setStatus] = React.useState<TaskStatus>('todo');
  const [acceptanceItems, setAcceptanceItems] = React.useState<AcceptanceCriterionItem[]>([
    createEmptyAcceptanceItem(),
  ]);
  const [note, setNote] = React.useState('');
  const [noteImageUris, setNoteImageUris] = React.useState<string[]>([]);
  const [priority, setPriority] = React.useState<PriorityKey>('urgent-important');
  const [projectPriorityLabel, setProjectPriorityLabel] = React.useState('');
  const [projectName, setProjectName] = React.useState('');
  const [deadlineText, setDeadlineText] = React.useState('');
  const [reminderText, setReminderText] = React.useState('');
  const [repeatText, setRepeatText] = React.useState('');
  const [scheduleMeta, setScheduleMeta] = React.useState<TaskScheduleMeta | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [taskSnapshot, setTaskSnapshot] = React.useState<TaskRow | null>(null);
  const [loadedFormSnapshot, setLoadedFormSnapshot] = React.useState<EditTaskFormSnapshot | null>(null);
  const [subtasks, setSubtasks] = React.useState<SubtaskDraft[]>([]);
  const [addSubtaskOpen, setAddSubtaskOpen] = React.useState(false);
  const [parentTask, setParentTask] = React.useState<SubtaskDraft | null>(null);
  const [parentDateLimit, setParentDateLimit] = React.useState<DateLimitYmd>({});
  const [projectDateLimit, setProjectDateLimit] = React.useState<DateLimitYmd>({});
  const [projectScheduleMeta, setProjectScheduleMeta] = React.useState<ScheduleMetaLike | null>(null);
  const [inheritsProjectSchedule, setInheritsProjectSchedule] = React.useState(false);
  const [boundHabitIds, setBoundHabitIds] = React.useState<string[]>([]);
  const [progressCounters, setProgressCounters] = React.useState<ProgressCounter[]>([]);
  const [isLongTermTask, setIsLongTermTask] = React.useState(false);
  const [rewardPointsText, setRewardPointsText] = React.useState('0');
  const [habitSections, setHabitSections] = React.useState<
    Array<{ contextId: string; contextName: string; habits: HabitRow[] }>
  >([]);
  const [habitsLoading, setHabitsLoading] = React.useState(true);
  /** 次要栏目默认折叠：归属 / 积分 / 习惯 / 计数 */
  const [moreOpen, setMoreOpen] = React.useState(false);

  const skipAutoSaveRef = React.useRef(false);
  const exitingAfterSaveRef = React.useRef(false);
  const creatingSubtaskIdRef = React.useRef<string | null>(null);
  const [skipRemoveGuard, setSkipRemoveGuard] = React.useState(false);
  const dirtyOpacity = React.useRef(new Animated.Value(0)).current;
  const titleRef = React.useRef(title);
  const entityIconRef = React.useRef(entityIcon);
  const statusRef = React.useRef(status);
  const acceptanceItemsRef = React.useRef(acceptanceItems);
  const noteRef = React.useRef(note);
  const noteImageUrisRef = React.useRef(noteImageUris);
  const priorityRef = React.useRef(priority);
  const deadlineTextRef = React.useRef(deadlineText);
  const reminderTextRef = React.useRef(reminderText);
  const repeatTextRef = React.useRef(repeatText);
  const scheduleMetaRef = React.useRef(scheduleMeta);
  const taskSnapshotRef = React.useRef(taskSnapshot);
  const boundHabitIdsRef = React.useRef(boundHabitIds);
  const progressCountersRef = React.useRef(progressCounters);
  const isLongTermTaskRef = React.useRef(isLongTermTask);
  const rewardPointsTextRef = React.useRef(rewardPointsText);
  titleRef.current = title;
  entityIconRef.current = entityIcon;
  statusRef.current = status;
  acceptanceItemsRef.current = acceptanceItems;
  noteRef.current = note;
  noteImageUrisRef.current = noteImageUris;
  priorityRef.current = priority;
  deadlineTextRef.current = deadlineText;
  reminderTextRef.current = reminderText;
  repeatTextRef.current = repeatText;
  scheduleMetaRef.current = scheduleMeta;
  taskSnapshotRef.current = taskSnapshot;
  boundHabitIdsRef.current = boundHabitIds;
  progressCountersRef.current = progressCounters;
  isLongTermTaskRef.current = isLongTermTask;
  rewardPointsTextRef.current = rewardPointsText;

  const inheritsProjectPriority = !!taskSnapshot?.project_id;
  const isRootTask = !taskSnapshot?.parent_task_id;
  const taskFrogAssigned = hasFrogAssignment(taskSnapshot?.extra_data);

  const openAddSubtask = React.useCallback(() => {
    if (taskFrogAssigned) {
      toast.warn(frogAssignedBlocksChildMessage('task'));
      return;
    }
    setAddSubtaskOpen(true);
  }, [taskFrogAssigned]);

  const editorDueYmd = React.useMemo(
    () =>
      dueDateFromScheduleMeta(
        scheduleMeta,
        extractDueDateFromDeadlineText(deadlineText) || taskSnapshot?.due_date || null,
      ),
    [deadlineText, scheduleMeta, taskSnapshot?.due_date],
  );
  const lockNonUrgentPriority = React.useMemo(() => {
    const todayYmd = getLogicalLocalYmd(new Date(), getDayBoundarySync());
    const overdue = taskSnapshot ? isTaskOverdueForList(taskSnapshot, todayYmd) : false;
    return shouldLockNonUrgentPriority(todayYmd, editorDueYmd, { overdue });
  }, [editorDueYmd, taskSnapshot]);

  React.useEffect(() => {
    if (!lockNonUrgentPriority || !isNonUrgentPriorityKey(priority)) return;
    const bumped = bumpNonUrgentToUrgentPriority(taskPriorityKeyToNumber(priority));
    if (bumped != null) setPriority(taskPriorityToKey(bumped));
  }, [lockNonUrgentPriority, priority]);

  const subtaskDateLimit = React.useMemo<DateLimitYmd | null>(() => {
    const selfLimit = mergeDateLimit(scheduleMetaToDateLimit(scheduleMeta), {
      end: extractDueDateFromDeadlineText(deadlineText) || undefined,
    });
    const merged = mergeDateLimit(selfLimit, projectDateLimit);
    return merged.start || merged.end ? merged : null;
  }, [deadlineText, projectDateLimit, scheduleMeta]);

  const taskDateLimit = React.useMemo<DateLimitYmd | null>(() => {
    const merged = mergeDateLimit(parentDateLimit, projectDateLimit);
    return merged.start || merged.end ? merged : null;
  }, [parentDateLimit, projectDateLimit]);

  const inheritedSubtaskSchedule = React.useMemo(() => {
    if (inheritsProjectSchedule && projectScheduleMeta) {
      return resolveInheritedDefaultSchedule(projectScheduleMeta, projectDateLimit);
    }
    return resolveInheritedDefaultSchedule(scheduleMeta, subtaskDateLimit);
  }, [
    inheritsProjectSchedule,
    projectDateLimit,
    projectScheduleMeta,
    scheduleMeta,
    subtaskDateLimit,
  ]);

  const foldCardBg = isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.86)';
  const foldCardBorder = tf.line2;
  const rewardN = Math.round(Number(rewardPointsText) || 0);
  const incompleteSubtaskCount = React.useMemo(
    () => subtasks.filter((s) => !s.done).length,
    [subtasks],
  );

  const acceptanceCriteriaText = React.useMemo(
    () => (isLongTermTask ? acceptanceChecklistToLines(acceptanceItems) : ''),
    [acceptanceItems, isLongTermTask],
  );

  const isDirty = React.useMemo(() => {
    if (!loadedFormSnapshot || loading) return false;
    const current = buildFormSnapshotFromFields({
      title,
      entityIcon,
      status,
      acceptanceCriteria: acceptanceCriteriaText,
      note: isLongTermTask ? '' : note,
      noteImageUris: isLongTermTask ? [] : noteImageUris,
      priority,
      deadlineText,
      reminderText,
      repeatText,
      scheduleMeta,
      boundHabitIds,
      progressCounters,
      isLongTermTask,
      rewardPointsText,
    });
    return !formSnapshotsEqual(loadedFormSnapshot, current);
  }, [
    acceptanceCriteriaText,
    boundHabitIds,
    progressCounters,
    deadlineText,
    entityIcon,
    isLongTermTask,
    loadedFormSnapshot,
    loading,
    note,
    noteImageUris,
    priority,
    reminderText,
    repeatText,
    rewardPointsText,
    scheduleMeta,
    status,
    title,
  ]);

  React.useEffect(() => {
    Animated.timing(dirtyOpacity, {
      toValue: isDirty ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [dirtyOpacity, isDirty]);

  const reload = React.useCallback(async (forceRefresh = false) => {
    if (!taskId) return;
    try {
      await wrapLoad(async () => {
        const nodes = await loadChildTasks(taskId);
        const rows = nodes.map((n) => n as unknown as TaskRow);
        setSubtasks(rows.map(mapTaskRowToSubtask));
      }, forceRefresh);
    } catch (error) {
      console.warn('加载子任务失败', error);
      setSubtasks([]);
    }
  }, [taskId, wrapLoad]);

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  const readScheduleResult = React.useCallback((): boolean => {
    const picked = consumeSchedulePickerResult(scheduleSource);
    if (!picked) return false;
    const labels = labelsFromPickerResult(picked, taskDateLimit);
    setDeadlineText(labels.deadlineText);
    setReminderText(labels.reminderText);
    setRepeatText(labels.repeatText);
    setScheduleMeta(labels.scheduleMeta);
    return true;
  }, [scheduleSource, taskDateLimit]);

  const openSchedulePicker = React.useCallback(() => {
    if (inheritsProjectSchedule) return;
    if (isTaskShelvedStatus(statusRef.current)) {
      toast.info('已搁置的任务请先改为其他状态后再设置日程');
      return;
    }
    const scheduleInit: SchedulePickerInitPayload | undefined = scheduleMeta
      ? {
          mode: scheduleMeta.mode,
          quickChip: '',
          allDay: scheduleMeta.allDay,
          hasExactTime: scheduleMeta.hasExactTime,
          reminderOption: scheduleMeta.reminderOption,
          reminderHour: scheduleMeta.reminderHour,
          reminderMinute: scheduleMeta.reminderMinute,
          advanceMinutesOverride: scheduleMeta.advanceMinutesOverride,
          repeatOption: scheduleMeta.repeatOption,
          repeatSummary: scheduleMeta.repeatSummary,
          weeklyDays: scheduleMeta.weeklyDays,
          monthlyDays: scheduleMeta.monthlyDays,
          yearlyDate: scheduleMeta.yearlyDate,
          date: scheduleMeta.date,
          range: scheduleMeta.range,
          startTime: scheduleMeta.startTime,
          endTime: scheduleMeta.endTime,
        }
      : undefined;
    router.push({
      pathname: '/schedule-picker',
      params: {
        source: scheduleSource,
        initial: scheduleInit ? JSON.stringify(scheduleInit) : '',
        dateLimit: taskDateLimit ? JSON.stringify(taskDateLimit) : '',
      },
    });
  }, [inheritsProjectSchedule, router, scheduleMeta, scheduleSource, taskDateLimit]);

  const createSubtaskFromDraft = React.useCallback(
    async (draft: AddSubtaskDraft) => {
      if (creatingSubtaskIdRef.current === draft.id) return;
      const parent = taskSnapshotRef.current;
      if (!parent) {
        toast.error('父任务尚未加载完成，请稍后重试。');
        throw new Error('父任务尚未加载');
      }
      if (hasFrogAssignment(parent.extra_data)) {
        toast.warn(frogAssignedBlocksChildMessage('task'));
        throw new Error(frogAssignedBlocksChildMessage('task'));
      }

      creatingSubtaskIdRef.current = draft.id;
      try {
        const doneCount = subtasks.filter((s) => s.done).length;
        const totalCount = subtasks.length;
        const { successMessage } = await createEditTaskSubtask({
          draft,
          parent,
          taskId,
          doneCount,
          totalCount,
        });
        toast.success(successMessage);
        await reload();
      } catch (error) {
        console.warn('创建子任务失败', error);
        toast.error(formatWriteError(error, '子任务创建失败，请稍后重试。'));
        throw error;
      } finally {
        if (creatingSubtaskIdRef.current === draft.id) {
          creatingSubtaskIdRef.current = null;
        }
      }
    },
    [reload, subtasks, taskId],
  );

  const readPickParentTaskResult = React.useCallback(async () => {
    const payload = globalThis.__pickParentTaskResult as
      | { source: string; parentTaskId: string | null }
      | undefined;
    if (!payload || payload.source !== pickParentTaskSource) return;

    const childTask = taskSnapshotRef.current;
    if (!childTask) {
      toast.error('当前任务尚未加载完成，请稍后重试。');
      return;
    }

    const nextParentId = payload.parentTaskId;
    if ((childTask.parent_task_id ?? null) === nextParentId) {
      globalThis.__pickParentTaskResult = undefined;
      return;
    }

    globalThis.__pickParentTaskResult = undefined;

    try {
      const applied = await applyEditTaskParentChange({
        taskId,
        nextParentId,
        projectDateLimit,
      });
      setParentTask(applied.parent ? mapTaskRowToSubtask(applied.parent) : null);
      setParentDateLimit(applied.parentDateLimit);
      setTaskSnapshot((prev) => (prev ? { ...prev, parent_task_id: nextParentId } : prev));
      notifyPageDataChanged(PAGE_API_KEY);
      toast.success(nextParentId ? '父任务已关联' : '已移除父任务');
    } catch (error) {
      console.warn('关联父任务失败', error);
      toast.error(formatWriteError(error, '父任务关联失败，请稍后重试。'));
    }
  }, [pickParentTaskSource, projectDateLimit, taskId]);

  const loadTask = React.useCallback(async () => {
    if (!taskId) {
      setLoading(false);
      Alert.alert('参数缺失', '未找到任务 ID。');
      router.back();
      return;
    }

    setLoading(true);
    try {
      const task = await loadTaskById(taskId);
      if (!task) {
        Alert.alert('任务不存在', '未找到对应任务，可能已被删除。');
        router.back();
        return;
      }
      if (isStandaloneTodoTask(task)) {
        router.replace(standaloneTodoEditorHref(taskId));
        return;
      }
      setTaskSnapshot(task);
      setLoadedFormSnapshot(buildFormSnapshotFromTask(task));
      setTitle(task.title ?? '');
      setEntityIcon(parseIconFromExtraData(task.extra_data, DEFAULT_TODO_ICON));
      setStatus(normalizeEditTaskStatus(task.status));
      const longTerm = getIsLongTermTask(task.extra_data);
      const checklist = parseAcceptanceChecklist(
        task.extra_data,
        task.description,
        longTerm ? task.note : null,
      );
      setAcceptanceItems(checklist.length > 0 ? checklist : [createEmptyAcceptanceItem()]);
      setNote(resolveTaskNoteText(task.note, task.description, longTerm));
      setNoteImageUris(longTerm ? [] : parseNoteImageUris(task.extra_data));
      setDeadlineText(task.due_date ? formatDate(task.due_date) : '');
      setScheduleMeta(null);
      const logicalTodayYmd = getLogicalLocalYmd(new Date(), getDayBoundarySync());
      const effectivePriority = getDeadlineEffectivePriority(task.priority, {
        todayYmd: logicalTodayYmd,
        dueYmd: resolveTaskDueYmdForPriority(task),
        overdue: isTaskOverdueForList(task, logicalTodayYmd),
      });
      if (effectivePriority !== normalizeTaskPriority(task.priority)) {
        void updateTaskEntity(task.id, { priority: effectivePriority }).catch((e) => {
          if (__DEV__) console.warn('[due-soon-priority]', e);
        });
      }
      const priorityLabel = fromTaskPriority(effectivePriority);
      setPriority(mapPriorityTextToKey(priorityLabel));
      const extraData = parseTaskExtraData(task.extra_data);
      const reminder = typeof extraData.reminder === 'string' ? extraData.reminder : '';
      const repeat = typeof extraData.repeat === 'string' ? extraData.repeat : '';
      const loadedSchedule = (extraData.schedule ?? null) as TaskScheduleMeta | null;
      if (loadedSchedule) {
        setScheduleMeta(loadedSchedule);
        setReminderText(formatTaskReminderLabel(loadedSchedule));
        setRepeatText(loadedSchedule.repeatOption === '不重复' ? '' : loadedSchedule.repeatSummary);
        setDeadlineText(buildDeadlineTextFromSchedule(loadedSchedule) || (task.due_date ? formatDate(task.due_date) : ''));
      } else {
        setReminderText(reminder);
        setRepeatText(repeat);
      }
      setBoundHabitIds(parseBoundHabitIdsFromExtraData(task.extra_data));
      setProgressCounters(parseProgressCounters(task.extra_data));
      setIsLongTermTask(longTerm);
      setRewardPointsText(String(parseRewardPointsFromExtraData(task.extra_data)));

      // 任务主体已加载完成，附属数据不应阻塞编辑操作。
      setLoading(false);

      try {
        setHabitsLoading(true);
        setHabitSections(await loadEditTaskHabitSections());
      } catch (error) {
        console.warn('加载小习惯列表失败', error);
        setHabitSections([]);
      } finally {
        setHabitsLoading(false);
      }

      let parentLimit: DateLimitYmd = {};
      if (task.parent_task_id) {
        const parentRow = await loadTaskById(task.parent_task_id);
        if (parentRow) {
          parentLimit = extractScheduleLimitFromExtra(parentRow.extra_data, parentRow.due_date);
          setParentTask(mapTaskRowToSubtask(parentRow));
        } else {
          setParentTask(null);
        }
      } else {
        setParentTask(null);
      }
      let projectLimit: DateLimitYmd = {};
      let inheritedPriorityLabel = '';
      let nextInheritsSchedule = false;
      let nextProjectSchedule: ScheduleMetaLike | null = null;
      if (task.project_id) {
        const project = await loadProjectById(task.project_id);
        if (project) {
          setProjectName(project.name ?? '');
          projectLimit = extractScheduleLimitFromExtra(project.extra_data, project.due_date);
          nextInheritsSchedule = projectDefinesSchedule(project.extra_data, project.due_date);
          try {
            const parsed = project.extra_data
              ? (JSON.parse(project.extra_data) as { schedule?: ScheduleMetaLike })
              : {};
            nextProjectSchedule = parsed.schedule ?? null;
            if (!scheduleMetaHasConcreteDates(nextProjectSchedule) && nextInheritsSchedule) {
              nextProjectSchedule = resolveInheritedDefaultSchedule(null, projectLimit);
            }
          } catch {
            nextProjectSchedule = nextInheritsSchedule
              ? resolveInheritedDefaultSchedule(null, projectLimit)
              : null;
          }
          if (nextInheritsSchedule && nextProjectSchedule) {
            const applied = applyScheduleMetaToLabels(nextProjectSchedule);
            setDeadlineText(applied.deadlineText);
            setReminderText(applied.reminderText);
            setRepeatText(applied.repeatText);
            setScheduleMeta(applied.scheduleMeta as TaskScheduleMeta);
            setLoadedFormSnapshot((prev) =>
              prev
                ? {
                    ...prev,
                    deadlineText: applied.deadlineText,
                    reminderText: applied.reminderText,
                    repeatText: applied.repeatText,
                    scheduleMeta: applied.scheduleMeta as TaskScheduleMeta,
                  }
                : prev,
            );
          }
          inheritedPriorityLabel = fromTaskPriority(project.priority ?? 0);
          setPriority(mapPriorityTextToKey(inheritedPriorityLabel));
          setLoadedFormSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  status: normalizeEditTaskStatus(task.status),
                  priority: mapPriorityTextToKey(inheritedPriorityLabel),
                }
              : prev,
          );
        }
      }
      setProjectPriorityLabel(inheritedPriorityLabel);
      if (!task.project_id) setProjectName('');
      setParentDateLimit(parentLimit);
      setProjectDateLimit(projectLimit);
      setProjectScheduleMeta(nextProjectSchedule);
      setInheritsProjectSchedule(nextInheritsSchedule);

      // 子任务列表属于附属数据，失败或变慢不能阻塞主表单。
      void reload();
    } catch (error) {
      console.warn('加载任务详情失败', error);
      Alert.alert('加载失败', '无法读取任务详情，请稍后重试。');
      router.back();
    } finally {
      setLoading(false);
    }
  }, [reload, router, taskId]);

  React.useEffect(() => {
    loadTask();
  }, [loadTask]);

  React.useEffect(() => {
    readScheduleResult();
  }, [readScheduleResult]);

  useFocusEffect(
    React.useCallback(() => {
      if (taskId) {
        void acknowledgeTaskInbox(taskId);
      }
      const consumedSchedule = readScheduleResult();
      void readPickParentTaskResult();
      if (!consumedSchedule) {
        void reload();
      }
    }, [readPickParentTaskResult, readScheduleResult, reload, taskId])
  );

  const openEditSubtask = React.useCallback(
    (id: string) => {
      if (!id) return;
      router.push({ pathname: '/edit-task', params: { id } });
    },
    [router],
  );

  /** 状态芯片：搁置时清掉本任务日程（继承项目日程的除外） */
  const handleStatusChipPress = React.useCallback(
    (next: Exclude<TaskStatus, 'done'>) => {
      if (loading || saving) return;
      setStatus(next);
      if (next === 'shelved' && !inheritsProjectSchedule) {
        setDeadlineText('');
        setReminderText('');
        setRepeatText('');
        setScheduleMeta(null);
      }
    },
    [inheritsProjectSchedule, loading, saving],
  );

  const persistTask = React.useCallback(async (): Promise<boolean> => {
    if (!taskId || loading || skipAutoSaveRef.current) return true;
    const snapshot = taskSnapshotRef.current;
    if (!snapshot) return true;

    setSaving(true);
    try {
      const result = await saveEditTask({
        taskId,
        snapshot,
        title: titleRef.current,
        entityIcon: entityIconRef.current,
        status: statusRef.current,
        acceptanceItems: acceptanceItemsRef.current,
        note: noteRef.current,
        noteImageUris: noteImageUrisRef.current,
        priority: priorityRef.current,
        deadlineText: deadlineTextRef.current,
        reminderText: reminderTextRef.current,
        repeatText: repeatTextRef.current,
        scheduleMeta: scheduleMetaRef.current,
        boundHabitIds: boundHabitIdsRef.current,
        progressCounters: progressCountersRef.current,
        isLongTermTask: isLongTermTaskRef.current,
        rewardPointsText: rewardPointsTextRef.current,
        inheritsProjectSchedule,
        projectScheduleMeta,
        projectDateLimit,
      });

      if (!result.ok) {
        if (result.reason === 'empty_title') {
          Alert.alert('无法保存任务', '请输入任务名称后再离开。');
        } else if (result.reason === 'timeout') {
          Alert.alert('保存超时', result.message || '请检查网络后重试。');
        } else if (result.reason === 'counters' && result.message) {
          toast.warn(result.message);
        } else if (result.message) {
          Alert.alert('保存失败', result.message);
        }
        return false;
      }

      setDeadlineText(result.deadlineText);
      setReminderText(result.reminderText);
      setRepeatText(result.repeatText);
      setScheduleMeta(result.scheduleMeta);
      setInheritsProjectSchedule(result.inheritsProjectSchedule);
      setProjectScheduleMeta(result.projectScheduleMeta);
      if (result.projectPriorityLabel != null) setProjectPriorityLabel(result.projectPriorityLabel);
      if (result.priority != null) setPriority(result.priority);
      if (!noteImageUrisEqual(result.noteImageUris, noteImageUrisRef.current)) {
        setNoteImageUris(result.noteImageUris);
        noteImageUrisRef.current = result.noteImageUris;
      }
      setLoadedFormSnapshot(result.formSnapshot);
      setTaskSnapshot((prev) =>
        prev
          ? {
              ...prev,
              ...result.taskPatch,
              completed_at:
                result.taskPatch.completed_at !== undefined
                  ? result.taskPatch.completed_at
                  : prev.completed_at,
            }
          : prev,
      );
      return true;
    } finally {
      setSaving(false);
    }
  }, [inheritsProjectSchedule, loading, projectDateLimit, projectScheduleMeta, taskId]);

  /** 从详情→编辑离开（保存或删除）时跳过详情页，直接回到任务 Tab */
  const navigateAfterLeaveEdit = React.useCallback(() => {
    if (openedFromTaskDetail) {
      router.dismissTo('/(tabs)/tasks');
    } else {
      router.back();
    }
  }, [openedFromTaskDetail, router]);

  const performLeave = React.useCallback(
    (leaveAction?: () => void) => {
      if (exitingAfterSaveRef.current || saving) return;
      exitingAfterSaveRef.current = true;
      setSkipRemoveGuard(true);
      if (leaveAction) leaveAction();
      else navigateAfterLeaveEdit();
    },
    [navigateAfterLeaveEdit, saving],
  );

  const handleSavePress = React.useCallback(() => {
    if (saving || loading) return;
    void (async () => {
      const ok = await persistTask();
      if (!ok) return;
      toast.success('已保存');
      performLeave();
    })();
  }, [loading, performLeave, persistTask, saving]);

  const promptUnsavedChanges = React.useCallback(
    (onLeave: () => void) => {
      Alert.alert('未保存的更改', '是否保存本次修改？', [
        { text: '取消', style: 'cancel' },
        { text: '不保存', style: 'destructive', onPress: onLeave },
        {
          text: '保存',
          onPress: () =>
            void (async () => {
              const ok = await persistTask();
              if (!ok) return;
              onLeave();
            })(),
        },
      ]);
    },
    [persistTask],
  );

  const handleBackPress = React.useCallback(() => {
    if (saving || loading) return;
    if (!isDirty) {
      performLeave();
      return;
    }
    promptUnsavedChanges(() => performLeave());
  }, [isDirty, loading, performLeave, promptUnsavedChanges, saving]);

  const preventRemove =
    isFocused &&
    isDirty &&
    !loading &&
    !skipRemoveGuard &&
    !skipAutoSaveRef.current &&
    !exitingAfterSaveRef.current;

  usePreventRemove(preventRemove, ({ data }) => {
    promptUnsavedChanges(() =>
      performLeave(() => {
        if (openedFromTaskDetail) {
          router.dismissTo('/(tabs)/tasks');
        } else {
          navigation.dispatch(data.action);
        }
      }),
    );
  });

  const navigateAfterDeleteTask = navigateAfterLeaveEdit;

  const removeTask = React.useCallback(() => {
    if (!taskId || saving || loading) return;
    (async () => {
      const runDelete = async () => {
        try {
          skipAutoSaveRef.current = true;
          setSkipRemoveGuard(true);
          setSaving(true);
          await deleteEditTask(taskId);
          toast.success('已删除');
          navigateAfterDeleteTask();
        } catch (error) {
          console.warn('删除任务失败', error);
          toast.error(formatWriteError(error, '任务删除失败，请稍后重试。'));
        } finally {
          setSaving(false);
        }
      };

      try {
        const incomplete = await countIncompleteForDelete(taskId);
        Alert.alert('删除任务', buildDeleteTaskMessage(incomplete), [
          { text: '取消', style: 'cancel' },
          { text: '删除', style: 'destructive', onPress: () => void runDelete() },
        ]);
      } catch (error) {
        console.warn('统计子任务失败', error);
        Alert.alert('删除任务', '删除后在同步或恢复功能前无法找回，确认删除吗？', [
          { text: '取消', style: 'cancel' },
          { text: '删除', style: 'destructive', onPress: () => void runDelete() },
        ]);
      }
    })();
  }, [loading, navigateAfterDeleteTask, saving, taskId]);

  const footPad = Math.max(insets.bottom, 12);
  const formBusy = saving || loading;
  const projectScheduleHint = inheritsProjectSchedule
    ? deadlineText || (projectDateLimit.end ? `日程继承 ${projectDateLimit.end}` : '继承项目日程')
    : '';
  const moreSummary = React.useMemo(() => {
    const bits: string[] = [];
    if (parentTask) bits.push(`父：${parentTask.title}`);
    else if (projectName) bits.push(projectName);
    if (rewardN > 0) bits.push(`+${rewardN}`);
    if (boundHabitIds.length > 0) bits.push(`习惯 ${boundHabitIds.length}`);
    if (progressCounters.length > 0) bits.push(`计数 ${progressCounters.length}`);
    return bits.length > 0 ? bits.join(' · ') : '归属 / 积分 / 习惯 / 计数';
  }, [
    boundHabitIds.length,
    parentTask,
    progressCounters.length,
    projectName,
    rewardN,
  ]);

  return {
    tf,
    fonts,
    colors,
    isDark,
    foldAnimate,
    refreshControl,
    loading,
    saving,
    formBusy,
    footPad,
    foldCardBg,
    foldCardBorder,
    isDirty,
    dirtyOpacity,
    entityIcon,
    setEntityIcon,
    title,
    setTitle,
    status,
    handleStatusChipPress,
    handleBackPress,
    handleSavePress,
    openSchedulePicker,
    inheritsProjectSchedule,
    deadlineText,
    reminderText,
    repeatText,
    inheritsProjectPriority,
    projectPriorityLabel,
    priority,
    setPriority,
    lockNonUrgentPriority,
    isLongTermTask,
    setIsLongTermTask,
    acceptanceItems,
    setAcceptanceItems,
    note,
    setNote,
    noteImageUris,
    setNoteImageUris,
    taskFrogAssigned,
    subtasks,
    incompleteSubtaskCount,
    openAddSubtask,
    openEditSubtask,
    moreOpen,
    setMoreOpen,
    moreSummary,
    parentTask,
    taskId,
    pickParentTaskSource,
    taskSnapshot,
    projectName,
    projectScheduleHint,
    rewardN,
    rewardPointsText,
    setRewardPointsText,
    boundHabitIds,
    setBoundHabitIds,
    habitSections,
    habitsLoading,
    progressCounters,
    setProgressCounters,
    removeTask,
    addSubtaskOpen,
    setAddSubtaskOpen,
    createSubtaskFromDraft,
    subtaskDateLimit,
    inheritedSubtaskSchedule,
    addSubtaskSource,
    router,
  };
}
