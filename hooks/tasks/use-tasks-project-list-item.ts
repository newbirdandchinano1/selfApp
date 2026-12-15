/**
 * 项目列表行派生：锁态 / 过滤树 / habit·counter evaluate*。
 * TasksProjectListItem 壳只渲染。
 */
import {
  isInboxAbandonedProject,
} from '@/hooks/tasks/inbox-archive-helpers';
import { parseProjectSchedule } from '@/hooks/tasks/tasks-project-list-item-helpers';
import type { ProjectListRowProps } from '@/components/tasks/tasks-project-list-item/types';
import {
  getProjectScheduleLabel,
  getProjectScheduleYmdBounds,
  isProjectScheduleExpired,
  isProjectScheduleNotYetStarted,
} from '@/hooks/bridges/repositories/projects/project-schedule-status';
import {
  isProjectActiveStatus,
  isProjectShelvedStatus,
  isProjectTerminalStatus,
  normalizeProjectStatus,
} from '@/hooks/bridges/repositories/projects/project.types';
import {
  isProjectInInboxCategory,
  INBOX_PROJECT_CATEGORY_ID,
} from '@/hooks/bridges/repositories/projects/constants';
import { getIsLongTermProject, isFrogAbandonedOn } from '@/hooks/bridges/long-term-task';
import { hasActiveFrogAssignment } from '@/lib/tasks/frog-assignment';
import { parseLifeWeekKey, roadWeekCaptionKey } from '@/hooks/bridges/life-road/project-road-link';
import {
  buildProgressHabitsPlaceholderEvaluation,
  enrichProgressHabitsEvaluationTitles,
} from '@/hooks/bridges/repositories/projects/project-progress-habits';
import { parseRewardPointsFromExtraData, getRewardBadgeBackgroundColor } from '@/lib/reward-points';
import { evaluateProgressCounters } from '@/hooks/bridges/repositories/progress/progress-counters';
import {
  counterRatiosFromEvaluation,
  resolveProjectOverallProgress,
} from '@/hooks/bridges/repositories/progress/project-overall-progress';
import {
  filterProjectTaskTreeForListFilter,
  collectMatchingTaskIdsInProject,
  getProjectListFilterMatchKind,
  isTaskListFilterActive,
  projectPassesListFilter,
} from '@/hooks/bridges/task-list-filter';
import { formatScheduleDateToYMD } from '@/hooks/bridges/standalone-todo-visibility';
import React, { useMemo } from 'react';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

