/**
 * edit-project 纯展示（2.G.2）。数据与回调来自 useEditProjectScreen。
 * Model 为宽 Record；本文件为 JSX 薄壳，关闭检查避免 setter 回调隐式 any 噪音。
 */
// @ts-nocheck
import { ComposerTopBar } from '@/components/composer';
import { extractDueDateFromDeadlineText } from '@/components/entity-form';
import { AiPlanProjectSheet } from '@/components/tasks/ai-plan-project-sheet';
import { EditProjectFooterPane } from '@/components/tasks/edit-project-footer-pane';
import { EditProjectHeroPane } from '@/components/tasks/edit-project-hero-pane';
import { EditProjectMorePane } from '@/components/tasks/edit-project-more-pane';
import { EditProjectNotesPane } from '@/components/tasks/edit-project-notes-pane';
import { EditProjectOverviewPane } from '@/components/tasks/edit-project-overview-pane';
import { EditProjectPriorityPane } from '@/components/tasks/edit-project-priority-pane';
import { EditProjectRoadPane } from '@/components/tasks/edit-project-road-pane';
import { EditProjectTasksPane } from '@/components/tasks/edit-project-tasks-pane';
import {
  acceptanceChecklistToLines,
  createEmptyAcceptanceItem,
  linesToAcceptanceChecklist,
} from '@/lib/acceptance-criteria';
import type { EditProjectScreenModel } from '@/hooks/tasks/use-edit-project-screen';
import { editProjectScreenStyles as styles } from '@/screens/tasks/edit-project-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type EditProjectScreenViewProps = EditProjectScreenModel;

