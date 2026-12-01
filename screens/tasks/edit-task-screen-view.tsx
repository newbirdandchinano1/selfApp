/**
 * edit-task 纯展示（2.G.3）。数据与回调来自 useEditTaskScreen。
 * Model 为宽 Record；本文件为 JSX 薄壳，关闭检查避免 setter 回调隐式 any 噪音。
 */
// @ts-nocheck
import { ComposerTopBar } from '@/components/composer';
import { AddSubtaskSheet } from '@/components/entity-form';
import {
  acceptanceChecklistToLines,
  createEmptyAcceptanceItem,
  linesToAcceptanceChecklist,
} from '@/lib/acceptance-criteria';
import { EditTaskFooterPane } from '@/components/tasks/edit-task-footer-pane';
import { EditTaskHeroPane } from '@/components/tasks/edit-task-hero-pane';
import { EditTaskMorePane } from '@/components/tasks/edit-task-more-pane';
import { EditTaskNotesPane } from '@/components/tasks/edit-task-notes-pane';
import { EditTaskSchedulePriorityPane } from '@/components/tasks/edit-task-schedule-priority-pane';
import { EditTaskSubtasksPane } from '@/components/tasks/edit-task-subtasks-pane';
import type { EditTaskScreenModel } from '@/hooks/tasks/use-edit-task-screen';
import { editTaskScreenStyles as styles } from '@/screens/tasks/edit-task-screen.styles';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/hooks/bridges/tasks-logical-day';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type EditTaskScreenViewProps = EditTaskScreenModel;