export type TasksProjectListItemModel =
  | { mode: 'null' }
  | {
      mode: 'inbox-section';
      title: string;
      meta: string;
      tf: ProjectListRowProps['tf'];
      isDark: boolean;
    }
  | {
      mode: 'inbox-log';
      log: Extract<ProjectListRowProps['item'], { kind: 'log' }>['log'];
      tf: ProjectListRowProps['tf'];
      isDark: boolean;
      onOpenCompletionLog: ProjectListRowProps['onOpenCompletionLog'];
    }
  | {
      mode: 'inbox-project';
      project: Extract<ProjectListRowProps['item'], { kind: 'project' }>['project'];
      progress: { total: number; done: number; ratio: number };
      overallProgressRatio: number | null;
      abandoned: boolean;
      logicalTodayYmd: string;
      tf: ProjectListRowProps['tf'];
      isDark: boolean;
      onOpenInboxProject: ProjectListRowProps['onOpenInboxProject'];
      onRestoreInboxProject: ProjectListRowProps['onRestoreInboxProject'];
    }
  | {
      mode: 'project';
      project: Extract<ProjectListRowProps['item'], { kind: 'project' }>['project'];
      projectSwipeableRefs: React.MutableRefObject<Record<string, SwipeableMethods | null>>;
      canSwipeWorkflowActions: boolean;
      canSwipeDeleteFromInbox: boolean;
      isCancelledProject: boolean;
      isShelvedProject: boolean;
      // theme / callbacks passthrough used by body+tree+swipe
      tf: ProjectListRowProps['tf'];
      isDark: boolean;
      colors: ProjectListRowProps['colors'];
      taskUi: ProjectListRowProps['taskUi'];
      outline: string;
      outlineVariant: string;
      primary: string;
      secondary: string;
      tertiary: string;
      error: string;
      success: string;
      swipeBg: string;
      logicalTodayYmd: string;
      sourceBadges: ProjectListRowProps['sourceBadges'];
      projectCardBg: string;
      projectAccent: string;
      filterMatchKind: ReturnType<typeof getProjectListFilterMatchKind>;
      filterMatchLabel: string;
      isLocked: boolean;
      isCompleted: boolean;
      isArchived: boolean;
      isScheduleExpired: boolean;
      isScheduleNotStarted: boolean;
      hasFrogAssignment: boolean;
      frogAbandonedToday: boolean;
      frogAssignedBadgeText: string;
      showProjectCheck: boolean;
      doneMuted: string;
      categoryLabel: string;
      noteText: string | undefined;
      lifeBetTitle: string;
      lifeRoadId: string;
      lifeWeekKey: ReturnType<typeof parseLifeWeekKey>;
      isLongTermProject: boolean;
      hasReminder: boolean;
      hasRepeat: boolean;
      projectRewardPoints: ReturnType<typeof parseRewardPointsFromExtraData>;
      projectRewardBadgeBg: ReturnType<typeof getRewardBadgeBackgroundColor>;
      dueDateLabel: string | null;
      dueYmd: string | null;
      rangeEndYmd: string | null;
      isRangeSchedule: boolean;
      todayYmd: string;
      lockInfo: ReturnType<ProjectListRowProps['projectLockMap']['get']>;
      progress: { total: number; done: number; ratio: number };
      /** 项目总进度（计数轨 + 子任务平均）；无可计入轨时为 null */
      overallProgressRatio: number | null;
      hasAnyTasks: boolean;
      isExpanded: boolean;
      showHabitProgress: boolean;
      habitProgress: ReturnType<typeof buildProgressHabitsPlaceholderEvaluation>;
      showCounterProgress: boolean;
      counterProgress: ReturnType<typeof evaluateProgressCounters>;
      collapsedTaskIds: ProjectListRowProps['collapsedTaskIds'];
      displayTaskTree: ReturnType<ProjectListRowProps['filterProjectListTaskTree']>;
      filterHitTaskIds: Set<string> | null;
      hideCompletedProjectTasks: boolean;
      getFrogAssignedHint: ProjectListRowProps['getFrogAssignedHint'];
      formatTaskPriority: ProjectListRowProps['formatTaskPriority'];
      formatTaskPriorityShort: ProjectListRowProps['formatTaskPriorityShort'];
      getTaskPriorityColor: ProjectListRowProps['getTaskPriorityColor'];
      formatProjectDueText: ProjectListRowProps['formatProjectDueText'];
      projectAvatarEmoji: ProjectListRowProps['projectAvatarEmoji'];
      formatFrogAssignDayLabel: ProjectListRowProps['formatFrogAssignDayLabel'];
      onOpenProject: ProjectListRowProps['onOpenProject'];
      onProjectLongPressForSchedule: ProjectListRowProps['onProjectLongPressForSchedule'];
      onProjectCompleteToggle: ProjectListRowProps['onProjectCompleteToggle'];
      onOpenQuickAddTask: ProjectListRowProps['onOpenQuickAddTask'];
      onOpenQuickPriority: ProjectListRowProps['onOpenQuickPriority'];
      onToggleProjectExpand: ProjectListRowProps['onToggleProjectExpand'];
      onApplyProjectCounterMutation: ProjectListRowProps['onApplyProjectCounterMutation'];
      onProjectTaskLocked: ProjectListRowProps['onProjectTaskLocked'];
      onToggleTaskCollapse: ProjectListRowProps['onToggleTaskCollapse'];
      onToggleTaskDone: ProjectListRowProps['onToggleTaskDone'];
      onOpenTask: ProjectListRowProps['onOpenTask'];
      onLongPressTask: ProjectListRowProps['onLongPressTask'];
      onBumpTaskCounter: ProjectListRowProps['onBumpTaskCounter'];
      onChangeHideCompleted: ProjectListRowProps['onChangeHideCompleted'];
      onDeleteInboxProject: ProjectListRowProps['onDeleteInboxProject'];
      onConfirmActivateProject: ProjectListRowProps['onConfirmActivateProject'];
      onConfirmShelveProject: ProjectListRowProps['onConfirmShelveProject'];
      onConfirmCancelProject: ProjectListRowProps['onConfirmCancelProject'];
    };

