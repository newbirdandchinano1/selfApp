import type { TasksScreenModel } from '@/hooks/tasks/use-tasks-screen';
import { HomeSkeletonShell } from '@/components/ui/home-skeleton-shell';
import { glassTabBarContentInset } from '@/components/recipe/recipe-glass-tab-bar';
import {
  TasksHeatmapSkeleton,
  TasksHabitSectionSkeleton,
  TasksProjectsSectionSkeleton,
  TasksStandaloneSectionSkeleton,
} from '@/components/skeletons/tasks';
import { QuickPrioritySheet } from '@/components/tasks/QuickPrioritySheet';
import { isHabitGridItemCompletedToday } from '@/hooks/tasks/habit-grid-helpers';
import { InboxArchiveDetailSheet } from '@/components/tasks/inbox-archive-pane';
import { TasksAiEntryShell } from '@/components/tasks/tasks-ai-entry-shell';
import { TasksBgOrbs } from '@/components/tasks/tasks-bg-orbs';
import { TasksCategoryEditorModal } from '@/components/tasks/tasks-category-editor-modal';
import { TasksCategoryMenuModal } from '@/components/tasks/tasks-category-menu-modal';
import { TasksHabitsPane } from '@/components/tasks/tasks-habits-pane';
import { TasksMutationOverlay } from '@/components/tasks/tasks-mutation-overlay';
import { TasksPageHeader } from '@/components/tasks/tasks-page-header';
import { TasksProjectListEmpty } from '@/components/tasks/tasks-project-list-empty';
import {
  TasksProjectListItem,
  type ProjectListFlatItem,
} from '@/components/tasks/tasks-project-list-item';
import { TasksProjectsPaneChrome } from '@/components/tasks/tasks-projects-pane-chrome';
import { TasksSecondaryPaneTabs } from '@/components/tasks/tasks-secondary-pane-tabs';
import { TasksSchedulePane } from '@/components/tasks/tasks-schedule-pane';
import { TasksSubHabitModal } from '@/components/tasks/tasks-sub-habit-modal';
import { TasksTodosPane } from '@/components/tasks/tasks-todos-pane';
import { Layout, Spacing } from '@/constants/design-tokens';
import { Alert, toast } from '@/lib/app-feedback';
import { hasActiveSubHabits } from '@/hooks/bridges/repositories/habits/habit-sub';
import { acknowledgeInboxSources } from '@/hooks/bridges/repositories/notifications/notification-inbox';
import { INBOX_PROJECT_CATEGORY_ID } from '@/hooks/bridges/repositories/projects/constants';
import { reportTabBarScroll } from '@/lib/tab-bar-auto-hide';
import {
  alertProjectTaskLocked,
  areAllLeafTasksInTreeDone,
  filterProjectListTaskTree,
  formatFrogAssignDayLabel,
  formatFrogAssignedBadgeText,
  formatProjectDueText,
  formatTaskDueText,
  formatTaskPriority,
  formatTaskPriorityShort,
  getFrogAssignedHint,
  getProjectTreeTaskProgress,
  getTaskPriorityColor,
  projectAvatarEmoji,
  sortTaskTree,
} from '@/hooks/tasks/tasks-screen-helpers';
import { tasksScreenStyles as styles } from '@/screens/tasks/tasks-screen.styles';
import React from 'react';
import {
  Animated,
  FlatList,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';


export type TasksScreenViewProps = TasksScreenModel;

export function TasksScreenView({
    activatingShelvedTodoId,
    activeCategoryId,
    activeCategoryLabel,
    aiHabitNudgeOpen,
    aiTaskFromImageOpen,
    applyProjectCounterMutation,
    applyQuickPriority,
    beginSchedulePlaceForTask,
    bg,
    bgFloatAnim,
    bumpTaskCounterFromList,
    card,
    categoryEditorTitle,
    categoryEditorVisible,
    categoryInputValue,
    categoryModalVisible,
    closeCategoryEditor,
    closeCategoryMenu,
    collapsedTaskIds,
    colors,
    confirmActivateProjectWorkflow,
    confirmActivateShelvedTodo,
    confirmCancelProject,
    confirmCancelStandaloneTodo,
    confirmDeleteInboxProject,
    confirmDeleteStandaloneTodo,
    confirmShelveProject,
    confirmShelveStandaloneTodo,
    confirmUncancelStandaloneTodo,
    dayBoundaryLabel,
    displayHabitSections,
    emptyCardBg,
    error,
    expandedHabitSections,
    expandedProjectIds,
    habitBreakSuccess,
    habitGridItemWidth,
    habitScheduleAnchorDate,
    habitSections,
    habitsCollapseSummary,
    handleHabitIconPress,
    handleHabitIncrement,
    handleHabitUndoOnce,
    handleProjectCompleteToggle,
    handleProjectLongPressForSchedule,
    handleSubHabitConfirmClean,
    handleSubHabitToggle,
    handleUpgradeStandaloneTodo,
    hideCompletedProjectTasks,
    highlightTodoId,
    inboxDetailProject,
    inboxDetailProjectId,
    inboxInnerFilter,
    inboxSearchQuery,
    inboxStats,
    insets,
    isDark,
    isWideTwoPane,
    lifeRoadTitleById,
    logicalTodayYmd,
    mainScrollKeyboardPad,
    mainScrollOffsetYRef,
    mainScrollRef,
    markPageDirty,
    maxFontScale,
    modalCardBg,
    motionReady,
    mutationOverlayLabel,
    onHabitItemsRowLayout,
    onHideCompletedProjectTasksChange,
    openCategoryEditor,
    openCategoryMenu,
    openProject,
    openQuickAddTaskForProject,
    openQuickPriorityForProject,
    openQuickPriorityForTodo,
    openStandaloneTaskComposer,
    openSubHabitModal,
    openTask,
    orphanCompletionLogs,
    outline,
    outlineVariant,
    pageBackground,
    pageFadeAnim,
    pageTranslateAnim,
    panesCardStyle,
    pointsBalance,
    primary,
    prioritySheetTarget,
    projectAnim,
    projectCancelledSurface,
    projectCategoryMap,
    projectDoneSurface,
    projectHabitProgressById,
    projectListFilter,
    projectListFlatItems,
    projectListTasksByProjectId,
    projectLockMap,
    projectTab,
    projectTabs,
    projectTaskTreeMap,
    projects,
    projectsInActiveTab,
    projectsShownInList,
    quickInputCollapse,
    quickTodoAnchorRef,
    quickTodoDraft,
    quickTodoInputFocusedRef,
    quickTodoSaving,
    reduceMotion,
    refreshControl,
    reloadPage,
    removeCategory,
    reopenProjectFromList,
    router,
    saveCategory,
    abandonFrogDay,
    abandonHabitToday,
    clearPendingSchedulePlace,
    clearScheduleJumpYmd,
    completionHeatmapReloadToken,
    dayBoundary,
    handleScheduleHabitCheckIn,
    handleScheduleHabitUndo,
    habitDoneTodayById,
    lockedProjectIds,
    onHeatmapLoadState,
    onScheduleChanged,
    onScheduleToggleDone,
    onScheduleViewYmdChange,
    onWeekStripSelectDay,
    pendingSchedulePlace,
    scheduleJumpYmd,
    scheduleSubjects,
    sectionCardStyle,
    showHeatmapSectionSkeleton,
    toggleFrogDone,
    unabandonFrogDay,
    unabandonHabitToday,
    weekStripSelectedYmd,
    scopedCategories,
    scrollQuickTodoAboveKeyboard,
    secondary,
    secondaryPane,
    selectSecondaryPane,
    setAiHabitNudgeOpen,
    setAiTaskFromImageOpen,
    setCategoryInputValue,
    setInboxDetailProjectId,
    setInboxInnerFilter,
    setInboxSearchQuery,
    setPrioritySheetTarget,
    setProjectListFilter,
    setProjectTab,
    setQuickTodoDraft,
    setSubHabitModal,
    setTodoDrawerId,
    setTodoListFilter,
    shelvingTodoId,
    showHabitsSectionSkeleton,
    showTasksSkeleton,
    soft,
    sourceBadges,
    stackedSectionStyle,
    standaloneTodoOpenCount,
    standaloneTodoShelvedCount,
    standaloneTodoSwipeableRefs,
    standaloneTodoTodayCount,
    standaloneTodosShown,
    standaloneTodosSorted,
    subHabitModal,
    subHabitTogglingId,
    submitQuickStandaloneTodo,
    success,
    swipeBg,
    taskStatusTones,
    taskUi,
    tasksContentOpacity,
    tasksFullPageSkeletonPending,
    tasksSkeletonMounted,
    tasksSkeletonOpacity,
    tertiary,
    tf,
    todoDrawerId,
    todoListFilter,
    todoListSurface,
    toggleHabitSection,
    toggleProjectExpand,
    toggleTaskCollapse,
    toggleTaskDone,
    touchTarget,
    upgradingStandaloneTodoId,
    windowWidth,
}: TasksScreenViewProps) {


  const schedulePane = (
    <TasksSchedulePane
      logicalTodayYmd={logicalTodayYmd}
      dayBoundary={dayBoundary}
      selectedYmd={weekStripSelectedYmd}
      onSelectDay={onWeekStripSelectDay}
      reloadToken={completionHeatmapReloadToken}
      standaloneTodoOpenCount={standaloneTodoOpenCount}
      habitItemCount={habitSections.reduce((n, s) => n + s.items.length, 0)}
      sectionCardStyle={sectionCardStyle}
      stackedSectionStyle={stackedSectionStyle}
      lockedProjectIds={lockedProjectIds}
      subjects={scheduleSubjects}
      habitDoneTodayById={habitDoneTodayById}
      pendingPlace={pendingSchedulePlace}
      onClearPendingPlace={clearPendingSchedulePlace}
      onChanged={onScheduleChanged}
      jumpToYmd={scheduleJumpYmd}
      onJumpToYmdConsumed={clearScheduleJumpYmd}
      onViewYmdChange={onScheduleViewYmdChange}
      onOpenSubject={(kind, id) => {
        if (kind === 'project') openProject(id);
        else openTask(id);
      }}
      onOpenHabit={(habitId) => {
        void acknowledgeInboxSources({ entity: { kind: 'habit', id: habitId } });
        router.push({ pathname: '/habit-detail', params: { habitId } });
      }}
      onToggleDone={onScheduleToggleDone}
      onAbandonToday={({ id, assignYmd }) => {
        void abandonFrogDay(id, assignYmd);
      }}
      onUnabandonToday={({ id, assignYmd }) => {
        void unabandonFrogDay(id, assignYmd);
      }}
      onHabitAbandonToday={(habitId, assignYmd) => {
        void abandonHabitToday(habitId, assignYmd);
      }}
      onHabitUnabandonToday={(habitId, assignYmd) => {
        void unabandonHabitToday(habitId, assignYmd);
      }}
      onHabitCheckIn={handleScheduleHabitCheckIn}
      onHabitUndo={handleScheduleHabitUndo}
      showHeatmapSectionSkeleton={showHeatmapSectionSkeleton}
      colors={colors}
      cardBg={card}
      outline={outline}
      primary={primary}
      secondary={secondary}
      isDark={isDark}
      heatmapProjects={projects.map((pr) => ({ id: pr.id, name: pr.name }))}
      onOpenHeatmapDetail={() => router.push('/completion-heatmap')}
      onHeatmapLoadState={onHeatmapLoadState}
    />
  );


  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bg }]} edges={['left', 'right']}>
      <TasksBgOrbs primary={primary} bgFloatAnim={bgFloatAnim} />

      <TasksPageHeader
        tf={tf}
        isDark={isDark}
        pageBackground={pageBackground}
        pointsBalance={pointsBalance}
        logicalTodayYmd={logicalTodayYmd}
        dayBoundaryLabel={dayBoundaryLabel}
        onOpenWishBoard={() => router.push('/wish-board')}
        onOpenTaskSettings={() => router.push('/task-settings')}
        onOpenCalendar={() => router.push('/tasks-calendar')}
      />

      <View style={[styles.scroll, styles.tasksBodyStack]}>
        {!tasksFullPageSkeletonPending ? (
          <Animated.View style={{ flex: 1, opacity: tasksContentOpacity }}>
            <Animated.View
              style={{
                flex: 1,
                opacity: pageFadeAnim,
                transform: [{ translateY: pageTranslateAnim }],
                flexDirection: isWideTwoPane ? 'row' : 'column',
              }}
            >
      {isWideTwoPane ? (
      <ScrollView
        style={styles.wideLeftPane}
        contentContainerStyle={styles.wideLeftPaneContent}
        showsVerticalScrollIndicator={false}
        onScroll={e => reportTabBarScroll(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}>
        {schedulePane}
      </ScrollView>
      ) : null}
      <FlatList<ProjectListFlatItem>
        ref={mainScrollRef}
        data={secondaryPane === 'projects' ? projectListFlatItems : ([] as ProjectListFlatItem[])}
        keyExtractor={(item) => item.key}
        refreshControl={refreshControl}
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          styles.projectList,
          {
            paddingTop: Spacing.xl,
            paddingBottom: 0,
            maxWidth: windowWidth >= 768 ? Layout.contentMaxWidthWide : undefined,
            alignSelf: 'center',
            width: '100%',
          },
        ]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        removeClippedSubviews={Platform.OS === 'android'}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={(e) => {
          mainScrollOffsetYRef.current = e.nativeEvent.contentOffset.y;
          reportTabBarScroll(e.nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={16}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        extraData={{
          projectTaskTreeMap,
          expandedProjectIds,
          collapsedTaskIds,
          hideCompletedProjectTasks,
          projectLockMap,
          projectTab,
          logicalTodayYmd,
          isDark,
          secondaryPane,
          projectListFlatItems,
          orphanCompletionLogs,
          inboxInnerFilter,
          inboxSearchQuery,
          inboxDetailProjectId,
        }}
        ListHeaderComponent={
          <>
          {isWideTwoPane ? null : schedulePane}

          <View style={stackedSectionStyle}>
            <View style={panesCardStyle}>
            <TasksSecondaryPaneTabs
              tf={tf}
              isDark={isDark}
              value={secondaryPane}
              maxFontScale={maxFontScale}
              onChange={selectSecondaryPane}
              tabs={[
                {
                  key: 'projects',
                  label: '项目',
                  count: projectsShownInList.length,
                  a11y: `项目，${projectsShownInList.length} 个`,
                },
                {
                  key: 'todos',
                  label: '待办',
                  count: standaloneTodoOpenCount,
                  a11y: `待办，进行中 ${standaloneTodoOpenCount}`,
                },
                {
                  key: 'habits',
                  label: '小习惯',
                  count: habitSections.reduce((n, s) => n + s.items.length, 0),
                  a11y: `小习惯，${habitsCollapseSummary}`,
                },
              ]}
            />

            {secondaryPane === 'habits' ? (
            <TasksHabitsPane
              motionReady={motionReady}
              reduceMotion={reduceMotion}
              tf={tf}
              isDark={isDark}
              colors={colors}
              taskUi={taskUi}
              secondary={secondary}
              habitBreakSuccess={habitBreakSuccess}
              card={card}
              logicalTodayYmd={logicalTodayYmd}
              habitScheduleAnchorDate={habitScheduleAnchorDate}
              maxFontScale={maxFontScale}
              showHabitsSectionSkeleton={showHabitsSectionSkeleton}
              habitGridItemWidth={habitGridItemWidth}
              displayHabitSections={displayHabitSections}
              expandedHabitSections={expandedHabitSections}
              habitsCollapseSummary={habitsCollapseSummary}
              sourceBadges={sourceBadges}
              onPressNudge={() => {
                const hasGap = habitSections
                  .flatMap((s) => s.items)
                  .some((h) => !isHabitGridItemCompletedToday(h, logicalTodayYmd));
                if (!hasGap) {
                  toast.info('今日习惯都已达标');
                  return;
                }
                setAiHabitNudgeOpen(true);
              }}
              onPressAdd={() => router.push('/add-habit')}
              onPressManage={() => router.push('/habit-manage')}
              onToggleSection={toggleHabitSection}
              onHabitItemsRowLayout={onHabitItemsRowLayout}
              onHabitPress={({ item, scheduleAllowsToday, goalMet, breakChallengeDone, isBreak }) => {
                if (breakChallengeDone) {
                  void acknowledgeInboxSources({ entity: { kind: 'habit', id: item.id } });
                  router.push({ pathname: '/habit-detail', params: { habitId: item.id } });
                  return;
                }
                if (!scheduleAllowsToday) return;
                if (goalMet) {
                  if (item.hasSubHabits || hasActiveSubHabits(item.extraData)) {
                    openSubHabitModal(item);
                    return;
                  }
                  if (isBreak) {
                    if (item.todayCount > 0) void handleHabitIncrement(item);
                    return;
                  }
                  void handleHabitUndoOnce(item);
                  return;
                }
                handleHabitIconPress(item);
              }}
              onHabitLongPressDetail={(item) => {
                void acknowledgeInboxSources({ entity: { kind: 'habit', id: item.id } });
                router.push({ pathname: '/habit-detail', params: { habitId: item.id } });
              }}
            />
            ) : secondaryPane === 'todos' ? (
            <TasksTodosPane
              motionReady={motionReady}
              reduceMotion={reduceMotion}
              tf={tf}
              isDark={isDark}
              colors={colors}
              taskUi={taskUi}
              primary={primary}
              secondary={secondary}
              outline={outline}
              error={error}
              emptyCardBg={emptyCardBg}
              todoListSurface={todoListSurface}
              logicalTodayYmd={logicalTodayYmd}
              quickTodoDraft={quickTodoDraft}
              onChangeQuickTodoDraft={setQuickTodoDraft}
              quickTodoSaving={quickTodoSaving}
              quickInputCollapse={quickInputCollapse}
              quickTodoAnchorRef={quickTodoAnchorRef}
              onQuickTodoFocus={() => {
                quickTodoInputFocusedRef.current = true;
                const delay = Platform.OS === 'ios' ? 90 : 180;
                setTimeout(() => {
                  scrollQuickTodoAboveKeyboard();
                }, delay);
              }}
              onQuickTodoBlur={() => {
                quickTodoInputFocusedRef.current = false;
              }}
              onSubmitQuickTodo={() => void submitQuickStandaloneTodo()}
              onPressPhotoCapture={() => setAiTaskFromImageOpen(true)}
              onPressDetailedCreate={openStandaloneTaskComposer}
              onPressOverview={() => router.push('/tasks-overview')}
              standaloneTodoOpenCount={standaloneTodoOpenCount}
              standaloneTodoTodayCount={standaloneTodoTodayCount}
              standaloneTodoShelvedCount={standaloneTodoShelvedCount}
              standaloneTodosSortedLength={standaloneTodosSorted.length}
              standaloneTodosShown={standaloneTodosShown}
              todoListFilter={todoListFilter}
              onChangeTodoListFilter={setTodoListFilter}
              todoDrawerId={todoDrawerId}
              onToggleTodoDrawer={(taskId) =>
                setTodoDrawerId((cur) => (cur === taskId ? null : taskId))
              }
              highlightTodoId={highlightTodoId}
              upgradingStandaloneTodoId={upgradingStandaloneTodoId}
              activatingShelvedTodoId={activatingShelvedTodoId}
              shelvingTodoId={shelvingTodoId}
              sourceBadges={sourceBadges}
              taskStatusTones={taskStatusTones}
              standaloneTodoSwipeableRefs={standaloneTodoSwipeableRefs}
              formatTaskDueText={formatTaskDueText}
              formatFrogAssignDayLabel={formatFrogAssignDayLabel}
              formatFrogAssignedBadgeText={formatFrogAssignedBadgeText}
              getFrogAssignedHint={getFrogAssignedHint}
              onToggleDone={(taskId) => void toggleTaskDone(taskId)}
              onOpenTask={(taskId) => openTask(taskId)}
              onOpenQuickPriority={openQuickPriorityForTodo}
              onLongPressSchedule={(task) => beginSchedulePlaceForTask(task)}
              onBumpCounter={bumpTaskCounterFromList}
              onConfirmActivate={confirmActivateShelvedTodo}
              onConfirmShelve={confirmShelveStandaloneTodo}
              onConfirmCancel={confirmCancelStandaloneTodo}
              onConfirmUncancel={confirmUncancelStandaloneTodo}
              onConfirmDelete={confirmDeleteStandaloneTodo}
              onUpgrade={(taskId) => void handleUpgradeStandaloneTodo(taskId)}
            />
            ) : (
            <TasksProjectsPaneChrome
              tf={tf}
              isDark={isDark}
              projectAnim={projectAnim}
              projectTab={projectTab}
              projectTabs={projectTabs}
              onChangeProjectTab={setProjectTab}
              onLongPressTab={(key, label) => openCategoryMenu('project', label, key)}
              primary={primary}
              outline={outline}
              onPrimary={colors.onPrimary}
              shownCount={projectsShownInList.length}
              activeTabCount={projectsInActiveTab.length}
              onPressNewProject={() =>
                router.push(
                  projectTab === 'all'
                    ? '/add-project'
                    : { pathname: '/add-project', params: { categoryId: projectTab } },
                )
              }
              projectListFilter={projectListFilter}
              onChangeProjectListFilter={setProjectListFilter}
              hideCompletedProjectTasks={hideCompletedProjectTasks}
              onHideCompletedProjectTasksChange={onHideCompletedProjectTasksChange}
              inboxStats={inboxStats}
              inboxInnerFilter={inboxInnerFilter}
              onInboxInnerFilterChange={setInboxInnerFilter}
              inboxSearchQuery={inboxSearchQuery}
              onInboxSearchChange={setInboxSearchQuery}
            />
            )}
            </View>
          </View>
          </>
        }
        ListEmptyComponent={
          secondaryPane === 'projects' && projectListFlatItems.length === 0 ? (
            <TasksProjectListEmpty
              projectTab={projectTab}
              inboxInnerFilterNotAll={inboxInnerFilter !== 'all'}
              inboxSearchActive={!!inboxSearchQuery.trim()}
              hasProjectsInActiveTab={projectsInActiveTab.length > 0}
              soft={soft}
              outline={outline}
              textSecondary={colors.textSecondary}
            />
          ) : undefined
        }
        ListFooterComponent={<View style={{ height: glassTabBarContentInset(insets.bottom) + mainScrollKeyboardPad }} />}
        renderItem={({ item: listItem }) => (
          <TasksProjectListItem
            item={listItem}
            projectTab={projectTab}
            tf={tf}
            isDark={isDark}
            colors={colors}
            taskUi={taskUi}
            card={card}
            swipeBg={swipeBg}
            outline={outline}
            outlineVariant={outlineVariant}
            primary={primary}
            secondary={secondary}
            tertiary={tertiary}
            error={error}
            success={success}
            projectDoneSurface={projectDoneSurface}
            projectCancelledSurface={projectCancelledSurface}
            logicalTodayYmd={logicalTodayYmd}
            projectTaskTreeMap={projectTaskTreeMap}
            projectLockMap={projectLockMap}
            projectCategoryMap={projectCategoryMap}
            projectListTasksByProjectId={projectListTasksByProjectId}
            projectListFilter={projectListFilter}
            hideCompletedProjectTasks={hideCompletedProjectTasks}
            expandedProjectIds={expandedProjectIds}
            collapsedTaskIds={collapsedTaskIds}
            projectHabitProgressById={projectHabitProgressById}
            lifeRoadMap={lifeRoadTitleById}
            sourceBadges={sourceBadges}
            onOpenCompletionLog={(id) =>
              router.push({
                pathname: '/project-completion-log/[id]',
                params: { id },
              })
            }
            onOpenInboxProject={(id) => setInboxDetailProjectId(id)}
            onRestoreInboxProject={(project) => void reopenProjectFromList(project)}
            onDeleteInboxProject={confirmDeleteInboxProject}
            onOpenProject={(id) => openProject(id)}
            onOpenQuickAddTask={openQuickAddTaskForProject}
            onOpenQuickPriority={openQuickPriorityForProject}
            onProjectLongPressForSchedule={handleProjectLongPressForSchedule}
            onProjectCompleteToggle={handleProjectCompleteToggle}
            onConfirmActivateProject={confirmActivateProjectWorkflow}
            onConfirmShelveProject={confirmShelveProject}
            onConfirmCancelProject={confirmCancelProject}
            onToggleProjectExpand={toggleProjectExpand}
            onToggleTaskCollapse={toggleTaskCollapse}
            onToggleTaskDone={(id) => void toggleTaskDone(id)}
            onOpenTask={(id) => openTask(id)}
            onProjectTaskLocked={alertProjectTaskLocked}
            onLongPressTask={(task, projectName) => beginSchedulePlaceForTask(task, projectName)}
            onBumpTaskCounter={bumpTaskCounterFromList}
            onChangeHideCompleted={onHideCompletedProjectTasksChange}
            onApplyProjectCounterMutation={applyProjectCounterMutation}
            formatFrogAssignedBadgeText={formatFrogAssignedBadgeText}
            formatFrogAssignDayLabel={formatFrogAssignDayLabel}
            getFrogAssignedHint={getFrogAssignedHint}
            formatTaskPriority={formatTaskPriority}
            formatTaskPriorityShort={formatTaskPriorityShort}
            getTaskPriorityColor={getTaskPriorityColor}
            formatProjectDueText={formatProjectDueText}
            projectAvatarEmoji={projectAvatarEmoji}
            sortTaskTree={sortTaskTree}
            filterProjectListTaskTree={filterProjectListTaskTree}
            areAllLeafTasksInTreeDone={areAllLeafTasksInTreeDone}
            getProjectTreeTaskProgress={getProjectTreeTaskProgress}
          />
        )}
      />
            </Animated.View>
          </Animated.View>
        ) : null}

          {showTasksSkeleton ? (
            <HomeSkeletonShell
              pending={tasksFullPageSkeletonPending}
              mounted={tasksSkeletonMounted}
              opacity={tasksSkeletonOpacity}
              backgroundColor={bg}
              style={{ gap: Spacing['4xl'] }}
            >
              <TasksHeatmapSkeleton colors={colors} cardBg={card} />
              <TasksStandaloneSectionSkeleton colors={colors} cardBg={card} />
              <TasksHabitSectionSkeleton colors={colors} cardBg={card} habitItemWidth={habitGridItemWidth} />
              <TasksProjectsSectionSkeleton colors={colors} cardBg={card} />
              <View style={{ height: 46 }} />
            </HomeSkeletonShell>
          ) : null}
      </View>

      <TasksMutationOverlay
        label={mutationOverlayLabel}
        colors={colors}
        primary={primary}
        modalCardBg={modalCardBg}
      />

      <TasksSubHabitModal
        modal={subHabitModal}
        togglingId={subHabitTogglingId}
        colors={colors}
        taskUi={taskUi}
        outline={outline}
        primary={primary}
        secondary={secondary}
        error={error}
        success={success}
        modalCardBg={modalCardBg}
        touchTarget={touchTarget}
        maxFontScale={maxFontScale}
        onClose={() => setSubHabitModal(null)}
        onToggleSub={(subId) => void handleSubHabitToggle(subId)}
        onConfirmClean={() => void handleSubHabitConfirmClean()}
      />

      <QuickPrioritySheet
        target={prioritySheetTarget}
        onClose={() => setPrioritySheetTarget(null)}
        onSelect={(priority) => {
          const target = prioritySheetTarget;
          if (!target) return;
          void applyQuickPriority(target, priority);
        }}
      />

      <InboxArchiveDetailSheet
        visible={!!inboxDetailProject}
        project={inboxDetailProject}
        progress={
          inboxDetailProject
            ? getProjectTreeTaskProgress(projectTaskTreeMap[inboxDetailProject.id] ?? [])
            : { total: 0, done: 0, ratio: 0 }
        }
        todayYmd={logicalTodayYmd}
        tf={tf}
        isDark={isDark}
        onClose={() => setInboxDetailProjectId(null)}
        onRestore={() => {
          if (!inboxDetailProject) return;
          const target = inboxDetailProject;
          setInboxDetailProjectId(null);
          Alert.alert('恢复项目', `确定将「${target.name}」移出收集箱并恢复为待办吗？`, [
            { text: '取消', style: 'cancel' },
            { text: '恢复', onPress: () => void reopenProjectFromList(target) },
          ]);
        }}
        onOpenFull={() => {
          if (!inboxDetailProject) return;
          const id = inboxDetailProject.id;
          setInboxDetailProjectId(null);
          router.push({ pathname: '/edit-project', params: { id } });
        }}
        onDeleteDetails={() => {
          if (!inboxDetailProject) return;
          const target = inboxDetailProject;
          setInboxDetailProjectId(null);
          confirmDeleteInboxProject(target);
        }}
      />

      <TasksCategoryMenuModal
        visible={categoryModalVisible}
        activeCategoryLabel={activeCategoryLabel}
        colors={colors}
        outline={outline}
        primary={primary}
        secondary={secondary}
        tertiary={tertiary}
        error={error}
        modalCardBg={modalCardBg}
        onClose={closeCategoryMenu}
        onCreate={() => openCategoryEditor('新建分类')}
        onSort={() => {
          closeCategoryMenu();
          router.push({ pathname: '/category-sort', params: { scope: 'project' } });
        }}
        onEdit={() => {
          if (!activeCategoryId) {
            Alert.alert('提示', '请先长按某个分类进入。');
            return;
          }
          if (activeCategoryId === 'all') {
            Alert.alert('提示', '“全部”不是可编辑分类。');
            return;
          }
          if (activeCategoryId === INBOX_PROJECT_CATEGORY_ID) {
            Alert.alert('提示', '“收集箱”是内置分类，不能改名。');
            return;
          }
          const fallbackName = scopedCategories.find((c) => c.id === activeCategoryId)?.name ?? '';
          openCategoryEditor('修改分类', categoryInputValue || fallbackName, activeCategoryId);
        }}
        onDelete={removeCategory}
      />

      <TasksCategoryEditorModal
        visible={categoryEditorVisible}
        title={categoryEditorTitle}
        value={categoryInputValue}
        colors={colors}
        outline={outline}
        outlineVariant={outlineVariant}
        soft={soft}
        primary={primary}
        modalCardBg={modalCardBg}
        onChangeValue={setCategoryInputValue}
        onClose={closeCategoryEditor}
        onConfirm={() => void saveCategory()}
      />

      <TasksAiEntryShell
        habitNudgeVisible={aiHabitNudgeOpen}
        onCloseHabitNudge={() => setAiHabitNudgeOpen(false)}
        todayYmd={logicalTodayYmd}
        habitNudgeItems={habitSections
          .flatMap((s) => s.items)
          .filter((h) => !isHabitGridItemCompletedToday(h, logicalTodayYmd))
          .map((h) => ({
            id: h.id,
            name: h.name,
            kind: h.kind,
            today_count: h.todayCount,
            daily_goal: h.dailyGoal ?? 1,
            streak: 0,
          }))}
        onOpenHabit={(id) => router.push({ pathname: '/habit-detail', params: { habitId: id } })}
        taskFromImageVisible={aiTaskFromImageOpen}
        onCloseTaskFromImage={() => setAiTaskFromImageOpen(false)}
        onTaskFromImageCreated={() => {
          markPageDirty();
          void reloadPage(true);
        }}
      />

    </SafeAreaView>
  );
}
