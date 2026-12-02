/**
 * AddProjectScreenView 纯展示（2.G.8）。
 */
// @ts-nocheck
/**
 * 新建项目 — 对齐设计稿 shot 17
 * 名称校验抖动 · 依赖不合法 toast · FoldRiseIn 入场 · 创建成功
 */
import { ComposerCategoryModal, ComposerTopBar, taskPriorityKeyToNumber, taskPriorityToKey, type TaskPriorityKey } from '@/components/composer';
import { clampTitle, ENTITY_TITLE_MAX, extractDueDateFromDeadlineText, useComposerSchedule, validateRequiredTitle } from '@/components/entity-form';
import { mergeLifeWeekKeyIntoExtraData } from '@/hooks/bridges/life-road/project-road-link';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { AddProjectHeroPane } from '@/components/tasks/add-project-hero-pane';
import { AddProjectConfigPane } from '@/components/tasks/add-project-config-pane';
import { AddProjectRewardNotesPane } from '@/components/tasks/add-project-reward-notes-pane';
import { AddProjectMonthGoalPane } from '@/components/tasks/add-project-month-goal-pane';
import { AddProjectInitialTasksPane } from '@/components/tasks/add-project-initial-tasks-pane';
import { AddProjectFooterPane } from '@/components/tasks/add-project-footer-pane';
import { AddProjectCreateAfterPane, AddProjectSyncHintPane } from '@/components/tasks/add-project-info-panes';
import { addProjectFormStyles as styles } from '@/components/tasks/add-project-form.styles';
import { bumpNonUrgentToUrgentPriority, isNonUrgentPriorityKey, shouldLockNonUrgentPriority } from '@/hooks/bridges/due-soon-priority-bump';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/hooks/bridges/tasks-logical-day';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { useAppTheme } from '@/hooks/use-app-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { acceptanceChecklistToLines, createEmptyAcceptanceItem, linesToAcceptanceChecklist, mergeAcceptanceChecklistIntoExtraData, type AcceptanceCriterionItem } from '@/lib/acceptance-criteria';
import { toast } from '@/lib/app-feedback';
import { DEFAULT_PROJECT_ICON, mergeIconIntoExtraData } from '@/lib/constants/entity-icon-choices';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { mergeLongTermProjectIntoExtraData } from '@/hooks/bridges/long-term-task';
import { mergeNoteImageUrisIntoExtraData } from '@/lib/memo/note-image-extra';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import { INBOX_PROJECT_CATEGORY_ID, INBOX_PROJECT_CATEGORY_NAME } from '@/hooks/bridges/repositories/projects/constants';
import { filterHabitsForProjectProgressPicker, mergeProgressHabitBindingsIntoExtraData, stampProgressHabitBindingsSinceYmd, validateProgressHabitBindingsForSave, type ProjectProgressHabitBinding } from '@/hooks/bridges/repositories/projects/project-progress-habits';
import { mergeProgressCountersIntoExtraData, stampProgressCountersSinceYmd, validateProgressCountersForSave, type ProgressCounter } from '@/hooks/bridges/repositories/progress/progress-counters';
import { mergePrerequisiteIdsIntoExtraData, validatePrerequisiteSelection } from '@/hooks/bridges/repositories/projects/project-prerequisites';
import { ensureProjectScheduleMetaForSave } from '@/hooks/bridges/repositories/projects/project-schedule-save';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import { mergeRewardPointsIntoExtraData, normalizeRewardPoints } from '@/lib/reward-points';
import { dueDateFromScheduleMeta } from '@/hooks/bridges/schedule-inherit';
import { normalizeRouteParam } from '@/hooks/bridges/schedule-picker-bridge';
import { addProjectEntity, addProjectNameDuplicate, addTaskEntity, bindOwnerNoteImages, ensureOwnerNoteImagesRemote, loadHabitContexts, loadHabits, loadMonthGoals, loadProjectCategories, loadProjects, syncAddProjectCreation } from '@/hooks/tasks/add-project-entity-writes';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AddProjectScreenModel } from '@/hooks/tasks/use-add-project-screen';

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