export function useTasksProjectListItem(props: ProjectListRowProps): TasksProjectListItemModel {
  const {
    item, projectTab, tf, isDark, colors, taskUi, card, swipeBg, outline, outlineVariant,
    primary, secondary, tertiary, error, success, projectDoneSurface, projectCancelledSurface,
    logicalTodayYmd, projectTaskTreeMap, projectLockMap, projectCategoryMap, projectListTasksByProjectId,
    projectListFilter, hideCompletedProjectTasks, expandedProjectIds, collapsedTaskIds, projectHabitProgressById,
    habitLookupById,
    lifeRoadMap,
    sourceBadges, onOpenCompletionLog, onOpenInboxProject, onRestoreInboxProject, onDeleteInboxProject,
    onOpenProject, onOpenQuickAddTask, onOpenQuickPriority, onProjectLongPressForSchedule,
    onProjectCompleteToggle, onConfirmActivateProject, onConfirmShelveProject, onConfirmCancelProject,
    onToggleProjectExpand, onToggleTaskCollapse, onToggleTaskDone, onOpenTask, onLongPressTask,
    onProjectTaskLocked,
    onBumpTaskCounter, onChangeHideCompleted, onApplyProjectCounterMutation, formatFrogAssignedBadgeText,
    formatFrogAssignDayLabel, getFrogAssignedHint, formatTaskPriority, formatTaskPriorityShort,
    getTaskPriorityColor, formatProjectDueText, projectAvatarEmoji, sortTaskTree, filterProjectListTaskTree,
    areAllLeafTasksInTreeDone, getProjectTreeTaskProgress,
  } = props;

  const projectSwipeableRefs = React.useRef<Record<string, SwipeableMethods | null>>({});

  return useMemo((): TasksProjectListItemModel => {
    if (projectTab === INBOX_PROJECT_CATEGORY_ID) {
      if (item.kind === 'inbox-section') {
        return { mode: 'inbox-section', title: item.title, meta: item.meta, tf, isDark };
      }
      if (item.kind === 'log') {
        return {
          mode: 'inbox-log',
          log: item.log,
          tf,
          isDark,
          onOpenCompletionLog,
        };
      }
      if (item.kind === 'project') {
        const project = item.project;
        const tree = projectTaskTreeMap[project.id] ?? [];
        const taskProgress = getProjectTreeTaskProgress(tree);
        const counterProgress = evaluateProgressCounters(project.extra_data, {
          logicalTodayYmd,
        });
        const overall = resolveProjectOverallProgress({
          taskProgress,
          counterRatios: counterRatiosFromEvaluation(counterProgress),
        });
        const abandoned = isInboxAbandonedProject(project);
        return {
          mode: 'inbox-project',
          project,
          progress: taskProgress,
          overallProgressRatio: overall.ratio,
          abandoned,
          logicalTodayYmd,
          tf,
          isDark,
          onOpenInboxProject,
          onRestoreInboxProject,
        };
      }
      return { mode: 'null' };
    }

    if (
      item.kind === 'month' ||
      item.kind === 'log' ||
      item.kind === 'inbox-section'
    ) {
      return { mode: 'null' };
    }

    const project = item.project;
    const lockInfo = projectLockMap.get(project.id);
    const isScheduleNotStarted = isProjectScheduleNotYetStarted(project, logicalTodayYmd);
    const isLocked = !!(lockInfo?.locked || isScheduleNotStarted);
    const isCompleted = isProjectTerminalStatus(project.status);
    const isShelvedProject = isProjectShelvedStatus(project.status);
    const isCancelledProject = normalizeProjectStatus(project.status) === 'cancelled';
    const frogAbandonedToday = isFrogAbandonedOn(project.extra_data, logicalTodayYmd);
    const hasFrogAssignment =
      hasActiveFrogAssignment(project.extra_data, logicalTodayYmd) || frogAbandonedToday;
    const frogAssignedBadgeText = formatFrogAssignedBadgeText(
      project.extra_data,
      logicalTodayYmd,
    );
    const isArchived = isProjectInInboxCategory(project.category_id);
    const projectAccent = isLocked
      ? outline
      : isCancelledProject
        ? error
        : isCompleted
          ? success
          : primary;
    const projectCardBg = isLocked
      ? isDark
        ? colors.surfaceMuted
        : colors.surfaceSubtle
      : isCancelledProject
        ? projectCancelledSurface
        : isCompleted
          ? projectDoneSurface
          : card;
    const doneMuted = colors.textMuted;
    const schedule = parseProjectSchedule(project.extra_data);
    const dueDateLabel = getProjectScheduleLabel(project);
    const isRangeSchedule = !!(dueDateLabel && dueDateLabel.includes(' ~ '));
    const todayYmd = logicalTodayYmd;
    const scheduleBounds = getProjectScheduleYmdBounds(project);
    const rangeEndYmd = isRangeSchedule ? scheduleBounds.endYmd : null;
    const dueYmd = !isRangeSchedule && project.due_date ? formatScheduleDateToYMD(project.due_date) : null;
    const isScheduleExpired = !isCompleted && isProjectScheduleExpired(project, todayYmd);
    const noteText = project.note?.trim();
    const categoryLabel = !project.category_id || project.category_id === INBOX_PROJECT_CATEGORY_ID
      ? '收集箱'
      : projectCategoryMap.get(project.category_id) ?? '未分类';
    const lifeRoadId =
      project.life_month_goal_id?.trim() ||
      project.life_bet_id?.trim() ||
      '';
    const lifeWeekKey = parseLifeWeekKey(project.extra_data);
    const lifeBetTitle = lifeRoadId
      ? (
          (lifeWeekKey
            ? lifeRoadMap
                .get(roadWeekCaptionKey(lifeRoadId, lifeWeekKey))
                ?.trim()
            : '') ||
          lifeRoadMap.get(lifeRoadId)?.trim() ||
          ''
        )
      : '';
    const isLongTermProject = getIsLongTermProject(project.extra_data);
    const hasReminder = !!schedule?.reminderOption && schedule.reminderOption !== '不提前';
    const hasRepeat = !!schedule?.repeatOption && schedule.repeatOption !== '不重复';
    const projectRewardPoints = parseRewardPointsFromExtraData(project.extra_data);
    const projectRewardBadgeBg = getRewardBadgeBackgroundColor(projectRewardPoints, isDark);
    const taskTree = sortTaskTree(projectTaskTreeMap[project.id] ?? []);
    const projectFilterOpts = {
      logicalTodayYmd,
      tasksByProjectId: projectListTasksByProjectId,
    };
    const projectFilterActive = isTaskListFilterActive(projectListFilter);
    const projectMatchedByFilter =
      !projectFilterActive ||
      projectPassesListFilter(project, projectListFilter, projectFilterOpts);
    const filterMatchKind = getProjectListFilterMatchKind(
      project,
      projectListFilter,
      projectFilterOpts,
    );
    const filterHitTaskIds = projectFilterActive
      ? collectMatchingTaskIdsInProject(
          project.id,
          projectListFilter,
          projectFilterOpts,
        )
      : null;
    const filterMatchLabel =
      filterMatchKind === 'both'
        ? '项目·任务'
        : filterMatchKind === 'project'
          ? '命中项目'
          : filterMatchKind === 'task'
            ? '命中任务'
            : '';
    const listFilteredTaskTree = filterProjectTaskTreeForListFilter(
      taskTree,
      projectListFilter,
      { logicalTodayYmd },
      projectMatchedByFilter,
    );
    const displayTaskTree = filterProjectListTaskTree(
      listFilteredTaskTree,
      hideCompletedProjectTasks,
    );
    const showProjectCheck =
      isCompleted ||
      taskTree.length === 0 ||
      areAllLeafTasksInTreeDone(taskTree);
    const isExpanded =
      !!expandedProjectIds[project.id] ||
      (projectFilterActive && filterMatchKind === 'task');
    const progress = getProjectTreeTaskProgress(taskTree);
    const habitProgressRaw =
      projectHabitProgressById.get(project.id) ??
      buildProgressHabitsPlaceholderEvaluation(project.extra_data ?? undefined, habitLookupById);
    const habitProgress = habitProgressRaw
      ? enrichProgressHabitsEvaluationTitles(habitProgressRaw, habitLookupById)
      : null;
    const showHabitProgress =
      !!habitProgress &&
      habitProgress.checks.length > 0 &&
      (habitProgress.ratio != null || habitProgress.bindings.length > 0);
    const counterProgress = evaluateProgressCounters(project.extra_data, {
      logicalTodayYmd,
    });
    const showCounterProgress =
      counterProgress.checks.length > 0 && counterProgress.ratio != null;
    const overallProgressRatio = resolveProjectOverallProgress({
      taskProgress: progress,
      counterRatios: counterRatiosFromEvaluation(counterProgress),
    }).ratio;

    const hasAnyTasks = taskTree.length > 0;
    const isInInbox = isProjectInInboxCategory(project.category_id);
    const canSwipeWorkflowActions =
      !isInInbox &&
      !isCompleted &&
      (isProjectActiveStatus(project.status) ||
        isShelvedProject ||
        isCancelledProject);
    const canSwipeDeleteFromInbox = isInInbox;

    return {
      mode: 'project',
      project,
      projectSwipeableRefs,
      canSwipeWorkflowActions,
      canSwipeDeleteFromInbox,
      isCancelledProject,
      isShelvedProject,
      tf,
      isDark,
      colors,
      taskUi,
      outline,
      outlineVariant,
      primary,
      secondary,
      tertiary,
      error,
      success,
      swipeBg,
      logicalTodayYmd,
      sourceBadges,
      projectCardBg,
      projectAccent,
      filterMatchKind,
      filterMatchLabel,
      isLocked,
      isCompleted,
      isArchived,
      isScheduleExpired,
      isScheduleNotStarted,
      hasFrogAssignment,
      frogAbandonedToday,
      frogAssignedBadgeText,
      showProjectCheck,
      doneMuted,
      categoryLabel,
      noteText,
      lifeBetTitle,
      lifeRoadId,
      lifeWeekKey,
      isLongTermProject,
      hasReminder,
      hasRepeat,
      projectRewardPoints,
      projectRewardBadgeBg,
      dueDateLabel,
      dueYmd,
      rangeEndYmd,
      isRangeSchedule,
      todayYmd,
      lockInfo,
      progress,
      overallProgressRatio,
      hasAnyTasks,
      isExpanded,
      showHabitProgress,
      habitProgress,
      showCounterProgress,
      counterProgress,
      collapsedTaskIds,
      displayTaskTree,
      filterHitTaskIds,
      hideCompletedProjectTasks,
      getFrogAssignedHint,
      formatTaskPriority,
      formatTaskPriorityShort,
      getTaskPriorityColor,
      formatProjectDueText,
      projectAvatarEmoji,
      formatFrogAssignDayLabel,
      onOpenProject,
      onProjectLongPressForSchedule,
      onProjectCompleteToggle,
      onOpenQuickAddTask,
      onOpenQuickPriority,
      onToggleProjectExpand,
      onApplyProjectCounterMutation,
      onProjectTaskLocked,
      onToggleTaskCollapse,
      onToggleTaskDone,
      onOpenTask,
      onLongPressTask,
      onBumpTaskCounter,
      onChangeHideCompleted,
      onDeleteInboxProject,
      onConfirmActivateProject,
      onConfirmShelveProject,
      onConfirmCancelProject,
    };
  }, [
    item, projectTab, tf, isDark, colors, taskUi, card, swipeBg, outline, outlineVariant,
    primary, secondary, tertiary, error, success, projectDoneSurface, projectCancelledSurface,
    logicalTodayYmd, projectTaskTreeMap, projectLockMap, projectCategoryMap, projectListTasksByProjectId,
    projectListFilter, hideCompletedProjectTasks, expandedProjectIds, collapsedTaskIds, projectHabitProgressById,
    habitLookupById,
    lifeRoadMap, sourceBadges, onOpenCompletionLog, onOpenInboxProject, onRestoreInboxProject, onDeleteInboxProject,
    onOpenProject, onOpenQuickAddTask, onOpenQuickPriority, onProjectLongPressForSchedule,
    onProjectCompleteToggle, onConfirmActivateProject, onConfirmShelveProject, onConfirmCancelProject,
    onToggleProjectExpand, onToggleTaskCollapse, onToggleTaskDone, onOpenTask, onLongPressTask,
    onProjectTaskLocked, onBumpTaskCounter, onChangeHideCompleted, onApplyProjectCounterMutation,
    formatFrogAssignedBadgeText, formatFrogAssignDayLabel, getFrogAssignedHint, formatTaskPriority,
    formatTaskPriorityShort, getTaskPriorityColor, formatProjectDueText, projectAvatarEmoji, sortTaskTree,
    filterProjectListTaskTree, areAllLeafTasksInTreeDone, getProjectTreeTaskProgress, projectSwipeableRefs,
  ]);
}
