/**
 * edit-project 业务 Hook（2.G.2）：表单态/任务树/道路/习惯绑定/保存删除协调。
 * 纯规则见 edit-project-form；落库见 edit-project-persist；无 JSX。
 */
import { extractDueDateFromDeadlineText } from '@/hooks/entity-form/validation';
import { taskPriorityKeyToNumber, taskPriorityToKey, type TaskPriorityKey } from '@/hooks/composer/task-priority';
import { labelsFromPickerResult } from '@/hooks/entity-form';
import {
  bumpNonUrgentToUrgentPriority,
  isNonUrgentPriorityKey,
  shouldLockNonUrgentPriority,
} from '@/lib/tasks/due-soon-priority-bump';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  createEmptyAcceptanceItem,
  type AcceptanceCriterionItem,
} from '@/lib/acceptance-criteria';
import { consumeAddTaskResult } from '@/lib/tasks/add-task-bridge';
import { toast, Alert } from '@/lib/app-feedback';
import { DEFAULT_PROJECT_ICON } from '@/lib/constants/entity-icon-choices';
import { formatWriteError } from '@/lib/format-write-error';
import { addDaysToYmd } from '@/lib/date';
import {
  frogAssignedBlocksChildMessage,
  getFrogAssignedDates,
  hasFrogAssignment,
} from '@/lib/tasks/frog-assignment';
import { loadProjectById, updateTaskEntity } from '@/hooks/tasks/edit-project-entity-writes';
import {
  activityActionLabel,
  buildWeekPlanItems,
  collectLeafTasks,
  countFrogLeaves,
  filterTreeHideCompleted,
  formatActivityWhen,
  formatFrogAssignDayLabel,
  formatHmFromScheduleTime,
  getProjectTreeTaskProgress,
  markDoneInSubtaskTree,
  markDoneInTaskTree,
  normalizeProjectCategoryId,
  parseTaskExtraData,
  type DateLimitYmd,
  type ProjectExtraData,
  type ProjectScheduleMeta,
  type Subtask,
  type SubtaskNode,
} from '@/hooks/tasks/edit-project-form';
import {
  countIncompleteTasksForDelete,
  createTaskFromAddTaskBridge,
  deleteEditProject,
  loadEditProjectCatalogs,
  loadEditProjectDetail,
  refreshProjectActivityEvents,
  reloadEditProjectSubtasks,
  saveEditProject,
  type EditProjectHydrated,
} from '@/hooks/tasks/edit-project-persist';
import { noteImageUrisEqual } from '@/lib/memo/note-image-extra';
import { isProjectEligibleAsFrog } from '@/lib/tasks/project-frog';
import { setPendingSchedulePlace } from '@/lib/tasks/schedule-place-bridge';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import {
  INBOX_PROJECT_CATEGORY_ID,
  isProjectInInboxCategory,
} from '@/lib/repositories/projects/constants';
import {
  filterHabitsForProjectProgressPicker,
  type ProjectProgressHabitBinding,
} from '@/lib/repositories/projects/project-progress-habits';
import type { ProgressCounter } from '@/lib/repositories/progress/progress-counters';
import type {
  ProjectCategoryRow,
  ProjectRow,
  ProjectStatus,
} from '@/lib/repositories/projects/project.types';
import { normalizeRewardPoints } from '@/lib/reward-points';
import {
  dueDateFromScheduleMeta,
  hasDateLimitBounds,
  resolveInheritedDefaultSchedule,
  scheduleMetaHasConcreteDates,
  toYmd,
} from '@/lib/tasks/schedule-inherit';
import { getWeekStartMondayYmd } from '@/lib/schedule/week';
import {
  consumeSchedulePickerResult,
  normalizeRouteParam,
  type SchedulePickerInitPayload,
} from '@/lib/tasks/schedule-picker-bridge';
import type { TaskExecutionEventWithTitle } from '@/lib/repositories/tasks/task-execution-events';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { type ReactElement } from 'react';
import { Platform, type RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_API_KEY = 'edit-project';

export type EditProjectScreenModel = Record<string, any>;

export function useEditProjectScreen(): EditProjectScreenModel {
  const { wrapLoad, notifyAncestorsDataChanged } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; source?: string }>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { tf, fonts } = useTaskFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();

  const projectId = typeof params.id === 'string' ? params.id : '';
  const [title, setTitle] = React.useState('');
  const [entityIcon, setEntityIcon] = React.useState(DEFAULT_PROJECT_ICON);
  const [notes, setNotes] = React.useState('');
  const [noteImageUris, setNoteImageUris] = React.useState<string[]>([]);
  const [acceptanceItems, setAcceptanceItems] = React.useState<AcceptanceCriterionItem[]>([
    createEmptyAcceptanceItem(),
  ]);
  const [deadlineText, setDeadlineText] = React.useState('');
  const [reminderText, setReminderText] = React.useState('');
  const [repeatText, setRepeatText] = React.useState('');
  const [scheduleMeta, setScheduleMeta] = React.useState<ProjectScheduleMeta | null>(null);
  const [projectExtraData, setProjectExtraData] = React.useState<ProjectExtraData>({});
  const [subtasks, setSubtasks] = React.useState<SubtaskNode[]>([]);
  const [taskTree, setTaskTree] = React.useState<TaskTreeNode[]>([]);
  const [aiPlanOpen, setAiPlanOpen] = React.useState(false);
  const [hideCompletedTasks, setHideCompletedTasks] = React.useState(false);
  const [collapsedTaskIds, setCollapsedTaskIds] = React.useState<Record<string, boolean>>({});
  const [persistedTaskIds, setPersistedTaskIds] = React.useState<Set<string>>(new Set());
  const [categories, setCategories] = React.useState<ProjectCategoryRow[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string | null>(null);
  /** 供 readAddTaskResult / saveProject 读取，避免 focus 重载与闭包竞态 */
  const selectedCategoryIdRef = React.useRef<string | null>(null);
  const projectSnapshotRef = React.useRef<ProjectRow | null>(null);
  const categoryTouchedRef = React.useRef(false);
  React.useEffect(() => {
    selectedCategoryIdRef.current = selectedCategoryId;
  }, [selectedCategoryId]);
  const [categoryModalVisible, setCategoryModalVisible] = React.useState(false);
  const [allProjects, setAllProjects] = React.useState<ProjectRow[]>([]);
  const [projectsLoading, setProjectsLoading] = React.useState(true);
  const [prerequisiteProjectIds, setPrerequisiteProjectIds] = React.useState<string[]>([]);
  const [progressHabitBindings, setProgressHabitBindings] = React.useState<
    ProjectProgressHabitBinding[]
  >([]);
  const [progressCounters, setProgressCounters] = React.useState<ProgressCounter[]>([]);
  const [allHabits, setAllHabits] = React.useState<HabitRow[]>([]);
  const [habitContexts, setHabitContexts] = React.useState<{ id: string; name: string }[]>([]);
  const [habitsLoading, setHabitsLoading] = React.useState(true);
  /** 次要栏目默认折叠：依赖/推进/积分/道路；本周与活动另折 */
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [overviewOpen, setOverviewOpen] = React.useState(false);
  const [isLongTermProject, setIsLongTermProject] = React.useState(false);
  const [selectedMonthGoalId, setSelectedMonthGoalId] = React.useState<string | null>(null);
  const [selectedWeekKey, setSelectedWeekKey] = React.useState<string | null>(null);
  const [monthGoals, setMonthGoals] = React.useState<LifeRoadNodeRow[]>([]);
  const [monthGoalsLoading, setMonthGoalsLoading] = React.useState(true);
  const [rewardPointsText, setRewardPointsText] = React.useState('0');
  const [priority, setPriority] = React.useState<TaskPriorityKey>('not-urgent-not-important');
  const [status, setStatus] = React.useState<ProjectStatus>('todo');
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [activityEvents, setActivityEvents] = React.useState<TaskExecutionEventWithTitle[]>([]);

  const scheduleSource =
    normalizeRouteParam(params.source as string | string[] | undefined) || `edit-project-${projectId || 'unknown'}`;
  const addTaskSource = `${scheduleSource}-add-task`;
  const foldCardBg = isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.86)';
  const foldCardBorder = tf.line2;
  const outline = tf.muted;
  const outlineVariant = tf.line;
  const surfaceLow = isDark ? colors.input : '#F1EDE1';
  const surfaceLowest = isDark ? colors.surface : tf.card;
  const primary = tf.pond;
  const logicalTodayYmd = React.useMemo(
    () => getLogicalLocalYmd(new Date(), getDayBoundarySync()),
    [],
  );
  const lockNonUrgentPriority = React.useMemo(() => {
    const dueYmd = dueDateFromScheduleMeta(
      scheduleMeta,
      extractDueDateFromDeadlineText(deadlineText),
    );
    return shouldLockNonUrgentPriority(logicalTodayYmd, dueYmd);
  }, [deadlineText, logicalTodayYmd, scheduleMeta]);
  React.useEffect(() => {
    if (!lockNonUrgentPriority || !isNonUrgentPriorityKey(priority)) return;
    const bumped = bumpNonUrgentToUrgentPriority(taskPriorityKeyToNumber(priority));
    if (bumped != null) setPriority(taskPriorityToKey(bumped));
  }, [lockNonUrgentPriority, priority]);
  const weekStartYmd = React.useMemo(() => getWeekStartMondayYmd(logicalTodayYmd), [logicalTodayYmd]);
  const weekEndYmd = React.useMemo(() => addDaysToYmd(weekStartYmd, 6), [weekStartYmd]);

  const refreshActivityEvents = React.useCallback(async (tree: TaskTreeNode[]) => {
    setActivityEvents(await refreshProjectActivityEvents(tree));
  }, []);

  const readScheduleResult = React.useCallback((): boolean => {
    const picked = consumeSchedulePickerResult(scheduleSource);
    if (!picked) return false;
    const labels = labelsFromPickerResult(picked);
    setDeadlineText(labels.deadlineText);
    setReminderText(labels.reminderText);
    setRepeatText(labels.repeatText);
    setScheduleMeta(labels.scheduleMeta);
    return true;
  }, [scheduleSource]);

  const readAddTaskResult = React.useCallback(async (): Promise<boolean> => {
    const payload = consumeAddTaskResult(addTaskSource);
    if (!payload) return false;
    if (!projectId) return true;
    const task = payload.task as Subtask;
    const result = await createTaskFromAddTaskBridge({
      projectId,
      task,
      priority,
      selectedCategoryId: selectedCategoryIdRef.current,
      snapshotCategoryId: projectSnapshotRef.current?.category_id,
      categoryTouched: categoryTouchedRef.current,
    });
    if (!result.ok) {
      console.warn('添加任务写入失败', result.error);
      toast.error(formatWriteError(result.error, '任务未能写入数据库，请返回重新添加或稍后重试。'));
      return true;
    }
    setPersistedTaskIds((prev) => new Set(prev).add(task.id));
    if (result.taskTree.length > 0) {
      setTaskTree(result.taskTree);
      setSubtasks(result.subtasks);
      setActivityEvents(result.activityEvents);
    } else {
      setSubtasks((prev) => [...prev, { ...task, children: [] }]);
    }
    toast.success('已加入项目');
    return true;
  }, [addTaskSource, priority, projectId]);

  const applyHydrated = React.useCallback((data: EditProjectHydrated) => {
    projectSnapshotRef.current = data.project;
    categoryTouchedRef.current = false;
    setTitle(data.title);
    setEntityIcon(data.entityIcon);
    setSelectedCategoryId(data.selectedCategoryId);
    setStatus(data.status);
    setPriority(data.priority);
    setAcceptanceItems(data.acceptanceItems);
    setNotes(data.notes);
    setNoteImageUris(data.noteImageUris);
    setProjectExtraData(data.projectExtraData);
    setScheduleMeta(data.scheduleMeta);
    setReminderText(data.reminderText);
    setRepeatText(data.repeatText);
    setDeadlineText(data.deadlineText);
    setPrerequisiteProjectIds(data.prerequisiteProjectIds);
    setProgressHabitBindings(data.progressHabitBindings);
    setProgressCounters(data.progressCounters);
    setIsLongTermProject(data.isLongTermProject);
    setSelectedMonthGoalId(data.selectedMonthGoalId);
    setSelectedWeekKey(data.selectedWeekKey);
    setRewardPointsText(data.rewardPointsText);
    setTaskTree(data.taskTree);
    setSubtasks(data.subtasks);
    setPersistedTaskIds(new Set(data.persistedTaskIds));
  }, []);

  const loadProject = React.useCallback(async () => {
    if (!projectId) {
      setLoading(false);
      Alert.alert('参数缺失', '未找到项目 ID。');
      router.back();
      return;
    }
    setLoading(true);
    try {
      const result = await loadEditProjectDetail(projectId);
      if (!result.ok) {
        if (result.reason === 'missing') {
          Alert.alert('项目不存在', '未找到对应项目，可能已被删除。');
        } else {
          console.warn('加载项目详情失败', result.error);
          Alert.alert('加载失败', '无法读取项目详情，请稍后重试。');
        }
        router.back();
        return;
      }
      applyHydrated(result.data);
      setActivityEvents(await refreshProjectActivityEvents(result.data.taskTree));
    } finally {
      setLoading(false);
    }
  }, [applyHydrated, projectId, router]);

  const reloadProjectPage = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        await loadProject();
        setProjectsLoading(true);
        setMonthGoalsLoading(true);
        setHabitsLoading(true);
        const catalogs = await loadEditProjectCatalogs();
        setCategories(catalogs.categories);
        setAllProjects(catalogs.allProjects);
        setMonthGoals(catalogs.monthGoals);
        setHabitContexts(catalogs.habitContexts);
        setAllHabits(catalogs.allHabits);
        setProjectsLoading(false);
        setMonthGoalsLoading(false);
        setHabitsLoading(false);
      }, forceRefresh);
    },
    [loadProject, wrapLoad],
  );

  const progressHabitSections = React.useMemo(() => {
    const selectedIds = progressHabitBindings.map((b) => b.habitId);
    const filtered = filterHabitsForProjectProgressPicker(allHabits, selectedIds);
    const habitsByContext = new Map<string, HabitRow[]>();
    for (const habit of filtered) {
      const list = habitsByContext.get(habit.context) ?? [];
      list.push(habit);
      habitsByContext.set(habit.context, list);
    }
    return habitContexts.map((ctx) => ({
      contextId: ctx.id,
      contextName: ctx.name,
      habits: habitsByContext.get(ctx.id) ?? [],
    }));
  }, [allHabits, habitContexts, progressHabitBindings]);

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reloadProjectPage);

  React.useEffect(() => {
    readScheduleResult();
  }, [readScheduleResult]);

  React.useEffect(() => {
    void readAddTaskResult();
  }, [readAddTaskResult]);

  const reloadSubtasksOnly = React.useCallback(async () => {
    if (!projectId) return;
    const next = await reloadEditProjectSubtasks(projectId);
    if (!next) return;
    setTaskTree(next.taskTree);
    setSubtasks(next.subtasks);
    setPersistedTaskIds(new Set(next.persistedTaskIds));
    setActivityEvents(next.activityEvents);
  }, [projectId]);

  /** 从子任务编辑页返回后刷新项目快照与分类展示，不重置 categoryTouched */
  const reloadProjectSnapshotOnly = React.useCallback(async () => {
    if (!projectId) return;
    try {
      const project = await loadProjectById(projectId);
      if (!project) return;
      projectSnapshotRef.current = project;
      if (!categoryTouchedRef.current) {
        setSelectedCategoryId(normalizeProjectCategoryId(project.category_id));
      }
    } catch (error) {
      console.warn('刷新项目快照失败', error);
    }
  }, [projectId]);

  const reloadProjectPageRef = React.useRef(reloadProjectPage);
  reloadProjectPageRef.current = reloadProjectPage;
  const reloadSubtasksOnlyRef = React.useRef(reloadSubtasksOnly);
  reloadSubtasksOnlyRef.current = reloadSubtasksOnly;
  const reloadProjectSnapshotOnlyRef = React.useRef(reloadProjectSnapshotOnly);
  reloadProjectSnapshotOnlyRef.current = reloadProjectSnapshotOnly;
  const readScheduleResultRef = React.useRef(readScheduleResult);
  readScheduleResultRef.current = readScheduleResult;
  const readAddTaskResultRef = React.useRef(readAddTaskResult);
  readAddTaskResultRef.current = readAddTaskResult;

  React.useEffect(() => {
    categoryTouchedRef.current = false;
    projectSnapshotRef.current = null;
    void reloadProjectPageRef.current();
  }, [projectId]);

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      if (projectId) {
        void import('@/lib/repositories/notifications/notification-inbox').then(({ acknowledgeInboxSources }) =>
          acknowledgeInboxSources({ entity: { kind: 'project', id: projectId } }),
        );
      }
      void (async () => {
        const consumedSchedule = readScheduleResultRef.current();
        const consumedAddTask = await readAddTaskResultRef.current();
        if (cancelled) return;
        if (!consumedSchedule && !consumedAddTask) {
          await reloadProjectSnapshotOnlyRef.current();
          await reloadSubtasksOnlyRef.current();
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [projectId]),
  );

  const selectedCategoryName = React.useMemo(() => {
    if (!selectedCategoryId) return '';
    return categories.find((item) => item.id === selectedCategoryId)?.name ?? '';
  }, [categories, selectedCategoryId]);

  const selectableProjectCategories = React.useMemo(
    () => categories.filter((c) => c.id !== INBOX_PROJECT_CATEGORY_ID),
    [categories]
  );
  const taskDateLimit = React.useMemo<DateLimitYmd | null>(() => {
    if (scheduleMeta?.mode === 'time' && scheduleMeta.range?.start && scheduleMeta.range?.end) {
      const start = toYmd(scheduleMeta.range.start);
      const end = toYmd(scheduleMeta.range.end);
      if (start || end) return { start: start ?? undefined, end: end ?? undefined };
    }
    if (scheduleMeta?.date) {
      const date = toYmd(scheduleMeta.date);
      if (date) return { start: date, end: date };
    }
    const end = extractDueDateFromDeadlineText(deadlineText);
    if (end) return { end };
    return null;
  }, [deadlineText, scheduleMeta]);

  const inheritedTaskSchedule = React.useMemo(
    () => resolveInheritedDefaultSchedule(scheduleMeta, taskDateLimit),
    [scheduleMeta, taskDateLimit],
  );

  const openEditTask = React.useCallback(
    (taskId: string) => {
      if (!taskId) return;
      if (!persistedTaskIds.has(taskId)) {
        Alert.alert('暂不可打开', '该任务尚未保存到数据库，请先保存项目后再查看详情。');
        return;
      }
      router.push({ pathname: '/task/[id]', params: { id: taskId } });
    },
    [persistedTaskIds, router],
  );

  const progress = React.useMemo(() => getProjectTreeTaskProgress(taskTree), [taskTree]);
  const frogLeafCount = React.useMemo(
    () => countFrogLeaves(taskTree, logicalTodayYmd),
    [logicalTodayYmd, taskTree],
  );
  const displayTaskTree = React.useMemo(
    () => (hideCompletedTasks ? filterTreeHideCompleted(taskTree) : taskTree),
    [hideCompletedTasks, taskTree],
  );
  const weekPlanItems = React.useMemo(
    () => buildWeekPlanItems(taskTree, weekStartYmd, weekEndYmd, logicalTodayYmd),
    [logicalTodayYmd, taskTree, weekEndYmd, weekStartYmd],
  );
  const activityFeed = React.useMemo(() => {
    type FeedRow = { key: string; title: string; detail: string; when: string; tone: 'frog' | 'amber' };
    const rows: FeedRow[] = [];
    for (const leaf of collectLeafTasks(taskTree)) {
      const frogDates = getFrogAssignedDates(leaf.extra_data).filter(
        (d) => d >= weekStartYmd && d <= weekEndYmd,
      );
      if (frogDates.length === 0) continue;
      const ymd = frogDates[frogDates.length - 1]!;
      const extra = parseTaskExtraData(leaf.extra_data);
      const schedule =
        extra.schedule && typeof extra.schedule === 'object' && !Array.isArray(extra.schedule)
          ? (extra.schedule as ProjectScheduleMeta)
          : null;
      const time = schedule?.hasExactTime ? formatHmFromScheduleTime(schedule.startTime) : '';
      const day = formatFrogAssignDayLabel(ymd, logicalTodayYmd);
      rows.push({
        key: `frog-${leaf.id}-${ymd}`,
        title: leaf.title.trim() || '未命名任务',
        detail: ` 指派为青蛙 · ${day}${time ? ` ${time}` : ''}`,
        when: formatActivityWhen(`${ymd} 12:00:00`, logicalTodayYmd),
        tone: 'frog',
      });
    }
    for (const ev of activityEvents) {
      const name = ev.task_title?.trim() || '任务';
      const action = activityActionLabel(ev.action);
      const progressHint =
        ev.action === 'completed' && progress.total > 0
          ? ` · ${progress.done} / ${progress.total}`
          : '';
      rows.push({
        key: ev.id,
        title: name,
        detail: ` ${action}${progressHint}`,
        when: formatActivityWhen(ev.created_at, logicalTodayYmd),
        tone: ev.action === 'completed' ? 'frog' : 'amber',
      });
    }
    return rows.slice(0, 4);
  }, [activityEvents, logicalTodayYmd, progress.done, progress.total, taskTree, weekEndYmd, weekStartYmd]);
  const rewardN = Math.round(Number(rewardPointsText) || 0);
  const hasChildTasks = progress.total > 0;
  const projectFrogAssigned = hasFrogAssignment(JSON.stringify(projectExtraData));

  const toggleTaskCollapse = React.useCallback((taskId: string) => {
    setCollapsedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  }, []);

  const toggleTaskDone = React.useCallback(
    async (task: TaskRow) => {
      const nextDone = !(task.status === 'done' || task.status === 'cancelled');
      try {
        await updateTaskEntity(task.id, {
          status: nextDone ? 'done' : 'todo',
          completed_at: nextDone ? new Date().toISOString() : null,
        });
        setTaskTree((prev) => markDoneInTaskTree(prev, task.id, nextDone));
        setSubtasks((prev) => markDoneInSubtaskTree(prev, task.id, nextDone));
      } catch (error) {
        console.warn('切换任务完成状态失败', error);
        toast.error('无法更新任务状态');
      }
    },
    [],
  );

  const openSchedulePicker = React.useCallback(() => {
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
      },
    });
  }, [router, scheduleMeta, scheduleSource]);

  const handleStatusChipPress = React.useCallback(
    (next: Exclude<ProjectStatus, 'done'>) => {
      if (loading || saving) return;
      setStatus(next);
    },
    [loading, saving],
  );

  const saveProject = React.useCallback(async () => {
    if (!projectId || saving) return;
    setSaving(true);
    try {
      const result = await saveEditProject({
        projectId,
        title,
        entityIcon,
        notes,
        noteImageUris,
        acceptanceItems,
        deadlineText,
        scheduleMeta,
        projectExtraData,
        subtasks,
        prerequisiteProjectIds,
        progressHabitBindings,
        progressCounters,
        isLongTermProject,
        selectedMonthGoalId,
        selectedWeekKey,
        rewardPointsText,
        priority,
        status,
        logicalTodayYmd,
        categoryTouched: categoryTouchedRef.current,
        selectedCategoryId: selectedCategoryIdRef.current,
        snapshotCategoryId: projectSnapshotRef.current?.category_id,
        snapshotStatus: projectSnapshotRef.current?.status,
        allProjects,
      });
      if (!result.ok) {
        if (result.stage === 'validate') {
          if (result.message?.includes('推进') || result.message?.includes('计数')) {
            toast.warn(result.message);
          } else {
            Alert.alert('无法保存项目', result.message || '请检查后再保存。');
          }
        } else {
          console.warn('保存项目失败', result.error);
          toast.error(formatWriteError(result.error, '保存失败，请稍后重试'));
        }
        return;
      }
      if (!noteImageUrisEqual(result.nextNoteImages, noteImageUris)) {
        setNoteImageUris(result.nextNoteImages);
      }
      setProjectExtraData(result.nextExtraData);
      notifyAncestorsDataChanged();
      if (result.syncFailed) toast.warn('已保存 · 同步失败，仅本机生效');
      else toast.success('已保存');
      try {
        if (Platform.OS !== 'web' && router.canGoBack()) router.back();
        else if (Platform.OS !== 'web') router.replace('/(tabs)/tasks');
        else router.back();
      } catch (e) {
        console.warn('离开编辑页失败（数据已保存）', e);
        try {
          router.replace('/(tabs)/tasks');
        } catch (e2) {
          console.warn('备用跳转失败', e2);
        }
      }
    } finally {
      setSaving(false);
    }
  }, [
    allProjects,
    progressHabitBindings,
    progressCounters,
    deadlineText,
    entityIcon,
    isLongTermProject,
    acceptanceItems,
    notes,
    noteImageUris,
    prerequisiteProjectIds,
    priority,
    status,
    logicalTodayYmd,
    projectExtraData,
    projectId,
    rewardPointsText,
    notifyAncestorsDataChanged,
    router,
    saving,
    scheduleMeta,
    selectedMonthGoalId,
    selectedWeekKey,
    subtasks,
    title,
  ]);

  const removeProject = React.useCallback(() => {
    if (!projectId || saving || loading) return;

    const deleteProjectAndLeave = async () => {
      try {
        setSaving(true);
        const result = await deleteEditProject(projectId);
        notifyAncestorsDataChanged();
        if (!result.ok) {
          console.warn('删除项目失败', result.error);
          toast.error(formatWriteError(result.error, '项目删除失败，请稍后重试。'));
          return;
        }
        toast.success('已删除');
        router.back();
      } finally {
        setSaving(false);
      }
    };

    (async () => {
      try {
        const incomplete = await countIncompleteTasksForDelete(projectId);
        const message =
          incomplete > 0
            ? `该项目下有 ${incomplete} 个未完成任务/子任务。\n\n确认删除该项目，并连同其所有任务一起删除吗？（删除后在同步或恢复功能前无法找回）`
            : '删除后在同步或恢复功能前无法找回，确认删除吗？';

        Alert.alert('删除项目', message, [
          { text: '取消', style: 'cancel' },
          {
            text: '删除',
            style: 'destructive',
            onPress: () => void deleteProjectAndLeave(),
          },
        ]);
      } catch (error) {
        console.warn('统计项目任务失败', error);
        Alert.alert('删除项目', '删除后在同步或恢复功能前无法找回，确认删除吗？', [
          { text: '取消', style: 'cancel' },
          {
            text: '删除',
            style: 'destructive',
            onPress: () => void deleteProjectAndLeave(),
          },
        ]);
      }
    })();
  }, [loading, notifyAncestorsDataChanged, projectId, router, saving]);

  const footPad = Math.max(insets.bottom, 12);
  const formBusy = saving || loading;
  const headerSub = [
    selectedCategoryName || '未分类',
    frogLeafCount > 0 ? `${frogLeafCount} 只青蛙` : null,
    deadlineText ? deadlineText.split(/\s/)[0] : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const prereqLabels = prerequisiteProjectIds
    .map((id) => allProjects.find((p) => p.id === id)?.name)
    .filter(Boolean) as string[];

  const moreSummary = React.useMemo(() => {
    const bits: string[] = [];
    if (prerequisiteProjectIds.length > 0) bits.push(`依赖 ${prerequisiteProjectIds.length}`);
    const progressN = progressHabitBindings.length + progressCounters.length;
    if (progressN > 0) bits.push(`推进 ${progressN}`);
    if (rewardN > 0) bits.push(`+${rewardN}`);
    return bits.length > 0 ? bits.join(' · ') : '依赖 / 推进 / 积分';
  }, [
    prerequisiteProjectIds.length,
    progressCounters.length,
    progressHabitBindings.length,
    rewardN,
  ]);

  const overviewSummary = React.useMemo(() => {
    const bits: string[] = [];
    if (weekPlanItems.length > 0) bits.push(`本周 ${weekPlanItems.length}`);
    if (activityFeed.length > 0) bits.push(`动态 ${activityFeed.length}`);
    return bits.length > 0 ? bits.join(' · ') : '本周安排与项目活动';
  }, [activityFeed.length, weekPlanItems.length]);

  const beginPlaceProjectOnSchedule = React.useCallback(() => {
    const snap = projectSnapshotRef.current;
    if (!projectId || !snap) return;
    if (isProjectInInboxCategory(selectedCategoryId ?? snap.category_id)) {
      Alert.alert('无法入格', '收集箱中的项目请先移到正式分类后再指派。');
      return;
    }
    if (
      snap.status !== 'todo' &&
      snap.status !== 'doing' &&
      snap.status !== 'blocked' &&
      (snap.status as string) !== 'active'
    ) {
      Alert.alert('无法入格', '仅待办/进行中/受阻的项目可指派为青蛙。');
      return;
    }
    if (hasChildTasks) {
      Alert.alert('无法直接入格', '该项目已有任务，请打开叶子任务详情后点「放入日程」。');
      return;
    }
    if (!isProjectEligibleAsFrog(snap, progress.total, false)) {
      Alert.alert('无法入格', '该项目当前不可指派为青蛙。');
      return;
    }
    const acceptance = isLongTermProject
      ? acceptanceItems
          .map((i) => i.text.trim())
          .filter(Boolean)
          .join('\n')
      : notes.trim();
    setPendingSchedulePlace({
      kind: 'project',
      id: projectId,
      title: title.trim() || snap.name || '未命名项目',
      priority: taskPriorityKeyToNumber(priority),
      dueDate: snap.due_date?.slice(0, 10) ?? null,
      acceptanceCriteria: acceptance,
      rewardPoints: normalizeRewardPoints(rewardPointsText),
      projectId,
      projectName: title.trim() || snap.name,
    });
    router.push('/(tabs)/tasks');
  }, [
    acceptanceItems,
    hasChildTasks,
    isLongTermProject,
    notes,
    priority,
    progress.total,
    projectId,
    rewardPointsText,
    router,
    selectedCategoryId,
    title,
  ]);

  const openAddTask = () => {
    if (projectFrogAssigned) {
      toast.warn(frogAssignedBlocksChildMessage('project'));
      return;
    }
    router.push({
      pathname: '/add-task',
      params: {
        source: addTaskSource,
        dateLimit: taskDateLimit ? JSON.stringify(taskDateLimit) : '',
        defaultSchedule: inheritedTaskSchedule ? JSON.stringify(inheritedTaskSchedule) : '',
        lockSchedule:
          scheduleMetaHasConcreteDates(scheduleMeta) || hasDateLimitBounds(taskDateLimit ?? {})
            ? '1'
            : '',
      },
    });
  };

  const openAiPlan = () => {
    if (projectFrogAssigned) {
      toast.warn(frogAssignedBlocksChildMessage('project'));
      return;
    }
    setAiPlanOpen(true);
  };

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
    headerSub,
    footPad,
    foldCardBg,
    foldCardBorder,
    outline,
    outlineVariant,
    surfaceLow,
    surfaceLowest,
    primary,
    entityIcon,
    setEntityIcon,
    title,
    setTitle,
    priority,
    setPriority,
    prereqLabels,
    progress,
    status,
    handleStatusChipPress,
    frogLeafCount,
    rewardN,
    hasChildTasks,
    beginPlaceProjectOnSchedule,
    deadlineText,
    reminderText,
    repeatText,
    openSchedulePicker,
    selectedCategoryName,
    setCategoryModalVisible,
    categoryModalVisible,
    isLongTermProject,
    setIsLongTermProject,
    acceptanceItems,
    setAcceptanceItems,
    notes,
    setNotes,
    noteImageUris,
    setNoteImageUris,
    lockNonUrgentPriority,
    hideCompletedTasks,
    setHideCompletedTasks,
    displayTaskTree,
    taskTree,
    logicalTodayYmd,
    collapsedTaskIds,
    formatFrogAssignDayLabel,
    toggleTaskCollapse,
    toggleTaskDone,
    openEditTask,
    openAddTask,
    openAiPlan,
    projectFrogAssigned,
    projectId,
    selectedMonthGoalId,
    selectedWeekKey,
    monthGoals,
    monthGoalsLoading,
    setSelectedMonthGoalId,
    setSelectedWeekKey,
    moreOpen,
    setMoreOpen,
    moreSummary,
    prerequisiteProjectIds,
    setPrerequisiteProjectIds,
    allProjects,
    projectsLoading,
    progressHabitBindings,
    setProgressHabitBindings,
    progressHabitSections,
    habitsLoading,
    progressCounters,
    setProgressCounters,
    rewardPointsText,
    setRewardPointsText,
    overviewOpen,
    setOverviewOpen,
    overviewSummary,
    weekPlanItems,
    activityFeed,
    removeProject,
    saveProject,
    selectableProjectCategories,
    selectedCategoryId,
    setSelectedCategoryId,
    categoryTouchedRef,
    aiPlanOpen,
    setAiPlanOpen,
    reloadSubtasksOnly,
    router,
  };
}