export function EditTaskScreenView(m: EditTaskScreenViewProps) {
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
  } = m;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <ComposerTopBar
        title={loading ? '加载中' : '编辑任务'}
        subtitle="修改会影响项目进度"
        onBack={handleBackPress}
        onSubmit={handleSavePress}
        submitting={formBusy}
        submitLabel="保存"
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[styles.foldContent, { paddingBottom: 96 + footPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {loading && !taskSnapshot ? (
            <View style={styles.editLoading}>
              <ActivityIndicator size="large" color={tf.frog} />
              <Text style={[styles.loadingText, { color: tf.faint }]}>加载任务…</Text>
            </View>
          ) : (
            <>
              <Animated.View
                pointerEvents={isDirty ? 'auto' : 'none'}
                style={[
                  styles.dirtyBar,
                  {
                    opacity: dirtyOpacity,
                    backgroundColor: isDark ? tf.amber2 : '#F8ECD7',
                    borderColor: isDark ? tf.scoreBorder : '#E8CDA2',
                  },
                ]}>
                <View style={[styles.dirtyDot, { backgroundColor: tf.amber }]} />
                <Text style={[styles.dirtyText, { color: tf.amberInk }]}>有未保存的修改 · 返回会询问</Text>
              </Animated.View>

              <EditTaskHeroPane
                animate={foldAnimate}
                loading={loading}
                formBusy={formBusy}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                entityIcon={entityIcon}
                onChangeIcon={setEntityIcon}
                title={title}
                onChangeTitle={setTitle}
                titleFontFamily={fonts.serif}
                status={status}
                onStatusChipPress={handleStatusChipPress}
                ink={tf.ink}
                faint={tf.faint}
              />

              <EditTaskSchedulePriorityPane
                animate={foldAnimate}
                loading={loading}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                status={status}
                scheduleBtnBg={isDark ? colors.input : 'rgba(255,255,255,0.55)'}
                deadlineText={deadlineText}
                reminderText={reminderText}
                repeatText={repeatText}
                inheritsProjectSchedule={inheritsProjectSchedule}
                onOpenSchedule={openSchedulePicker}
                inheritsProjectPriority={inheritsProjectPriority}
                projectPriorityLabel={projectPriorityLabel}
                priority={priority}
                onChangePriority={setPriority}
                lockNonUrgent={lockNonUrgentPriority}
                ink2={tf.ink2}
                faint={tf.faint}
                lily2={tf.lily2}
              />

              <EditTaskNotesPane
                animate={foldAnimate}
                loading={loading}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                isLongTermTask={isLongTermTask}
                onToggleLongTerm={(next) => {
                  if (next) {
                    setAcceptanceItems((prev) => {
                      const hasText = prev.some((i) => i.text.trim());
                      if (hasText) return prev;
                      const fromNote = linesToAcceptanceChecklist(note);
                      return fromNote.length > 0 ? fromNote : [createEmptyAcceptanceItem()];
                    });
                    setNote('');
                    setNoteImageUris([]);
                  } else {
                    setNote((prev) => prev.trim() || acceptanceChecklistToLines(acceptanceItems));
                    setAcceptanceItems([createEmptyAcceptanceItem()]);
                  }
                  setIsLongTermTask(next);
                }}
                acceptanceItems={acceptanceItems}
                onChangeAcceptanceItems={setAcceptanceItems}
                note={note}
                onChangeNote={setNote}
                noteImageUris={noteImageUris}
                onChangeNoteImageUris={setNoteImageUris}
                ink2={tf.ink2}
                faint={tf.faint}
                frog={tf.frog}
                onPond={tf.onPond}
                line2={tf.line2}
                noteSurfaceColor={isDark ? colors.input : '#F1EDE1'}
              />

              <EditTaskSubtasksPane
                animate={foldAnimate}
                loading={loading}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                taskFrogAssigned={taskFrogAssigned}
                subtasks={subtasks}
                incompleteSubtaskCount={incompleteSubtaskCount}
                onOpenAddSubtask={openAddSubtask}
                onOpenSubtask={openEditSubtask}
                ink2={tf.ink2}
                faint={tf.faint}
                frog={tf.frog}
                onPond={tf.onPond}
                monoFontFamily={fonts.mono}
              />

              <EditTaskMorePane
                animate={foldAnimate}
                loading={loading}
                foldCardBg={foldCardBg}
                foldCardBorder={foldCardBorder}
                moreOpen={moreOpen}
                onToggleMore={() => setMoreOpen((v) => !v)}
                moreSummary={moreSummary}
                parentTask={parentTask}
                onPickParentTask={() =>
                  router.push({
                    pathname: '/pick-parent-task',
                    params: {
                      taskId,
                      source: pickParentTaskSource,
                      currentParentId: parentTask?.id ?? taskSnapshot?.parent_task_id ?? '',
                    },
                  })
                }
                projectName={projectName}
                projectScheduleHint={projectScheduleHint}
                rewardN={rewardN}
                rewardPointsText={rewardPointsText}
                onChangeRewardPointsText={setRewardPointsText}
                monoFontFamily={fonts.mono}
                boundHabitIds={boundHabitIds}
                onChangeBoundHabitIds={setBoundHabitIds}
                habitSections={habitSections}
                habitsLoading={habitsLoading}
                progressCounters={progressCounters}
                onChangeProgressCounters={setProgressCounters}
                logicalTodayYmd={getLogicalLocalYmd(new Date(), getDayBoundarySync())}
                ink2={tf.ink2}
                faint={tf.faint}
                frog={tf.frog}
                muted={tf.muted}
                isDark={isDark}
                surfaceLow={isDark ? colors.input : '#F1EDE1'}
                surfaceLowest={isDark ? colors.surfaceSubtle : '#FFFCF5'}
              />

              <EditTaskFooterPane
                animate={foldAnimate}
                formBusy={formBusy}
                isDark={isDark}
                onDelete={removeTask}
                clay={tf.clay}
                clay2={tf.clay2}
              />
            </>
          )}
        </ScrollView>

        <View style={[styles.foldFoot, { paddingBottom: footPad }]}>
          <Pressable
            onPress={handleSavePress}
            disabled={formBusy}
            style={({ pressed }) => [
              styles.foldPrimary,
              {
                backgroundColor: tf.pond,
                opacity: formBusy ? 0.65 : pressed ? 0.9 : 1,
              },
            ]}>
            {saving ? (
              <ActivityIndicator color={tf.onPond} />
            ) : (
              <>
                <MaterialIcons name="check" size={16} color={tf.onPond} />
                <Text style={[styles.foldPrimaryText, { color: tf.onPond }]}>保存修改</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <AddSubtaskSheet
        visible={addSubtaskOpen}
        onClose={() => setAddSubtaskOpen(false)}
        onSubmit={createSubtaskFromDraft}
        parentTitle={title}
        parentPriority={taskSnapshot?.priority ?? 0}
        progressDone={subtasks.filter((s) => s.done).length}
        progressTotal={subtasks.length}
        dateLimit={subtaskDateLimit}
        defaultSchedule={inheritedSubtaskSchedule}
        lockSchedule={inheritsProjectSchedule}
        scheduleSource={addSubtaskSource}
      />
    </SafeAreaView>
  );
}