export function EditProjectScreenView(m: EditProjectScreenViewProps) {
  const {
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
  } = m;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <ComposerTopBar
        title={loading ? '加载中' : '项目详情'}
        subtitle={headerSub || '编辑项目'}
        onBack={() => router.back()}
        onSubmit={() => void saveProject()}
        submitting={formBusy}
        submitLabel="保存"
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[styles.foldContent, { paddingBottom: 100 + footPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {loading && !title ? (
            <View style={styles.editLoading}>
              <ActivityIndicator size="large" color={tf.frog} />
              <Text style={{ fontSize: 13, color: tf.faint }}>加载项目…</Text>
            </View>
          ) : (
            <>
              <EditProjectHeroPane
                animate={foldAnimate}
                formBusy={formBusy}
                loading={loading}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                entityIcon={entityIcon}
                onChangeIcon={setEntityIcon}
                title={title}
                onChangeTitle={setTitle}
                titleFontFamily={fonts.serif}
                monoFontFamily={fonts.mono}
                priority={priority}
                prereqFirstLabel={prereqLabels[0] ?? null}
                prereqExtraCount={Math.max(0, prereqLabels.length - 1)}
                progress={progress}
                status={status}
                onStatusChipPress={handleStatusChipPress}
                frogLeafCount={frogLeafCount}
                rewardN={rewardN}
                hasChildTasks={hasChildTasks}
                onPlaceOnSchedule={beginPlaceProjectOnSchedule}
                deadlineText={deadlineText}
                reminderText={reminderText}
                repeatText={repeatText}
                onOpenSchedule={openSchedulePicker}
                selectedCategoryName={selectedCategoryName}
                onOpenCategory={() => setCategoryModalVisible(true)}
                ink2={tf.ink2}
                pond={tf.pond}
                faint={tf.faint}
                frog={tf.frog}
                rose={tf.rose}
              />

              <EditProjectNotesPane
                animate={foldAnimate}
                formBusy={formBusy}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                isLongTermProject={isLongTermProject}
                onChangeLongTerm={(next) => {
                  if (next) {
                    setAcceptanceItems((prev: typeof acceptanceItems) => {
                      const hasText = prev.some((i: (typeof acceptanceItems)[number]) => i.text.trim());
                      if (hasText) return prev;
                      const fromNote = linesToAcceptanceChecklist(notes);
                      return fromNote.length > 0 ? fromNote : [createEmptyAcceptanceItem()];
                    });
                    setNotes('');
                    setNoteImageUris([]);
                  } else {
                    setNotes((prev: string) => prev.trim() || acceptanceChecklistToLines(acceptanceItems));
                    setAcceptanceItems([createEmptyAcceptanceItem()]);
                  }
                  setIsLongTermProject(next);
                }}
                acceptanceItems={acceptanceItems}
                onChangeAcceptanceItems={setAcceptanceItems}
                notes={notes}
                onChangeNotes={setNotes}
                noteImageUris={noteImageUris}
                onChangeNoteImageUris={setNoteImageUris}
                ink2={tf.ink2}
                faint={tf.faint}
                frog={tf.frog}
                onPond={tf.onPond}
                line2={tf.line2}
                noteSurfaceColor={isDark ? colors.input : '#F1EDE1'}
              />

              <EditProjectPriorityPane
                animate={foldAnimate}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                priority={priority}
                onChangePriority={setPriority}
                lockNonUrgent={lockNonUrgentPriority}
              />

              <EditProjectTasksPane
                animate={foldAnimate}
                formBusy={formBusy}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                hideCompletedTasks={hideCompletedTasks}
                onToggleHideCompleted={() => setHideCompletedTasks((v) => !v)}
                displayTaskTree={displayTaskTree}
                rawTaskTreeLength={taskTree.length}
                logicalTodayYmd={logicalTodayYmd}
                collapsedTaskIds={collapsedTaskIds}
                formatDayLabel={formatFrogAssignDayLabel}
                onToggleCollapse={toggleTaskCollapse}
                onToggleDone={(task) => {
                  void toggleTaskDone(task);
                }}
                onOpenTask={(id) => openEditTask(id)}
                onAddTask={openAddTask}
                onAiPlan={openAiPlan}
                projectFrogAssigned={projectFrogAssigned}
                canAiPlan={Boolean(projectId && title.trim())}
                hasChildTasks={hasChildTasks}
                isDark={isDark}
                ink2={tf.ink2}
                faint={tf.faint}
                muted={tf.muted}
                frog={tf.frog}
                line2={tf.line2}
              />

              <EditProjectRoadPane
                animate={foldAnimate}
                formBusy={formBusy}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                selectedMonthGoalId={selectedMonthGoalId}
                selectedWeekKey={selectedWeekKey}
                monthGoals={monthGoals}
                monthGoalsLoading={monthGoalsLoading || loading}
                onChangeRoad={(value) => {
                  setSelectedMonthGoalId(value?.monthGoalId ?? null);
                  setSelectedWeekKey(value?.weekKey ?? null);
                }}
                faint={tf.faint}
              />

              <EditProjectMorePane
                animate={foldAnimate}
                formBusy={formBusy}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                moreOpen={moreOpen}
                onToggleMore={() => setMoreOpen((v) => !v)}
                moreSummary={moreSummary}
                prerequisiteProjectIds={prerequisiteProjectIds}
                onChangePrerequisiteIds={setPrerequisiteProjectIds}
                allProjects={allProjects}
                excludeProjectId={projectId}
                projectsLoading={projectsLoading || loading}
                progressHabitBindings={progressHabitBindings}
                onChangeProgressHabitBindings={setProgressHabitBindings}
                progressHabitSections={progressHabitSections}
                habitsLoading={habitsLoading || loading}
                progressCounters={progressCounters}
                onChangeProgressCounters={setProgressCounters}
                logicalTodayYmd={logicalTodayYmd}
                rewardN={rewardN}
                rewardPointsText={rewardPointsText}
                onChangeRewardPointsText={setRewardPointsText}
                monoFontFamily={fonts.mono}
                ink={tf.ink}
                ink2={tf.ink2}
                faint={tf.faint}
                outline={outline}
                primary={primary}
                surfaceLow={surfaceLow}
                surfaceLowest={surfaceLowest}
                isDark={isDark}
              />

              <EditProjectOverviewPane
                animate={foldAnimate}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                overviewOpen={overviewOpen}
                onToggleOverview={() => setOverviewOpen((v) => !v)}
                overviewSummary={overviewSummary}
                weekPlanItems={weekPlanItems}
                activityFeed={activityFeed}
                onOpenCalendar={() => router.push('/tasks-calendar')}
                onOpenOverviewAll={() => router.push('/tasks-overview')}
                onOpenTask={(id) => openEditTask(id)}
                isDark={isDark}
                ink2={tf.ink2}
                faint={tf.faint}
                frog={tf.frog}
                amber={tf.amber}
                mist={tf.mist}
              />

              <EditProjectFooterPane
                animate={foldAnimate}
                formBusy={formBusy}
                isDark={isDark}
                onDelete={removeProject}
                faint={tf.faint}
                rose={tf.rose}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        transparent
        visible={categoryModalVisible}
        animationType="fade"
        onRequestClose={() => setCategoryModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setCategoryModalVisible(false)}>
          <Pressable
            onPress={() => {}}
            style={[styles.modalCard, { backgroundColor: surfaceLowest, borderColor: outlineVariant }]}>
            <Text style={[styles.modalTitle, { color: tf.ink }]}>选择项目分类</Text>
            <Pressable
              onPress={() => {
                categoryTouchedRef.current = true;
                setSelectedCategoryId(null);
                setCategoryModalVisible(false);
              }}
              style={({ pressed }) => [styles.modalItem, pressed && { opacity: 0.8 }]}>
              <Text style={[styles.modalItemText, { color: tf.ink }]}>未分类</Text>
              {selectedCategoryId === null ? (
                <MaterialIcons name="check" size={18} color={primary} />
              ) : null}
            </Pressable>
            {selectableProjectCategories.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  categoryTouchedRef.current = true;
                  setSelectedCategoryId(item.id);
                  setCategoryModalVisible(false);
                }}
                style={({ pressed }) => [styles.modalItem, pressed && { opacity: 0.8 }]}>
                <Text style={[styles.modalItemText, { color: tf.ink }]}>{item.name}</Text>
                {selectedCategoryId === item.id ? (
                  <MaterialIcons name="check" size={18} color={primary} />
                ) : null}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {saving ? (
        <View
          style={[
            styles.savingOverlay,
            { backgroundColor: isDark ? 'rgba(15,23,42,0.55)' : 'rgba(255,252,245,0.72)' },
          ]}
          pointerEvents="auto">
          <ActivityIndicator size="large" color={primary} />
          <Text style={{ fontSize: 15, fontWeight: '600', color: tf.ink }}>正在保存…</Text>
        </View>
      ) : null}

      <AiPlanProjectSheet
        visible={aiPlanOpen}
        onClose={() => setAiPlanOpen(false)}
        projectId={projectId}
        projectName={title}
        description={notes}
        dueYmd={extractDueDateFromDeadlineText(deadlineText)}
        existingTopTitles={taskTree.map((n) => n.title).filter(Boolean)}
        onCreated={() => {
          void reloadSubtasksOnly();
        }}
      />
    </SafeAreaView>
  );
}
