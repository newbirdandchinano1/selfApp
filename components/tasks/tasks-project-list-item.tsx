/**
 * 项目列表行薄壳（2.I.9）：锁态 / 过滤 / habit·counter evaluate* 在 useTasksProjectListItem。
 */
import {
  InboxArchiveLogRow,
  InboxArchiveProjectCard,
  InboxArchiveSectionHeader,
} from '@/components/tasks/inbox-archive-pane';
import { ProjectRowBody } from '@/components/tasks/tasks-project-list-item/project-row-body';
import { ProjectRowTree } from '@/components/tasks/tasks-project-list-item/project-row-tree';
import { ProjectRowSwipeActions } from '@/components/tasks/tasks-project-list-item/swipe-actions';
import { rowStyles } from '@/components/tasks/tasks-project-list-item/styles';
import type { ProjectListRowProps } from '@/components/tasks/tasks-project-list-item/types';
import { useTasksProjectListItem } from '@/hooks/tasks/use-tasks-project-list-item';
import React from 'react';
import { Alert, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

export type { ProjectListFlatItem } from '@/components/tasks/tasks-project-list-item/types';

export function TasksProjectListItem(props: ProjectListRowProps) {
  const model = useTasksProjectListItem(props);

  if (model.mode === 'null') return null;

  if (model.mode === 'inbox-section') {
    return (
      <InboxArchiveSectionHeader
        title={model.title}
        meta={model.meta}
        tf={model.tf}
        isDark={model.isDark}
      />
    );
  }

  if (model.mode === 'inbox-log') {
    return (
      <InboxArchiveLogRow
        log={model.log}
        tf={model.tf}
        isDark={model.isDark}
        onPress={() => model.onOpenCompletionLog(model.log.id)}
      />
    );
  }

  if (model.mode === 'inbox-project') {
    const { project, abandoned } = model;
    return (
      <InboxArchiveProjectCard
        project={project}
        progress={model.progress}
        overallProgressRatio={model.overallProgressRatio}
        todayYmd={model.logicalTodayYmd}
        tf={model.tf}
        isDark={model.isDark}
        onPress={() => model.onOpenInboxProject(project.id)}
        onActionPress={() => {
          if (abandoned) {
            Alert.alert(
              '恢复项目',
              `确定将「${project.name}」移出收集箱并恢复为待办吗？`,
              [
                { text: '取消', style: 'cancel' },
                {
                  text: '恢复',
                  onPress: () => void model.onRestoreInboxProject(project),
                },
              ],
            );
            return;
          }
          model.onOpenInboxProject(project.id);
        }}
      />
    );
  }

  const {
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
  } = model;

  return (
    <View key={project.id} style={rowStyles.projectSwipeWrap}>
      <Swipeable
        ref={(r) => {
          projectSwipeableRefs.current[project.id] = r;
        }}
        enabled={canSwipeWorkflowActions || canSwipeDeleteFromInbox}
        overshootRight={false}
        friction={2}
        rightThreshold={40}
        childrenContainerStyle={{ backgroundColor: swipeBg }}
        renderRightActions={(progressValue) => (
          <ProjectRowSwipeActions
            progress={progressValue}
            project={project}
            canSwipeDeleteFromInbox={canSwipeDeleteFromInbox}
            canSwipeWorkflowActions={canSwipeWorkflowActions}
            isCancelledProject={isCancelledProject}
            isShelvedProject={isShelvedProject}
            primary={primary}
            outline={outline}
            error={error}
            taskUiOnAccent={taskUi.onAccent}
            onDeleteInboxProject={onDeleteInboxProject}
            onConfirmActivateProject={onConfirmActivateProject}
            onConfirmShelveProject={onConfirmShelveProject}
            onConfirmCancelProject={onConfirmCancelProject}
          />
        )}>
        <ProjectRowBody
          project={project}
          tf={tf}
          isDark={isDark}
          colors={colors}
          taskUi={taskUi}
          outline={outline}
          primary={primary}
          secondary={secondary}
          tertiary={tertiary}
          error={error}
          success={success}
          logicalTodayYmd={logicalTodayYmd}
          sourceBadges={sourceBadges}
          projectCardBg={projectCardBg}
          projectAccent={projectAccent}
          filterMatchKind={filterMatchKind}
          filterMatchLabel={filterMatchLabel}
          isLocked={isLocked}
          isCompleted={isCompleted}
          isCancelledProject={isCancelledProject}
          isArchived={isArchived}
          isScheduleExpired={isScheduleExpired}
          isScheduleNotStarted={isScheduleNotStarted}
          hasFrogAssignment={hasFrogAssignment}
          frogAbandonedToday={frogAbandonedToday}
          frogAssignedBadgeText={frogAssignedBadgeText}
          showProjectCheck={showProjectCheck}
          doneMuted={doneMuted}
          categoryLabel={categoryLabel}
          noteText={noteText}
          lifeBetTitle={lifeBetTitle}
          lifeRoadId={lifeRoadId}
          lifeWeekKey={lifeWeekKey}
          isLongTermProject={isLongTermProject}
          hasReminder={hasReminder}
          hasRepeat={hasRepeat}
          projectRewardPoints={projectRewardPoints}
          projectRewardBadgeBg={projectRewardBadgeBg}
          dueDateLabel={dueDateLabel}
          dueYmd={dueYmd}
          rangeEndYmd={rangeEndYmd}
          isRangeSchedule={isRangeSchedule}
          todayYmd={todayYmd}
          lockInfo={lockInfo}
          progress={progress}
          overallProgressRatio={overallProgressRatio}
          hasAnyTasks={hasAnyTasks}
          isExpanded={isExpanded}
          showHabitProgress={showHabitProgress}
          habitProgress={habitProgress}
          showCounterProgress={showCounterProgress}
          counterProgress={counterProgress}
          getFrogAssignedHint={getFrogAssignedHint}
          formatTaskPriority={formatTaskPriority}
          formatTaskPriorityShort={formatTaskPriorityShort}
          getTaskPriorityColor={getTaskPriorityColor}
          formatProjectDueText={formatProjectDueText}
          projectAvatarEmoji={projectAvatarEmoji}
          onOpenProject={onOpenProject}
          onProjectLongPressForSchedule={onProjectLongPressForSchedule}
          onProjectCompleteToggle={onProjectCompleteToggle}
          onOpenQuickAddTask={onOpenQuickAddTask}
          onOpenQuickPriority={onOpenQuickPriority}
          onToggleProjectExpand={onToggleProjectExpand}
          onApplyProjectCounterMutation={onApplyProjectCounterMutation}
          onProjectTaskLocked={onProjectTaskLocked}
        >
          <ProjectRowTree
            project={project}
            tf={tf}
            outline={outline}
            outlineVariant={outlineVariant}
            taskUiSurfaceFrost={taskUi.surfaceFrost}
            hasAnyTasks={hasAnyTasks}
            isExpanded={isExpanded}
            isLocked={isLocked}
            isCompleted={isCompleted}
            lockInfo={lockInfo}
            logicalTodayYmd={logicalTodayYmd}
            collapsedTaskIds={collapsedTaskIds}
            displayTaskTree={displayTaskTree}
            filterHitTaskIds={filterHitTaskIds}
            hideCompletedProjectTasks={hideCompletedProjectTasks}
            progress={progress}
            hasFrogAssignment={hasFrogAssignment}
            frogAbandonedToday={frogAbandonedToday}
            frogAssignedBadgeText={frogAssignedBadgeText}
            dueDateLabel={dueDateLabel}
            dueYmd={dueYmd}
            isScheduleExpired={isScheduleExpired}
            formatFrogAssignDayLabel={formatFrogAssignDayLabel}
            formatTaskPriorityShort={formatTaskPriorityShort}
            onToggleTaskCollapse={onToggleTaskCollapse}
            onToggleTaskDone={onToggleTaskDone}
            onOpenTask={onOpenTask}
            onLongPressTask={onLongPressTask}
            onBumpTaskCounter={onBumpTaskCounter}
            onProjectTaskLocked={onProjectTaskLocked}
            onOpenQuickAddTask={onOpenQuickAddTask}
            onChangeHideCompleted={onChangeHideCompleted}
            onOpenProject={onOpenProject}
            onToggleProjectExpand={onToggleProjectExpand}
          />
        </ProjectRowBody>
      </Swipeable>
    </View>
  );
}
