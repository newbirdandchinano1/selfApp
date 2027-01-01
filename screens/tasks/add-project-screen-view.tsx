/**
 * AddProjectScreenView 纯展示（2.G.8）。
 * 新建项目 — 对齐设计稿 shot 17
 * 名称校验抖动 · 依赖不合法 toast · FoldRiseIn 入场 · 创建成功
 */
import { ComposerTopBar } from '@/components/composer';
import { ReviewCreateRefHost } from '@/components/review';
import { AddProjectHeroPane } from '@/components/tasks/add-project-hero-pane';
import { AddProjectConfigPane } from '@/components/tasks/add-project-config-pane';
import { AddProjectRewardNotesPane } from '@/components/tasks/add-project-reward-notes-pane';
import { AddProjectFooterPane } from '@/components/tasks/add-project-footer-pane';
import { addProjectFormStyles as styles } from '@/components/tasks/add-project-form.styles';
import type { AddProjectScreenModel } from '@/hooks/tasks/use-add-project-screen';
import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function AddProjectScreenView(model: AddProjectScreenModel) {
  const {
    acceptanceItems,
    allProjects,
    colors,
    createProjectRecord,
    creating,
    deadlineText,
    entityIcon,
    foldAnimate,
    foldCardBg,
    foldCardBorder,
    fonts,
    footPad,
    habitsLoading,
    handleTitleChange,
    isDark,
    isLongTermProject,
    lockNonUrgentPriority,
    logicalTodayYmd,
    noteImageUris,
    notes,
    onToggleLongTerm,
    openSchedulePicker,
    prerequisiteProjectIds,
    priority,
    progressCounters,
    progressHabitBindings,
    progressHabitSections,
    projectsLoading,
    refreshControl,
    reminderText,
    repeatText,
    rewardN,
    rewardPointsText,
    router,
    selectedCategoryLabel,
    setAcceptanceItems,
    setEntityIcon,
    setNoteImageUris,
    setNotes,
    setPrerequisiteProjectIds,
    setPriority,
    setProgressCounters,
    setProgressHabitBindings,
    setRewardPointsText,
    tf,
    title,
    titleInputRef,
    titleMax,
    titleShakeX,
  } = model;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <ComposerTopBar
        title="新建项目"
        subtitle="优先级 · 依赖 · 日程"
        onBack={() => router.back()}
        onSubmit={() => void createProjectRecord()}
        submitting={creating}
        submitLabel="创建"
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[styles.foldContent, { paddingBottom: 110 + footPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AddProjectHeroPane
            animate={foldAnimate}
            foldCardBg={foldCardBg}
            foldCardBorder={foldCardBorder}
            titleShakeX={titleShakeX}
            titleInputRef={titleInputRef}
            entityIcon={entityIcon}
            onChangeIcon={setEntityIcon}
            title={title}
            onChangeTitle={handleTitleChange}
            titleMax={titleMax}
            creating={creating}
            ink={tf.ink}
            faint={tf.faint}
            pond={tf.pond}
            onPond={tf.onPond}
            titleFontFamily={fonts.serif}
            categoryLabel={selectedCategoryLabel}
          />

          <AddProjectConfigPane
            animate={foldAnimate}
            foldCardBg={foldCardBg}
            foldCardBorder={foldCardBorder}
            priority={priority}
            onChangePriority={setPriority}
            lockNonUrgentPriority={lockNonUrgentPriority}
            prerequisiteProjectIds={prerequisiteProjectIds}
            onChangePrerequisiteProjectIds={setPrerequisiteProjectIds}
            allProjects={allProjects}
            projectsLoading={projectsLoading}
            progressHabitBindings={progressHabitBindings}
            onChangeProgressHabitBindings={setProgressHabitBindings}
            progressHabitSections={progressHabitSections}
            habitsLoading={habitsLoading}
            progressCounters={progressCounters}
            onChangeProgressCounters={setProgressCounters}
            logicalTodayYmd={logicalTodayYmd}
            deadlineText={deadlineText}
            reminderText={reminderText}
            repeatText={repeatText}
            openSchedulePicker={openSchedulePicker}
            isLongTermProject={isLongTermProject}
            onToggleLongTerm={onToggleLongTerm}
            ink={tf.ink}
            ink2={tf.ink2}
            faint={tf.faint}
            pond={tf.pond}
            frog={tf.frog}
            line2={tf.line2}
            surfaceLow={isDark ? colors.input : '#F1EDE1'}
            surfaceLowest={isDark ? colors.surface : tf.card}
            isDark={isDark}
            outline={tf.muted}
          />

          <AddProjectRewardNotesPane
            animate={foldAnimate}
            foldCardBg={foldCardBg}
            foldCardBorder={foldCardBorder}
            isLongTermProject={isLongTermProject}
            rewardPointsText={rewardPointsText}
            onChangeRewardPointsText={setRewardPointsText}
            rewardN={rewardN}
            monoFontFamily={fonts.mono}
            acceptanceItems={acceptanceItems}
            onChangeAcceptanceItems={setAcceptanceItems}
            notes={notes}
            onChangeNotes={setNotes}
            noteImageUris={noteImageUris}
            onChangeNoteImageUris={setNoteImageUris}
            creating={creating}
            ink2={tf.ink2}
            faint={tf.faint}
            frog={tf.frog}
            onPond={tf.onPond}
            line2={tf.line2}
            noteSurfaceColor={isDark ? colors.input : '#F1EDE1'}
          />
        </ScrollView>

        <AddProjectFooterPane
          creating={creating}
          onCreate={() => void createProjectRecord()}
          footPad={footPad}
          paper={tf.paper}
          pond={tf.pond}
          onPond={tf.onPond}
          faint={tf.faint}
        />
      </KeyboardAvoidingView>
      <ReviewCreateRefHost />
    </SafeAreaView>
  );
}