export function AddProjectScreenView(model: AddProjectScreenModel) {
  const {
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
  } = model;

  return (
<SafeAreaView style={[styles.container, {
  backgroundColor: tf.paper
}]} edges={['left', 'right']}>
      <ComposerTopBar title="新建项目" subtitle="分类 · 优先级 · 依赖 · 日程" onBack={() => router.back()} onSubmit={() => void createProjectRecord()} submitting={creating} submitLabel="创建" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView refreshControl={refreshControl} contentContainerStyle={[styles.foldContent, {
      paddingBottom: 110 + footPad
    }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AddProjectHeroPane animate={foldAnimate} foldCardBg={foldCardBg} foldCardBorder={foldCardBorder} titleShakeX={titleShakeX} titleInputRef={titleInputRef} entityIcon={entityIcon} onChangeIcon={setEntityIcon} title={title} onChangeTitle={handleTitleChange} titleMax={titleMax} creating={creating} ink={tf.ink} ink2={tf.ink2} faint={tf.faint} pond={tf.pond} onPond={tf.onPond} line2={tf.line2} titleFontFamily={fonts.serif} categories={categories} selectedCategoryId={selectedCategoryId} onSelectCategory={setSelectedCategoryId} onOpenCategory={() => setCategoryModalVisible(true)} />

          <AddProjectConfigPane animate={foldAnimate} foldCardBg={foldCardBg} foldCardBorder={foldCardBorder} priority={priority} onChangePriority={setPriority} lockNonUrgentPriority={lockNonUrgentPriority} prerequisiteProjectIds={prerequisiteProjectIds} onChangePrerequisiteProjectIds={setPrerequisiteProjectIds} allProjects={allProjects} projectsLoading={projectsLoading} progressHabitBindings={progressHabitBindings} onChangeProgressHabitBindings={setProgressHabitBindings} progressHabitSections={progressHabitSections} habitsLoading={habitsLoading} progressCounters={progressCounters} onChangeProgressCounters={setProgressCounters} logicalTodayYmd={logicalTodayYmd} deadlineText={deadlineText} reminderText={reminderText} repeatText={repeatText} openSchedulePicker={openSchedulePicker} isLongTermProject={isLongTermProject} onToggleLongTerm={onToggleLongTerm} ink={tf.ink} ink2={tf.ink2} faint={tf.faint} pond={tf.pond} frog={tf.frog} line2={tf.line2} surfaceLow={isDark ? colors.input : '#F1EDE1'} surfaceLowest={isDark ? colors.surface : tf.card} isDark={isDark} outline={tf.muted} />

          <AddProjectRewardNotesPane animate={foldAnimate} foldCardBg={foldCardBg} foldCardBorder={foldCardBorder} isLongTermProject={isLongTermProject} rewardPointsText={rewardPointsText} onChangeRewardPointsText={setRewardPointsText} rewardN={rewardN} monoFontFamily={fonts.mono} acceptanceItems={acceptanceItems} onChangeAcceptanceItems={setAcceptanceItems} notes={notes} onChangeNotes={setNotes} noteImageUris={noteImageUris} onChangeNoteImageUris={setNoteImageUris} creating={creating} ink2={tf.ink2} faint={tf.faint} frog={tf.frog} onPond={tf.onPond} line2={tf.line2} noteSurfaceColor={isDark ? colors.input : '#F1EDE1'} />

          <AddProjectMonthGoalPane animate={foldAnimate} foldCardBg={foldCardBg} foldCardBorder={foldCardBorder} selectedMonthGoalId={selectedMonthGoalId} selectedWeekKey={selectedWeekKey} monthGoals={monthGoals} monthGoalsLoading={monthGoalsLoading} onChangeRoad={value => {
        setSelectedMonthGoalId(value?.monthGoalId ?? null);
        setSelectedWeekKey(value?.weekKey ?? null);
        // 手改周栏时丢掉预填的周目标条目（仅路由新建保留）
        setSelectedWeekGoalId(null);
      }} prefillBanner={monthGoalPrefillBanner} faint={tf.faint} />

          <AddProjectCreateAfterPane animate={foldAnimate} index={5} text="自动生成「收集箱项目」？不会。先加任务，再把叶子任务指派为青蛙；有子任务后项目本身不能再当青蛙实体。" faint={tf.muted} ink2={tf.ink2} />

          <AddProjectInitialTasksPane animate={foldAnimate} foldCardBg={foldCardBg} foldCardBorder={foldCardBorder} creating={creating} initialTasks={initialTasks} priorityShort={priorityShort || null} onStartAdd={startAddInitialTask} onRemove={id => setInitialTasks(prev => prev.filter(item => item.id !== id))} addingInitialTask={addingInitialTask} draftInitialTitle={draftInitialTitle} onChangeDraft={t => setDraftInitialTitle(t.slice(0, 80))} onCommitDraft={commitDraftInitialTask} draftInputRef={draftInitialInputRef} faint={tf.faint} ink2={tf.ink2} pond={tf.pond} line2={tf.line2} />

          <AddProjectCreateAfterPane animate={foldAnimate} index={7} text="项目出现在分类顶部；日程会继承给下属任务；有子任务后项目本身不能再当青蛙实体。" faint={tf.muted} ink2={tf.ink2} />

          <AddProjectSyncHintPane animate={foldAnimate} index={8} faint={tf.faint} ink2={tf.ink2} />
        </ScrollView>

        <AddProjectFooterPane creating={creating} onCreate={() => void createProjectRecord()} footPad={footPad} paper={tf.paper} pond={tf.pond} onPond={tf.onPond} faint={tf.faint} />
      </KeyboardAvoidingView>

      <ComposerCategoryModal visible={categoryModalVisible} title="选择项目分类" selectedId={selectedCategoryId} onClose={() => setCategoryModalVisible(false)} onSelect={setSelectedCategoryId} options={[{
    id: null,
    name: '未分类'
  }, ...selectableProjectCategories.map(item => ({
    id: item.id,
    name: item.name
  }))]} />
    </SafeAreaView>
  );
}
