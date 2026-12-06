/**
 * useAddProjectScreen（2.G.8）：无 JSX。
 * 新建项目 — 对齐设计稿 shot 17
 * 名称校验抖动 · 依赖不合法 toast · FoldRiseIn 入场 · 创建成功
 */
import {
  taskPriorityKeyToNumber,
  taskPriorityToKey,
  type TaskPriorityKey,
} from '@/hooks/composer/task-priority';
import {
  clampTitle,
  ENTITY_TITLE_MAX,
  extractDueDateFromDeadlineText,
  useComposerSchedule,
  validateRequiredTitle,
} from '@/hooks/entity-form';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { mergeLifeWeekKeyIntoExtraData } from '@/lib/life-road/project-road-link';
import {
  resolveWeekSlotByKey,
  weekSlotToScheduleSeed,
} from '@/lib/life-road/life-road-weeks';
import { bumpNonUrgentToUrgentPriority, isNonUrgentPriorityKey, shouldLockNonUrgentPriority } from '@/lib/tasks/due-soon-priority-bump';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/lib/tasks/tasks-logical-day';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { acceptanceChecklistToLines, createEmptyAcceptanceItem, linesToAcceptanceChecklist, mergeAcceptanceChecklistIntoExtraData, type AcceptanceCriterionItem } from '@/lib/acceptance-criteria';
import { toast } from '@/lib/app-feedback';
import { DEFAULT_PROJECT_ICON, mergeIconIntoExtraData } from '@/lib/constants/entity-icon-choices';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { mergeLongTermProjectIntoExtraData } from '@/lib/tasks/long-term-task';
import { mergeNoteImageUrisIntoExtraData } from '@/lib/memo/note-image-extra';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import { INBOX_PROJECT_CATEGORY_ID, INBOX_PROJECT_CATEGORY_NAME } from '@/lib/repositories/projects/constants';
import { filterHabitsForProjectProgressPicker, mergeProgressHabitBindingsIntoExtraData, stampProgressHabitBindingsSinceYmd, validateProgressHabitBindingsForSave, type ProjectProgressHabitBinding } from '@/lib/repositories/projects/project-progress-habits';
import { mergeProgressCountersIntoExtraData, stampProgressCountersSinceYmd, validateProgressCountersForSave, type ProgressCounter } from '@/lib/repositories/progress/progress-counters';
import { mergePrerequisiteIdsIntoExtraData, validatePrerequisiteSelection } from '@/lib/repositories/projects/project-prerequisites';
import { ensureProjectScheduleMetaForSave } from '@/lib/repositories/projects/project-schedule-save';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import { mergeRewardPointsIntoExtraData, normalizeRewardPoints } from '@/lib/reward-points';
import { dueDateFromScheduleMeta } from '@/lib/tasks/schedule-inherit';
import { normalizeRouteParam } from '@/lib/tasks/schedule-picker-bridge';
import { addProjectEntity, addProjectNameDuplicate, addTaskEntity, bindOwnerNoteImages, ensureOwnerNoteImagesRemote, loadHabitContexts, loadHabits, loadMonthGoals, loadProjectCategories, loadProjects } from '@/hooks/tasks/add-project-entity-writes';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

function buildProjectId() {
  return makeTimestampEntityId('p_', 8);
}
function buildTaskId() {
  return makeTimestampEntityId('tsk_', 8);
}
function formatPriorityShort(priority: number): string {
  if (priority >= 4) return 'P1';
  if (priority === 3) return 'P2';
  if (priority === 2) return 'P3';
  if (priority === 1) return 'P4';
  return '';
}
type InitialTaskDraft = {
  id: string;
  title: string;
};
function ensureInboxCategory(rows: ProjectCategoryRow[]): ProjectCategoryRow[] {
  const now = new Date().toISOString();
  const inbox: ProjectCategoryRow = {
    id: INBOX_PROJECT_CATEGORY_ID,
    name: INBOX_PROJECT_CATEGORY_NAME,
    sort_order: 0,
    created_at: now,
    updated_at: now,
    sync_status: 'synced',
    extra_data: null
  };
  const withoutInbox = rows.filter(row => row.id !== INBOX_PROJECT_CATEGORY_ID);
  const existing = rows.find(row => row.id === INBOX_PROJECT_CATEGORY_ID);
  if (!existing) return [inbox, ...withoutInbox];
  return [{
    ...existing,
    name: INBOX_PROJECT_CATEGORY_NAME
  }, ...withoutInbox];
}
const PAGE_API_KEY = 'add-project';

