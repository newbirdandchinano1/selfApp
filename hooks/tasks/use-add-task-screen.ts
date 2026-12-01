/**
 * add-task 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import {
  taskPriorityKeyToNumber,
  taskPriorityLabel,
  taskPriorityToKey,
  type TaskPriorityKey,
} from '@/hooks/composer/task-priority';
import {
  clampTitle,
  ENTITY_TITLE_MAX,
  useComposerSchedule,
  validateRequiredTitle,
} from '@/hooks/entity-form';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import {
  bumpNonUrgentToUrgentPriority,
  isNonUrgentPriorityKey,
  shouldLockNonUrgentPriority,
} from '@/lib/tasks/due-soon-priority-bump';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  ADD_TASK_INBOX_PROJECT_CATEGORY_ID as INBOX_PROJECT_CATEGORY_ID,
  bindOwnerNoteImages,
  createTaskEntity,
  deleteTaskEntity,
  ensureOwnerNoteImagesRemote,
  ensureTaskLocalRow,
  isTaskTerminalStatus,
  loadProjectById,
  markAddTaskTablesDirty,
  mergeProgressCountersIntoExtraDataString,
  parseProgressCounters,
  pushAddTaskSync,
  releaseOwnerRemovedNoteImages,
  stampProgressCountersSinceYmd,
  updateTaskEntity,
  validateProgressCountersForSave,
  type ProgressCounter,
  type TaskPriority,
  type TaskRow,
  type TaskStatus,
} from '@/hooks/tasks/add-task-entity-writes';
import { setAddTaskResult } from '@/lib/tasks/add-task-bridge';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { toast, Alert, toUserMessage } from '@/lib/app-feedback';
import type { ScheduleMeta } from '@/lib/schedule/meta';
import { parseTaskOneLiner } from '@/lib/zhipu-image-parse';
import { formatWriteError } from '@/lib/format-write-error';
import {
  frogAssignedBlocksChildMessage,
  hasFrogAssignment,
} from '@/lib/tasks/frog-assignment';
import { mergeLongTermTaskIntoExtraData } from '@/lib/tasks/long-term-task';
import { preserveFrogAssignFieldsInExtra } from '@/lib/tasks/standalone-todo-assign-sync';
import {
  acceptanceChecklistToLines,
  createEmptyAcceptanceItem,
  linesToAcceptanceChecklist,
  mergeAcceptanceChecklistIntoExtraData,
  type AcceptanceCriterionItem,
} from '@/lib/acceptance-criteria';
import {
  mergeNoteImageUrisIntoExtraData,
  noteImageUrisEqual,
  parseNoteImageUris,
} from '@/lib/memo/note-image-extra';
import {
  mergeRewardPointsIntoExtraData,
  normalizeRewardPoints,
  parseRewardPointsFromExtraData,
} from '@/lib/reward-points';
import {
  DEFAULT_TODO_ICON,
  mergeIconIntoExtraData,
  parseIconFromExtraData,
} from '@/lib/constants/entity-icon-choices';
import {
  extractScheduleLimitFromExtra,
  formatDate,
  parseDateLimitParam,
  parseDefaultScheduleParam,
  projectDefinesSchedule,
  resolveInheritedDefaultSchedule,
} from '@/lib/tasks/schedule-inherit';
import { normalizeRouteParam, type SchedulePickerResult, type PickedScheduleMeta } from '@/lib/tasks/schedule-picker-bridge';
import { setPendingSchedulePlace } from '@/lib/tasks/schedule-place-bridge';
import { isStandaloneTodoTask } from '@/lib/tasks/standalone-todo-task';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import type { TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

type TaskScheduleMeta = PickedScheduleMeta;
const STANDALONE_SCHEDULE_SOURCE = 'add-standalone-todo';

function firstRouteParam(value: string | string[] | undefined): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0].trim();
  return '';
}

function labelToTaskPriority(value?: string): TaskPriority {
  const text = (value ?? '').toLowerCase();
  if (text.includes('不紧急不重要')) return 1;
  if (text.includes('不紧急重要')) return 2;
  if (text.includes('紧急不重要')) return 3;
  if (text.includes('紧急重要')) return 4;
  return 0;
}

function extractDueYmdFromSchedulePick(picked: SchedulePickerResult): string | null {
  if (picked.repeatOption !== '不重复') return null;
  if (picked.mode === 'time' && picked.range) {
    return formatDate(picked.range.end);
  }
  if (picked.date) {
    return formatDate(picked.date);
  }
  return null;
}

function isDueYmdToday(dueYmd: string | null): boolean {
  if (!dueYmd) return false;
  return dueYmd === getLogicalLocalYmd(new Date(), getDayBoundarySync());
}

function parseStandaloneTaskScheduleMeta(extraData: string | null): TaskScheduleMeta | null {
  if (!extraData) return null;
  try {
    const parsed = JSON.parse(extraData) as { schedule?: TaskScheduleMeta };
    return parsed?.schedule ?? null;
  } catch {
    return null;
  }
}

function resolveStandaloneStatusOnSave(
  previous: string,
  intent: 'active' | 'shelved',
): TaskStatus {
  if (intent === 'shelved') return 'shelved';
  if (previous === 'done' || previous === 'cancelled' || previous === 'doing' || previous === 'blocked') {
    return previous as TaskStatus;
  }
  return 'todo';
}

const PAGE_API_KEY = 'add-task';

export type AddTaskScreenModel = Record<string, any>;

export function useAddTaskScreen(): AddTaskScreenModel {

  const { wrapLoad, notifyAncestorsDataChanged } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const params = useLocalSearchParams<{
    source?: string;
    dateLimit?: string;
    defaultSchedule?: string;
    lockSchedule?: string;
    projectId?: string;
    categoryId?: string;
    standalone?: string;
    id?: string;
    /** 复盘建议等入口预填 */
    title?: string;
    note?: string;
    /** 复盘 AI 增强：priority / due_ymd / schedule JSON */
    priority?: string;
    due_ymd?: string;
    schedule?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { tf, fonts } = useTaskFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();
  const titleInputRef = React.useRef<React.ElementRef<typeof TextInput>>(null);

  const [title, setTitle] = React.useState(() => firstRouteParam(params.title).trim());
  const [entityIcon, setEntityIcon] = React.useState(DEFAULT_TODO_ICON);
  const [acceptanceItems, setAcceptanceItems] = React.useState<AcceptanceCriterionItem[]>([
    createEmptyAcceptanceItem(),
  ]);
  const [note, setNote] = React.useState(() => firstRouteParam(params.note).trim());
  const [noteImageUris, setNoteImageUris] = React.useState<string[]>([]);
  const [rewardPointsText, setRewardPointsText] = React.useState('0');
  const [progressCounters, setProgressCounters] = React.useState<ProgressCounter[]>([]);
  const [priority, setPriority] = React.useState<TaskPriorityKey>(() => {
    const raw = Number(firstRouteParam(params.priority));
    if (Number.isFinite(raw) && raw >= 1 && raw <= 4) return taskPriorityToKey(raw);
    return 'not-urgent-not-important';
  });
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isLongTermTask, setIsLongTermTask] = React.useState(false);
  const [projectName, setProjectName] = React.useState<string | null>(null);
  /** 独立待办：正常待办 vs 暂时搁置（时间未定，不可直接完成） */
  const [standaloneIntent, setStandaloneIntent] = React.useState<'active' | 'shelved'>('active');
  const [loadingEdit, setLoadingEdit] = React.useState(false);
  const [aiFillOpen, setAiFillOpen] = React.useState(false);
  const [aiFillText, setAiFillText] = React.useState('');
  const [aiFillBusy, setAiFillBusy] = React.useState(false);
  const [inheritsProjectSchedule, setInheritsProjectSchedule] = React.useState(false);
  const editTaskStatusRef = React.useRef<string>('todo');
  const loadedNoteImageUrisRef = React.useRef<string[]>([]);

  const isStandalone =
    firstRouteParam(params.standalone) === '1' || firstRouteParam(params.standalone).toLowerCase() === 'true';
  const editTaskId = isStandalone ? firstRouteParam(params.id) : '';
  const isEditStandalone = isStandalone && !!editTaskId;
  const titleMaxLength = isStandalone ? ENTITY_TITLE_MAX.standaloneTodo : ENTITY_TITLE_MAX.projectTask;

  const quickProjectId = isStandalone ? '' : firstRouteParam(params.projectId);
  const quickCategoryRaw = firstRouteParam(params.categoryId);
  const quickTaskCategoryId =
    !quickCategoryRaw || quickCategoryRaw === INBOX_PROJECT_CATEGORY_ID ? null : quickCategoryRaw;
  const scheduleSource = isEditStandalone
    ? `edit-standalone-todo-${editTaskId}`
    : isStandalone
      ? STANDALONE_SCHEDULE_SOURCE
      : normalizeRouteParam(params.source as string | string[] | undefined) || 'add-task';
  const lockScheduleFromParam =
    firstRouteParam(params.lockSchedule) === '1' ||
    firstRouteParam(params.lockSchedule).toLowerCase() === 'true';
  const dateLimit = React.useMemo(
    () => parseDateLimitParam(typeof params.dateLimit === 'string' ? params.dateLimit : undefined),
    [params.dateLimit],
  );
  const {
    deadlineText,
    reminderText,
    repeatText,
    scheduleMeta,
    applySchedule,
    clearSchedule,
    openSchedulePicker,
    resolveDueDate,
    setDeadlineText,
    setReminderText,
    setRepeatText,
  } = useComposerSchedule({
    source: scheduleSource,
    dateLimit,
    locked: inheritsProjectSchedule,
    onPicked: (picked) => {
      if (isStandalone && isDueYmdToday(extractDueYmdFromSchedulePick(picked))) {
        setPriority('urgent-important');
      }
    },
  });
  const defaultScheduleApplied = React.useRef(false);

  const lockNonUrgentPriority = React.useMemo(() => {
    const todayYmd = getLogicalLocalYmd(new Date(), getDayBoundarySync());
    const dueYmd = resolveDueDate()?.trim().slice(0, 10) || null;
    return shouldLockNonUrgentPriority(todayYmd, dueYmd);
  }, [resolveDueDate, deadlineText, scheduleMeta]);

  React.useEffect(() => {
    if (!lockNonUrgentPriority || !isNonUrgentPriorityKey(priority)) return;
    const bumped = bumpNonUrgentToUrgentPriority(taskPriorityKeyToNumber(priority));
    if (bumped != null) setPriority(taskPriorityToKey(bumped));
  }, [lockNonUrgentPriority, priority]);

  React.useEffect(() => {
    if (lockScheduleFromParam) setInheritsProjectSchedule(true);
  }, [lockScheduleFromParam]);

  React.useEffect(() => {
    if (defaultScheduleApplied.current || scheduleMeta) return;
    // 复盘 / 深链：schedule JSON 或 due_ymd
    const scheduleRaw = firstRouteParam(params.schedule);
    if (scheduleRaw) {
      try {
        const parsed = JSON.parse(scheduleRaw) as ScheduleMeta;
        if (parsed && typeof parsed === 'object') {
          defaultScheduleApplied.current = true;
          applySchedule(parsed);
          setStandaloneIntent('active');
          return;
        }
      } catch {
        // fall through
      }
    }
    const dueYmd = firstRouteParam(params.due_ymd);
    if (dueYmd && /^\d{4}-\d{2}-\d{2}$/.test(dueYmd)) {
      defaultScheduleApplied.current = true;
      applySchedule({
        mode: 'date',
        allDay: true,
        date: `${dueYmd}T12:00:00`,
        reminderOption: '不提前',
        repeatOption: '不重复',
      });
      setStandaloneIntent('active');
      return;
    }
    const inherited = resolveInheritedDefaultSchedule(
      parseDefaultScheduleParam(typeof params.defaultSchedule === 'string' ? params.defaultSchedule : undefined),
      dateLimit,
    );
    if (!inherited) return;
    defaultScheduleApplied.current = true;
    applySchedule(inherited);
    if (lockScheduleFromParam) setInheritsProjectSchedule(true);
  }, [
    applySchedule,
    dateLimit,
    lockScheduleFromParam,
    params.defaultSchedule,
    params.due_ymd,
    params.schedule,
    scheduleMeta,
  ]);

  React.useEffect(() => {
    if (!quickProjectId || defaultScheduleApplied.current || scheduleMeta) return;
    if (params.defaultSchedule || params.dateLimit) return;

    let cancelled = false;
    (async () => {
      try {
        const project = await loadProjectById(quickProjectId);
        if (!project || cancelled) return;
        setProjectName(project.name?.trim() || null);
        setPriority(taskPriorityToKey(project.priority ?? 0));
        const limit = extractScheduleLimitFromExtra(project.extra_data, project.due_date);
        const inheritsSchedule = projectDefinesSchedule(project.extra_data, project.due_date);
        setInheritsProjectSchedule(inheritsSchedule);
        const extra = project.extra_data ? (JSON.parse(project.extra_data) as { schedule?: TaskScheduleMeta }) : {};
        const projectSchedule = extra.schedule ?? null;
        const inherited = resolveInheritedDefaultSchedule(projectSchedule, limit.start || limit.end ? limit : null);
        if (!inherited || cancelled || defaultScheduleApplied.current) return;
        defaultScheduleApplied.current = true;
        applySchedule(inherited);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applySchedule, params.dateLimit, params.defaultSchedule, quickProjectId, scheduleMeta]);

  const priorityLabel = taskPriorityLabel(priority);

  const applyLoadedStandaloneTask = React.useCallback((task: TaskRow) => {
    setTitle(task.title ?? '');
    setEntityIcon(parseIconFromExtraData(task.extra_data, DEFAULT_TODO_ICON));
    // 独立待办无「长期」开关：统一走备注（description 旧验收文案并入备注兼容）
    const legacyAcceptance = (task.description ?? '').trim();
    const legacyNote = (task.note ?? '').trim();
    setNote(legacyNote || legacyAcceptance);
    const loadedNoteImages = parseNoteImageUris(task.extra_data);
    loadedNoteImageUrisRef.current = loadedNoteImages;
    setNoteImageUris(loadedNoteImages);
    setAcceptanceItems([createEmptyAcceptanceItem()]);
    setRewardPointsText(String(parseRewardPointsFromExtraData(task.extra_data)));
    setProgressCounters(parseProgressCounters(task.extra_data));
    setPriority(taskPriorityToKey(task.priority ?? 0));
    editTaskStatusRef.current = task.status;
    const shelved = task.status === 'shelved';
    setStandaloneIntent(shelved ? 'shelved' : 'active');
    if (shelved) {
      clearSchedule();
      return;
    }
    const loadedSchedule = parseStandaloneTaskScheduleMeta(task.extra_data);
    if (loadedSchedule) {
      applySchedule(loadedSchedule);
      return;
    }
    let reminder = '';
    let repeat = '';
    if (task.extra_data) {
      try {
        const parsed = JSON.parse(task.extra_data) as { reminder?: string; repeat?: string };
        reminder = typeof parsed.reminder === 'string' ? parsed.reminder : '';
        repeat = typeof parsed.repeat === 'string' ? parsed.repeat : '';
      } catch {
        /* ignore */
      }
    }
    applySchedule(null);
    setDeadlineText(task.due_date ? formatDate(task.due_date) : '');
    setReminderText(reminder);
    setRepeatText(repeat);
  }, [applySchedule, clearSchedule, setDeadlineText, setReminderText, setRepeatText]);

  const reloadAddTaskData = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        if (isEditStandalone && editTaskId) {
          setLoadingEdit(true);
          try {
            const task = await ensureTaskLocalRow(editTaskId);
            if (!task || !isStandaloneTodoTask(task)) {
              Alert.alert('待办不存在', '未找到对应待办，可能已被删除。');
              router.back();
              return;
            }
            applyLoadedStandaloneTask(task);
          } catch (error) {
            console.warn('加载待办失败', error);
            Alert.alert('加载失败', '无法读取待办，请稍后重试。');
            router.back();
          } finally {
            setLoadingEdit(false);
          }
        }
        if (quickProjectId) {
          const project = await loadProjectById(quickProjectId);
          setProjectName(project?.name?.trim() || null);
          if (project) setPriority(taskPriorityToKey(project.priority ?? 0));
        } else {
          setProjectName(null);
        }
      }, forceRefresh);
    },
    [applyLoadedStandaloneTask, editTaskId, isEditStandalone, isStandalone, quickProjectId, router, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reloadAddTaskData);

  const handleTitleChange = (text: string) => {
    setTitle(clampTitle(text, titleMaxLength));
  };

  React.useEffect(() => {
    void reloadAddTaskData().catch((e) => console.warn('加载添加任务页数据失败', e));
  }, [reloadAddTaskData]);

  const handleCreateTask = async () => {
    const titleCheck = validateRequiredTitle(title, {
      emptyMessage: isStandalone ? '请先填写待办标题。' : '请输入任务名称后再创建。',
    });
    if (!titleCheck.ok) {
      titleInputRef.current?.focus?.();
      toast.error(isStandalone ? '请输入标题' : '请输入任务名称');
      return;
    }
    const trimmedTitle = titleCheck.title;
    const countersValidation = validateProgressCountersForSave(progressCounters);
    if (!countersValidation.ok) {
      toast.warn(countersValidation.message);
      return;
    }
    const logicalTodayYmd = getLogicalLocalYmd(new Date(), getDayBoundarySync());
    const stampedCounters = stampProgressCountersSinceYmd(
      countersValidation.counters,
      logicalTodayYmd,
      progressCounters,
    );
    if (isStandalone) {
      try {
        setIsSubmitting(true);
        const shelved = standaloneIntent === 'shelved';
        // 表单日期 = 截止日期；指派日由用户手动入格写入，保存时不得互写
        const dueDate = shelved ? null : resolveDueDate();

        let previousExtra: string | null = null;
        if (isEditStandalone && editTaskId) {
          try {
            const prev = await ensureTaskLocalRow(editTaskId);
            previousExtra = prev?.extra_data ?? null;
          } catch {
            /* ignore */
          }
        }

        const extraPayload = mergeIconIntoExtraData(
          mergeRewardPointsIntoExtraData(
            mergeProgressCountersIntoExtraDataString(
              shelved
                ? JSON.stringify({ reminder: '', repeat: '', schedule: null })
                : JSON.stringify({
                    reminder: reminderText || '',
                    repeat: repeatText || '',
                    schedule: scheduleMeta,
                  }),
              stampedCounters,
            ) ?? '{}',
            normalizeRewardPoints(rewardPointsText),
          ),
          entityIcon,
          DEFAULT_TODO_ICON,
        );
        const trimmedNote = note.trim() || null;
        let nextNoteImages = [...noteImageUris];
        if (isEditStandalone) {
          const previousNoteImages = loadedNoteImageUrisRef.current;
          if (nextNoteImages.length > 0) {
            nextNoteImages = await ensureOwnerNoteImagesRemote({
              localUris: nextNoteImages,
              owner: { table: 'tasks', id: editTaskId },
            });
          }
          let nextExtra = mergeAcceptanceChecklistIntoExtraData(extraPayload, []) ?? extraPayload;
          nextExtra = mergeNoteImageUrisIntoExtraData(nextExtra, nextNoteImages) ?? nextExtra;
          nextExtra = preserveFrogAssignFieldsInExtra(nextExtra, previousExtra);
          await updateTaskEntity(editTaskId, {
            title: trimmedTitle,
            description: null,
            note: trimmedNote,
            status: resolveStandaloneStatusOnSave(editTaskStatusRef.current, standaloneIntent),
            priority: labelToTaskPriority(priorityLabel),
            due_date: dueDate,
            extra_data: nextExtra,
          });
          await bindOwnerNoteImages({ table: 'tasks', id: editTaskId }, nextNoteImages);
          await releaseOwnerRemovedNoteImages(previousNoteImages, nextNoteImages);
          loadedNoteImageUrisRef.current = nextNoteImages;
          if (!noteImageUrisEqual(nextNoteImages, noteImageUris)) setNoteImageUris(nextNoteImages);
        } else {
          const id = makeTimestampEntityId('tsk_', 8);
          if (nextNoteImages.length > 0) {
            nextNoteImages = await ensureOwnerNoteImagesRemote({
              localUris: nextNoteImages,
              owner: { table: 'tasks', id },
            });
          }
          let nextExtra = mergeAcceptanceChecklistIntoExtraData(extraPayload, []) ?? extraPayload;
          nextExtra = mergeNoteImageUrisIntoExtraData(nextExtra, nextNoteImages) ?? nextExtra;
          await createTaskEntity({
            id,
            project_id: null,
            category_id: null,
            parent_task_id: null,
            title: trimmedTitle,
            description: null,
            note: trimmedNote,
            status: shelved ? 'shelved' : 'todo',
            priority: labelToTaskPriority(priorityLabel),
            due_date: dueDate,
            extra_data: nextExtra,
          });
          if (nextNoteImages.length > 0) {
            await bindOwnerNoteImages({ table: 'tasks', id }, nextNoteImages);
          }
        }

        try {
          await markAddTaskTablesDirty(['tasks', 'tags', 'tag_links']);
          // 本地已写入；后台推送即可，勿 awaitSync 阻塞返回列表
          void pushAddTaskSync();
        } catch (syncErr) {
          console.warn('待办保存后标记同步失败', syncErr);
        }
        notifyAncestorsDataChanged();
        toast.success(editTaskId ? '已保存' : '已创建');
        router.back();
      } catch (error) {
        console.warn('保存待办失败', error);
        toast.error(formatWriteError(error, '请稍后重试。'));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    if (quickProjectId) {
      try {
        setIsSubmitting(true);
        try {
          const hostProject = await loadProjectById(quickProjectId);
          if (hostProject && hasFrogAssignment(hostProject.extra_data)) {
            toast.warn(frogAssignedBlocksChildMessage('project'));
            return;
          }
        } catch (checkErr) {
          console.warn('检查项目指派状态失败', checkErr);
        }
        const id = makeTimestampEntityId('tsk_', 8);
        const checklist = isLongTermTask ? acceptanceItems : [];
        const description = isLongTermTask
          ? acceptanceChecklistToLines(acceptanceItems) || null
          : null;
        const noteToSave = isLongTermTask ? null : note.trim() || null;
        let nextNoteImages = isLongTermTask ? [] : [...noteImageUris];
        if (nextNoteImages.length > 0) {
          nextNoteImages = await ensureOwnerNoteImagesRemote({
            localUris: nextNoteImages,
            owner: { table: 'tasks', id },
          });
        }
        let extraPayload = mergeIconIntoExtraData(
          mergeRewardPointsIntoExtraData(
            mergeLongTermTaskIntoExtraData(
              mergeProgressCountersIntoExtraDataString(
                JSON.stringify({
                  reminder: reminderText || '',
                  repeat: repeatText || '',
                  schedule: scheduleMeta,
                }),
                stampedCounters,
              ) ?? '{}',
              isLongTermTask,
            ),
            normalizeRewardPoints(rewardPointsText),
          ),
          entityIcon,
          DEFAULT_TODO_ICON,
        );
        extraPayload = mergeAcceptanceChecklistIntoExtraData(extraPayload, checklist) ?? extraPayload;
        extraPayload = mergeNoteImageUrisIntoExtraData(extraPayload, nextNoteImages) ?? extraPayload;
        await createTaskEntity({
          id,
          project_id: quickProjectId,
          category_id: quickTaskCategoryId,
          parent_task_id: null,
          title: trimmedTitle,
          description,
          note: noteToSave,
          status: 'todo',
          priority: taskPriorityKeyToNumber(priority),
          due_date: resolveDueDate(),
          extra_data: extraPayload,
        });
        if (nextNoteImages.length > 0) {
          await bindOwnerNoteImages({ table: 'tasks', id }, nextNoteImages);
        }
        try {
          await markAddTaskTablesDirty(['tasks', 'projects']);
          void pushAddTaskSync();
        } catch (syncErr) {
          console.warn('任务保存后标记同步失败', syncErr);
        }
        notifyAncestorsDataChanged();
        toast.success('已创建');
        router.back();
      } catch (error) {
        console.warn('创建任务失败', error);
        toast.error(formatWriteError(error, '任务未能写入，请稍后重试。'));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    setAddTaskResult({
      source: scheduleSource,
      task: {
        id: makeTimestampEntityId('tsk_', 8),
        title: trimmedTitle,
        done: false,
        deadline: deadlineText,
        deadlineText: deadlineText,
        reminder: reminderText,
        reminderText: reminderText,
        repeat: repeatText,
        repeatText: repeatText,
        note: isLongTermTask ? null : note.trim() || null,
        noteImageUris: isLongTermTask ? [] : noteImageUris,
        acceptanceCriteria: isLongTermTask ? acceptanceChecklistToLines(acceptanceItems) : '',
        schedule: scheduleMeta,
        isLongTermTask,
        icon: entityIcon,
      },
    });
    router.back();
  };

  const topSubtitle = isStandalone
    ? '独立待办 · 不属于项目 · 稍后可升级'
    : projectName
      ? `${projectName} / 新增`
      : inheritsProjectSchedule
        ? '继承项目日程 · 叶子可入格'
        : '项目任务 · 叶子可入格';
  const screenTitle = isEditStandalone ? '编辑待办' : isStandalone ? '新建待办' : '新建任务';
  const formBusy = isSubmitting || loadingEdit;
  const foldCardBg = isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.86)';
  const foldCardBorder = tf.line2;
  const rewardN = Math.round(Number(rewardPointsText) || 0);

  const handleAiFillStandalone = React.useCallback(async () => {
    const text = aiFillText.trim();
    if (!text) {
      toast.info('请先输入一句话');
      return;
    }
    setAiFillBusy(true);
    try {
      const r = await parseTaskOneLiner({
        text,
        todayYmd: getLogicalLocalYmd(new Date(), getDayBoundarySync()),
        tagNames: [],
      });
      if (!r.ok) {
        toast.error(r.error || 'AI 解析失败');
        return;
      }
      const d = r.data;
      setTitle(clampTitle(d.title, titleMaxLength));
      if (d.note) setNote(d.note);
      if (d.priority > 0) setPriority(taskPriorityToKey(d.priority));
      if (d.reward_points != null) setRewardPointsText(String(d.reward_points));
      if (d.schedule) {
        applySchedule(d.schedule as ScheduleMeta);
        setStandaloneIntent('active');
      } else if (d.due_ymd) {
        applySchedule({
          mode: 'date',
          allDay: true,
          date: `${d.due_ymd}T12:00:00`,
          reminderOption: '不提前',
          repeatOption: '不重复',
        });
        setStandaloneIntent('active');
      }
      setAiFillOpen(false);
      setAiFillText('');
      toast.success('已填入，请确认后保存');
    } catch (e) {
      toast.error(toUserMessage(e, 'AI 解析失败'));
    } finally {
      setAiFillBusy(false);
    }
  }, [aiFillText, applySchedule, titleMaxLength]);

  const beginPlaceStandaloneOnSchedule = React.useCallback(() => {
    if (!isEditStandalone || !editTaskId || formBusy) return;
    if (standaloneIntent === 'shelved') {
      Alert.alert('无法入格', '已搁置的待办请先激活后再指派到日程表。');
      return;
    }
    if (isTaskTerminalStatus(editTaskStatusRef.current)) {
      Alert.alert('无法入格', '已完成/已取消的待办不能指派为青蛙。');
      return;
    }
    const trimmed = title.trim();
    if (!trimmed) {
      Alert.alert('无法入格', '请先填写待办名称。');
      return;
    }
    setPendingSchedulePlace({
      kind: 'task',
      id: editTaskId,
      title: trimmed,
      priority: taskPriorityKeyToNumber(priority),
      dueDate: resolveDueDate()?.slice(0, 10) ?? null,
      acceptanceCriteria: isLongTermTask
        ? acceptanceItems
            .map((i) => i.text.trim())
            .filter(Boolean)
            .join('\n')
        : note.trim(),
      rewardPoints: normalizeRewardPoints(rewardPointsText),
      projectId: null,
      projectName: null,
    });
    router.push('/(tabs)/tasks');
  }, [
    acceptanceItems,
    editTaskId,
    formBusy,
    isEditStandalone,
    isLongTermTask,
    note,
    priority,
    resolveDueDate,
    rewardPointsText,
    router,
    standaloneIntent,
    title,
  ]);

  const removeStandaloneTodo = React.useCallback(() => {
    if (!editTaskId || formBusy) return;
    const titleLabel = title.trim() || '该待办';
    Alert.alert('删除待办', `确定删除「${titleLabel}」吗？（若有子任务会一并删除）`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            setIsSubmitting(true);
            await deleteTaskEntity(editTaskId);
            try {
              await markAddTaskTablesDirty(['tasks']);
              void pushAddTaskSync();
            } catch (syncErr) {
              console.warn('待办删除后标记同步失败', syncErr);
            }
            notifyAncestorsDataChanged();
            router.back();
          } catch (error) {
            console.warn('删除待办失败', error);
            toast.error(formatWriteError(error, '待办删除失败，请稍后重试。'));
          } finally {
            setIsSubmitting(false);
          }
        },
      },
    ]);
  }, [editTaskId, formBusy, notifyAncestorsDataChanged, router, title]);


  const footPad = Math.max(insets.bottom, 12);
  const inheritBannerBg = isDark ? 'rgba(232,239,217,0.12)' : 'rgba(232,239,217,0.36)';
  const inheritBannerBorder = isDark ? tf.line2 : '#C8D8B1';
  const scheduleLocked = inheritsProjectSchedule;

  return {
    acceptanceItems,
    aiFillBusy,
    aiFillOpen,
    aiFillText,
    applyLoadedStandaloneTask,
    applySchedule,
    beginPlaceStandaloneOnSchedule,
    clearSchedule,
    colors,
    dateLimit,
    deadlineText,
    defaultScheduleApplied,
    editTaskId,
    editTaskStatusRef,
    entityIcon,
    foldAnimate,
    foldCardBg,
    foldCardBorder,
    fonts,
    footPad,
    formBusy,
    handleAiFillStandalone,
    handleCreateTask,
    handleTitleChange,
    inheritBannerBg,
    inheritBannerBorder,
    inheritsProjectSchedule,
    insets,
    isDark,
    isEditStandalone,
    isLongTermTask,
    isStandalone,
    isSubmitting,
    loadedNoteImageUrisRef,
    loadingEdit,
    lockNonUrgentPriority,
    lockScheduleFromParam,
    note,
    noteImageUris,
    notifyAncestorsDataChanged,
    openSchedulePicker,
    params,
    priority,
    priorityLabel,
    progressCounters,
    projectName,
    quickCategoryRaw,
    quickProjectId,
    quickTaskCategoryId,
    refreshControl,
    reloadAddTaskData,
    reminderText,
    removeStandaloneTodo,
    repeatText,
    resolveDueDate,
    rewardN,
    rewardPointsText,
    router,
    scheduleLocked,
    scheduleMeta,
    scheduleSource,
    screenTitle,
    setAcceptanceItems,
    setAiFillBusy,
    setAiFillOpen,
    setAiFillText,
    setDeadlineText,
    setEntityIcon,
    setInheritsProjectSchedule,
    setIsLongTermTask,
    setIsSubmitting,
    setLoadingEdit,
    setNote,
    setNoteImageUris,
    setPriority,
    setProgressCounters,
    setProjectName,
    setReminderText,
    setRepeatText,
    setRewardPointsText,
    setStandaloneIntent,
    setTitle,
    standaloneIntent,
    tf,
    title,
    titleInputRef,
    titleMaxLength,
    topSubtitle,
    wrapLoad,
  };
}