export type AddProjectScreenModel = Record<string, any>;

export function useAddProjectScreen(): AddProjectScreenModel {
const {
  wrapLoad,
  notifyAncestorsDataChanged
} = usePageApiSync(PAGE_API_KEY);
const router = useRouter();
const params = useLocalSearchParams<{
  source?: string;
  categoryId?: string | string[];
  /** 复盘建议等入口预填项目名 */
  title?: string;
  /** 从月编辑页「按周新建项目」预填归属 */
  life_month_goal_id?: string | string[];
  life_week_key?: string | string[];
  /** 挂到具体周目标条目 */
  life_week_goal_id?: string | string[];
  /** @deprecated 旧验收叶子预填，忽略 */
  life_acceptance_id?: string | string[];
}>();
const insets = useSafeAreaInsets();
const {
  colors,
  isDark
} = useAppTheme();
const {
  tf,
  fonts
} = useTaskFoldTheme();
const {
  animate: foldAnimate
} = useFoldMotionGate();
const prefillTitle = typeof params.title === 'string' ? params.title.trim() : Array.isArray(params.title) ? (params.title[0] ?? '').trim() : '';
const [title, setTitle] = React.useState(prefillTitle);
const [entityIcon, setEntityIcon] = React.useState(DEFAULT_PROJECT_ICON);
const [notes, setNotes] = React.useState('');
const [noteImageUris, setNoteImageUris] = React.useState<string[]>([]);
const [acceptanceItems, setAcceptanceItems] = React.useState<AcceptanceCriterionItem[]>([createEmptyAcceptanceItem()]);
const [categories, setCategories] = React.useState<ProjectCategoryRow[]>([]);
const [selectedCategoryId, setSelectedCategoryId] = React.useState<string | null>(null);
const [categoryModalVisible, setCategoryModalVisible] = React.useState(false);
const [creating, setCreating] = React.useState(false);
const [allProjects, setAllProjects] = React.useState<ProjectRow[]>([]);
const [projectsLoading, setProjectsLoading] = React.useState(true);
const [prerequisiteProjectIds, setPrerequisiteProjectIds] = React.useState<string[]>([]);
const [progressHabitBindings, setProgressHabitBindings] = React.useState<ProjectProgressHabitBinding[]>([]);
const [progressCounters, setProgressCounters] = React.useState<ProgressCounter[]>([]);
const [allHabits, setAllHabits] = React.useState<HabitRow[]>([]);
const [habitContexts, setHabitContexts] = React.useState<{
  id: string;
  name: string;
}[]>([]);
const [habitsLoading, setHabitsLoading] = React.useState(true);
const [isLongTermProject, setIsLongTermProject] = React.useState(false);
const routeMonthGoalId = React.useMemo(() => {
  const raw = params.life_month_goal_id;
  const s = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : '';
  return (s ?? '').trim() || null;
}, [params.life_month_goal_id]);
const routeWeekKey = React.useMemo(() => {
  const raw = params.life_week_key;
  const s = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : '';
  return (s ?? '').trim() || null;
}, [params.life_week_key]);
const routeWeekGoalId = React.useMemo(() => {
  const raw = params.life_week_goal_id;
  const s = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : '';
  return (s ?? '').trim() || null;
}, [params.life_week_goal_id]);
const [selectedMonthGoalId, setSelectedMonthGoalId] = React.useState<string | null>(routeMonthGoalId);
const [selectedWeekKey, setSelectedWeekKey] = React.useState<string | null>(routeWeekKey);
const [selectedWeekGoalId, setSelectedWeekGoalId] = React.useState<string | null>(routeWeekGoalId);
const [monthGoals, setMonthGoals] = React.useState<LifeRoadNodeRow[]>([]);
const [monthGoalsLoading, setMonthGoalsLoading] = React.useState(true);
const monthGoalPrefillBanner = React.useMemo(() => {
  if (!routeMonthGoalId) return null;
  const g = monthGoals.find(n => n.id === routeMonthGoalId);
  if (!g) return '已从道路创建，归属已预填';
  const m = g.month != null ? `${g.month} 月` : '月目标';
  return routeWeekKey ? `已从「${m} · 周 ${routeWeekKey}」创建，归属已预填` : `已从「${m}」创建，归属已预填`;
}, [monthGoals, routeMonthGoalId, routeWeekKey]);
const [rewardPointsText, setRewardPointsText] = React.useState('20');
const [priority, setPriority] = React.useState<TaskPriorityKey>('urgent-not-important');
const [initialTasks, setInitialTasks] = React.useState<InitialTaskDraft[]>([]);
const [draftInitialTitle, setDraftInitialTitle] = React.useState('');
const [addingInitialTask, setAddingInitialTask] = React.useState(false);
const appliedRouteCategoryRef = React.useRef(false);
const titleShake = React.useRef(new Animated.Value(0)).current;
const titleInputRef = React.useRef<React.ElementRef<typeof TextInput>>(null);
const draftInitialInputRef = React.useRef<React.ElementRef<typeof TextInput>>(null);
const routeCategoryId = React.useMemo(() => {
  const raw = params.categoryId;
  const s = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : '';
  const t = (s ?? '').trim();
  if (!t || t === 'all') return null;
  return t;
}, [params.categoryId]);
const scheduleSource = normalizeRouteParam(params.source as string | string[] | undefined) || 'add-project';
const {
  deadlineText,
  reminderText,
  repeatText,
  scheduleMeta,
  applySchedule,
  openSchedulePicker
} = useComposerSchedule({
  source: scheduleSource
});
const weekScheduleSeededRef = React.useRef(false);
React.useEffect(() => {
  if (weekScheduleSeededRef.current || !routeWeekKey) return;
  const slot = resolveWeekSlotByKey(routeWeekKey);
  if (!slot) return;
  weekScheduleSeededRef.current = true;
  applySchedule(weekSlotToScheduleSeed(slot));
}, [applySchedule, routeWeekKey]);
const foldCardBg = isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.86)';
const foldCardBorder = tf.line2;
const logicalTodayYmd = React.useMemo(() => getLogicalLocalYmd(new Date(), getDayBoundarySync()), []);
const lockNonUrgentPriority = React.useMemo(() => {
  const dueYmd = dueDateFromScheduleMeta(scheduleMeta, extractDueDateFromDeadlineText(deadlineText));
  return shouldLockNonUrgentPriority(logicalTodayYmd, dueYmd);
}, [deadlineText, logicalTodayYmd, scheduleMeta]);
React.useEffect(() => {
  if (!lockNonUrgentPriority || !isNonUrgentPriorityKey(priority)) return;
  const bumped = bumpNonUrgentToUrgentPriority(taskPriorityKeyToNumber(priority));
  if (bumped != null) setPriority(taskPriorityToKey(bumped));
}, [lockNonUrgentPriority, priority]);
const reload = React.useCallback(async (forceRefresh = false) => {
  await wrapLoad(async () => {
    try {
      const rows = await loadProjectCategories();
      setCategories(ensureInboxCategory(rows));
    } catch (error) {
      console.warn('加载项目分类失败', error);
      setCategories(ensureInboxCategory([]));
    }
    setProjectsLoading(true);
    try {
      const projectRows = await loadProjects();
      setAllProjects(projectRows);
    } catch (error) {
      console.warn('加载项目列表失败', error);
      setAllProjects([]);
    } finally {
      setProjectsLoading(false);
    }
    setMonthGoalsLoading(true);
    try {
      setMonthGoals(await loadMonthGoals());
    } catch (error) {
      console.warn('加载月目标失败', error);
      setMonthGoals([]);
    } finally {
      setMonthGoalsLoading(false);
    }
    setHabitsLoading(true);
    try {
      const [contexts, habits] = await Promise.all([loadHabitContexts(), loadHabits()]);
      setHabitContexts(contexts.map(c => ({
        id: c.id,
        name: c.name
      })));
      setAllHabits(habits);
    } catch (error) {
      console.warn('加载小习惯列表失败', error);
      setHabitContexts([]);
      setAllHabits([]);
    } finally {
      setHabitsLoading(false);
    }
  }, forceRefresh);
}, [wrapLoad]);
const progressHabitSections = React.useMemo(() => {
  const selectedIds = progressHabitBindings.map(b => b.habitId);
  const filtered = filterHabitsForProjectProgressPicker(allHabits, selectedIds);
  const habitsByContext = new Map<string, HabitRow[]>();
  for (const habit of filtered) {
    const list = habitsByContext.get(habit.context) ?? [];
    list.push(habit);
    habitsByContext.set(habit.context, list);
  }
  return habitContexts.map(ctx => ({
    contextId: ctx.id,
    contextName: ctx.name,
    habits: habitsByContext.get(ctx.id) ?? []
  }));
}, [allHabits, habitContexts, progressHabitBindings]);
const {
  refreshControl
} = usePagePullRefresh(PAGE_API_KEY, reload);
React.useEffect(() => {
  void reload();
}, [reload]);
const selectableProjectCategories = React.useMemo(() => categories.filter(c => c.id !== INBOX_PROJECT_CATEGORY_ID), [categories]);
React.useEffect(() => {
  if (categories.length === 0 || appliedRouteCategoryRef.current) return;
  appliedRouteCategoryRef.current = true;
  if (routeCategoryId && routeCategoryId !== INBOX_PROJECT_CATEGORY_ID && categories.some(c => c.id === routeCategoryId)) {
    setSelectedCategoryId(routeCategoryId);
    return;
  }
  const firstNonInbox = categories.find(c => c.id !== INBOX_PROJECT_CATEGORY_ID);
  setSelectedCategoryId(firstNonInbox?.id ?? null);
}, [categories, routeCategoryId]);
const playTitleShake = React.useCallback(() => {
  titleShake.setValue(0);
  Animated.sequence([Animated.timing(titleShake, {
    toValue: 1,
    duration: 50,
    useNativeDriver: true
  }), Animated.timing(titleShake, {
    toValue: -1,
    duration: 50,
    useNativeDriver: true
  }), Animated.timing(titleShake, {
    toValue: 1,
    duration: 50,
    useNativeDriver: true
  }), Animated.timing(titleShake, {
    toValue: 0,
    duration: 50,
    useNativeDriver: true
  })]).start();
  titleInputRef.current?.focus?.();
}, [titleShake]);
const onToggleLongTerm = React.useCallback((next: boolean) => {
  if (next) {
    setAcceptanceItems(prev => {
      const hasText = prev.some(i => i.text.trim());
      if (hasText) return prev;
      const fromNote = linesToAcceptanceChecklist(notes);
      return fromNote.length > 0 ? fromNote : [createEmptyAcceptanceItem()];
    });
    setNotes('');
    setNoteImageUris([]);
  } else {
    setNotes(prev => prev.trim() || acceptanceChecklistToLines(acceptanceItems));
    setAcceptanceItems([createEmptyAcceptanceItem()]);
  }
  setIsLongTermProject(next);
}, [acceptanceItems, notes]);
const createProjectRecord = React.useCallback(async () => {
  const titleCheck = validateRequiredTitle(title, {
    emptyMessage: '请输入项目名称后再创建。'
  });
  if (!titleCheck.ok) {
    toast.warn(titleCheck.message);
    playTitleShake();
    return;
  }
  const trimmedTitle = titleCheck.title;
  const hasDuplicateName = await addProjectNameDuplicate(trimmedTitle);
  if (hasDuplicateName) {
    toast.warn('项目名称不能重复，请更换后重试');
    playTitleShake();
    return;
  }
  if (creating) return;
  const prereqValidation = validatePrerequisiteSelection(null, prerequisiteProjectIds, allProjects);
  if (!prereqValidation.ok) {
    toast.warn(prereqValidation.message);
    return;
  }
  const progressValidation = validateProgressHabitBindingsForSave(progressHabitBindings);
  if (!progressValidation.ok) {
    toast.warn(progressValidation.message);
    return;
  }
  const stampedProgressBindings = stampProgressHabitBindingsSinceYmd(progressValidation.bindings, logicalTodayYmd, progressHabitBindings);
  const countersValidation = validateProgressCountersForSave(progressCounters);
  if (!countersValidation.ok) {
    toast.warn(countersValidation.message);
    return;
  }
  const stampedCounters = stampProgressCountersSinceYmd(countersValidation.counters, logicalTodayYmd, progressCounters);
  setCreating(true);
  try {
    const projectId = buildProjectId();
    const scheduleToSave = ensureProjectScheduleMetaForSave(scheduleMeta, deadlineText);
    const extra = mergeProgressCountersIntoExtraData(mergeProgressHabitBindingsIntoExtraData(mergePrerequisiteIdsIntoExtraData({
      schedule: scheduleToSave
    }, prerequisiteProjectIds), stampedProgressBindings), stampedCounters);
    const checklist = isLongTermProject ? acceptanceItems : [];
    const withLongTerm = mergeLongTermProjectIntoExtraData(JSON.stringify(extra), isLongTermProject);
    const withReward = mergeRewardPointsIntoExtraData(withLongTerm, normalizeRewardPoints(rewardPointsText));
    const withIcon = mergeIconIntoExtraData(withReward, entityIcon, DEFAULT_PROJECT_ICON);
    const withRoadAcceptance = mergeLifeWeekKeyIntoExtraData(
      withIcon,
      selectedMonthGoalId ? selectedWeekKey : null,
      selectedMonthGoalId && selectedWeekKey ? selectedWeekGoalId : null,
    );
    let withAcceptance = mergeAcceptanceChecklistIntoExtraData(withRoadAcceptance, checklist) ?? withRoadAcceptance;
    let nextNoteImages = isLongTermProject ? [] : [...noteImageUris];
    if (nextNoteImages.length > 0) {
      nextNoteImages = await ensureOwnerNoteImagesRemote({
        localUris: nextNoteImages,
        owner: {
          table: 'projects',
          id: projectId
        }
      });
      withAcceptance = mergeNoteImageUrisIntoExtraData(withAcceptance, nextNoteImages) ?? withAcceptance;
    }
    const projectPriority = taskPriorityKeyToNumber(priority);
    const projectDueDate = dueDateFromScheduleMeta(scheduleToSave, extractDueDateFromDeadlineText(deadlineText));
    await addProjectEntity({
      id: projectId,
      name: trimmedTitle,
      category_id: selectedCategoryId,
      life_month_goal_id: selectedMonthGoalId,
      life_bet_id: null,
      priority: projectPriority,
      note: isLongTermProject ? acceptanceChecklistToLines(acceptanceItems) || null : notes.trim() || null,
      due_date: projectDueDate,
      extra_data: withAcceptance
    });
    if (nextNoteImages.length > 0) {
      await bindOwnerNoteImages({
        table: 'projects',
        id: projectId
      }, nextNoteImages);
    }
    const seededTasks = initialTasks.map(t => ({
      id: t.id,
      title: t.title.trim()
    })).filter(t => t.title.length > 0);
    for (const seed of seededTasks) {
      await addTaskEntity({
        id: seed.id,
        project_id: projectId,
        category_id: selectedCategoryId,
        parent_task_id: null,
        title: seed.title,
        status: 'todo',
        priority: projectPriority,
        due_date: projectDueDate,
        extra_data: scheduleToSave ? JSON.stringify({
          schedule: scheduleToSave
        }) : null
      });
    }
    notifyAncestorsDataChanged();
    toast.success(seededTasks.length > 0 ? `已创建 · ${trimmedTitle} · ${seededTasks.length} 个初始任务` : `已创建 · ${trimmedTitle}`);
    router.back();
  } catch (error) {
    console.warn('创建项目失败', error);
    toast.error('未确认落库，项目保存失败，请检查网络后重试');
  } finally {
    setCreating(false);
  }
}, [allProjects, progressHabitBindings, progressCounters, logicalTodayYmd, creating, deadlineText, entityIcon, initialTasks, acceptanceItems, isLongTermProject, notes, noteImageUris, selectedWeekKey, selectedWeekGoalId, notifyAncestorsDataChanged, playTitleShake, prerequisiteProjectIds, priority, rewardPointsText, router, scheduleMeta, selectedCategoryId, selectedMonthGoalId, title]);
const priorityShort = formatPriorityShort(taskPriorityKeyToNumber(priority));
const draftInitialTitleRef = React.useRef(draftInitialTitle);
draftInitialTitleRef.current = draftInitialTitle;
const committingInitialRef = React.useRef(false);
const commitDraftInitialTask = React.useCallback(() => {
  if (committingInitialRef.current) return;
  committingInitialRef.current = true;
  const trimmed = draftInitialTitleRef.current.trim();
  setDraftInitialTitle('');
  setAddingInitialTask(false);
  if (trimmed) {
    setInitialTasks(prev => [...prev, {
      id: buildTaskId(),
      title: trimmed.slice(0, 80)
    }]);
  }
  requestAnimationFrame(() => {
    committingInitialRef.current = false;
  });
}, []);
const startAddInitialTask = React.useCallback(() => {
  if (creating) return;
  setAddingInitialTask(true);
  setDraftInitialTitle('');
  requestAnimationFrame(() => draftInitialInputRef.current?.focus?.());
}, [creating]);
const titleMax = ENTITY_TITLE_MAX.project;
const handleTitleChange = (text: string) => {
  setTitle(clampTitle(text, titleMax));
};
const rewardN = Math.round(Number(rewardPointsText) || 0);
const footPad = Math.max(insets.bottom, 12);
const titleShakeX = titleShake.interpolate({
  inputRange: [-1, 0, 1],
  outputRange: [-6, 0, 6]
});

  return {
    acceptanceItems,
    addingInitialTask,
    allHabits,
    allProjects,
    appliedRouteCategoryRef,
    categories,
    categoryModalVisible,
    colors,
    commitDraftInitialTask,
    committingInitialRef,
    createProjectRecord,
    creating,
    deadlineText,
    draftInitialInputRef,
    draftInitialTitle,
    draftInitialTitleRef,
    entityIcon,
    foldAnimate,
    foldCardBg,
    foldCardBorder,
    fonts,
    footPad,
    habitContexts,
    habitsLoading,
    handleTitleChange,
    initialTasks,
    insets,
    isDark,
    isLongTermProject,
    lockNonUrgentPriority,
    logicalTodayYmd,
    monthGoalPrefillBanner,
    monthGoals,
    monthGoalsLoading,
    noteImageUris,
    notes,
    notifyAncestorsDataChanged,
    onToggleLongTerm,
    openSchedulePicker,
    params,
    playTitleShake,
    prefillTitle,
    prerequisiteProjectIds,
    priority,
    priorityShort,
    progressCounters,
    progressHabitBindings,
    progressHabitSections,
    projectsLoading,
    refreshControl,
    reload,
    reminderText,
    repeatText,
    rewardN,
    rewardPointsText,
    routeCategoryId,
    routeMonthGoalId,
    routeWeekKey,
    router,
    scheduleMeta,
    scheduleSource,
    selectableProjectCategories,
    selectedCategoryId,
    selectedMonthGoalId,
    selectedWeekKey,
    setAcceptanceItems,
    setAddingInitialTask,
    setAllHabits,
    setAllProjects,
    setCategories,
    setCategoryModalVisible,
    setCreating,
    setDraftInitialTitle,
    setEntityIcon,
    setHabitContexts,
    setHabitsLoading,
    setInitialTasks,
    setIsLongTermProject,
    setMonthGoals,
    setMonthGoalsLoading,
    setNoteImageUris,
    setNotes,
    setPrerequisiteProjectIds,
    setPriority,
    setProgressCounters,
    setProgressHabitBindings,
    setProjectsLoading,
    setRewardPointsText,
    setSelectedCategoryId,
    setSelectedMonthGoalId,
    setSelectedWeekKey,
    setSelectedWeekGoalId,
    setTitle,
    startAddInitialTask,
    tf,
    title,
    titleInputRef,
    titleMax,
    titleShake,
    titleShakeX,
    wrapLoad,
  };
}
