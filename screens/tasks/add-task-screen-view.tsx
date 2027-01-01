/**
 * add-task 纯展示（2.G.4）。数据与回调来自 useAddTaskScreen。
 */
// @ts-nocheck
import {
    ComposerTopBar,
    taskPriorityKeyToNumber,
    taskPriorityLabel,
    taskPriorityToKey,
    type TaskPriorityKey,
} from '@/components/composer';
import {
  clampTitle,
  ENTITY_TITLE_MAX,
  useComposerSchedule,
  validateRequiredTitle,
} from '@/components/entity-form';
import {
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { ProgressCountersField } from '@/components/progress/ProgressCountersField';
import { ReviewCreateRefHost } from '@/components/review';
import { AcceptanceChecklistEditor } from '@/components/tasks/AcceptanceChecklistEditor';
import { NoteImageAttach } from '@/components/tasks/note-image-attach';
import { RewardPointsStepper } from '@/components/tasks/RewardPointsStepper';
import { TaskFoldPriorityGrid } from '@/components/tasks/task-fold-priority-grid';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import {
  bumpNonUrgentToUrgentPriority,
  isNonUrgentPriorityKey,
  shouldLockNonUrgentPriority,
} from '@/hooks/bridges/due-soon-priority-bump';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/hooks/bridges/tasks-logical-day';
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
import { setAddTaskResult } from '@/hooks/bridges/add-task-bridge';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { toast, Alert, toUserMessage } from '@/lib/app-feedback';
import type { ScheduleMeta } from '@/lib/schedule/meta';
import { parseTaskOneLiner } from '@/hooks/bridges/zhipu-image-parse';
import { formatWriteError } from '@/hooks/bridges/format-write-error';
import {
  frogAssignedBlocksChildMessage,
  hasFrogAssignment,
} from '@/lib/tasks/frog-assignment';
import { mergeLongTermTaskIntoExtraData } from '@/hooks/bridges/long-term-task';
import { preserveFrogAssignFieldsInExtra } from '@/hooks/bridges/standalone-todo-assign-sync';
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
import { AddTaskAiModal } from '@/components/tasks/add-task-ai-modal';
import { EntityIconPickerField } from '@/components/tasks/EntityIconPickerField';
import { addTaskFormStyles as styles } from '@/components/tasks/add-task-form.styles';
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
} from '@/hooks/bridges/schedule-inherit';
import { normalizeRouteParam, type SchedulePickerResult, type PickedScheduleMeta } from '@/hooks/bridges/schedule-picker-bridge';
import { setPendingSchedulePlace } from '@/hooks/bridges/schedule-place-bridge';
import { isStandaloneTodoTask } from '@/hooks/bridges/standalone-todo-task';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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

import type { AddTaskScreenModel } from '@/hooks/tasks/use-add-task-screen';

export type AddTaskScreenViewProps = AddTaskScreenModel;

export function AddTaskScreenView(m: AddTaskScreenViewProps) {
  const {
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
  } = m;

  if (isStandalone) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
        <ComposerTopBar
          title={screenTitle}
          subtitle={topSubtitle}
          onBack={() => router.back()}
          onSubmit={() => void handleCreateTask()}
          submitting={formBusy}
          submitLabel="保存"
        />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView
            refreshControl={refreshControl}
            contentContainerStyle={[styles.foldContent, { paddingBottom: 96 + footPad }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {loadingEdit ? (
              <View style={styles.editLoading}>
                <ActivityIndicator size="large" color={tf.frog} />
                <Text style={[styles.loadingText, { color: tf.faint }]}>加载待办…</Text>
              </View>
            ) : (
              <>
                <FoldRiseIn animate={foldAnimate} index={0} duration={520} staggerMs={42} fromY={10} holdHidden={foldAnimate}>
                  <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
                    <View style={styles.titleRow}>
                      <EntityIconPickerField
                        compact
                        value={entityIcon}
                        onChange={setEntityIcon}
                        fallback={DEFAULT_TODO_ICON}
                        disabled={formBusy}
                        accessibilityLabel="选择待办图标"
                      />
                      <View style={{ flex: 1 }}>
                        <TextInput
                          ref={titleInputRef}
                          value={title}
                          onChangeText={handleTitleChange}
                          placeholder="写下待办名称…"
                          placeholderTextColor={tf.faint}
                          multiline
                          maxLength={titleMaxLength}
                          style={[styles.foldTitleInput, { color: tf.ink, fontFamily: fonts.serif }]}
                        />
                        <Text style={[styles.charCounter, { color: tf.faint }]}>
                          {title.length}/{titleMaxLength} · 标题必填
                        </Text>
                      </View>
                    </View>
                    <View style={styles.foldChipRow}>
                      <Pressable
                        onPress={() => setStandaloneIntent('active')}
                        accessibilityRole="button"
                        accessibilityState={{ selected: standaloneIntent === 'active' }}
                        style={[
                          styles.fchip,
                          standaloneIntent === 'active' && { backgroundColor: tf.pond, borderColor: tf.pond },
                        ]}>
                        <Text
                          style={[
                            styles.fchipText,
                            { color: standaloneIntent === 'active' ? tf.onPond : '#7C897E' },
                          ]}>
                          正常待办
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setStandaloneIntent('shelved')}
                        accessibilityRole="button"
                        accessibilityState={{ selected: standaloneIntent === 'shelved' }}
                        style={[
                          styles.fchip,
                          standaloneIntent === 'shelved' && { backgroundColor: tf.pond, borderColor: tf.pond },
                        ]}>
                        <Text
                          style={[
                            styles.fchipText,
                            { color: standaloneIntent === 'shelved' ? tf.onPond : '#7C897E' },
                          ]}>
                          暂时搁置
                        </Text>
                      </Pressable>
                    </View>
                    {standaloneIntent === 'shelved' ? (
                      <Text style={[styles.standaloneShelvedHint, { color: tf.faint }]}>
                        搁置项会留在待办栏，不能勾选完成；需要时点「激活」变为正常待办。
                      </Text>
                    ) : null}
                    <View style={{ marginTop: 8 }}>
                    </View>
                    {!isEditStandalone ? (
                      <Pressable
                        onPress={() => setAiFillOpen(true)}
                        disabled={formBusy || aiFillBusy}
                        accessibilityRole="button"
                        accessibilityLabel="AI 填入"
                        style={({ pressed }) => [
                          styles.aiFillBtn,
                          {
                            borderColor: tf.line2,
                            backgroundColor: isDark ? colors.input : 'rgba(255,255,255,0.55)',
                            opacity: pressed || formBusy || aiFillBusy ? 0.7 : 1,
                          },
                        ]}>
                        <MaterialIcons name="auto-awesome" size={16} color={tf.frog} />
                        <Text style={[styles.aiFillBtnText, { color: tf.frog }]}>AI 填入</Text>
                        <Text style={[styles.aiFillBtnHint, { color: tf.faint }]}>一句话建待办</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </FoldRiseIn>

                <FoldRiseIn animate={foldAnimate} index={1} duration={520} staggerMs={42} fromY={10} holdHidden={foldAnimate}>
                  <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
                    <TaskFoldPriorityGrid
                      value={priority}
                      onChange={setPriority}
                      lockNonUrgent={lockNonUrgentPriority}
                    />
                  </View>
                </FoldRiseIn>

                {standaloneIntent === 'active' ? (
                  <FoldRiseIn animate={foldAnimate} index={2} duration={520} staggerMs={42} fromY={10} holdHidden={foldAnimate}>
                    <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
                      <Pressable
                        onPress={openSchedulePicker}
                        accessibilityRole="button"
                        accessibilityLabel="设置截止日期"
                        style={({ pressed }) => [
                          styles.calendarbtn,
                          {
                            borderColor: 'rgba(216,205,187,0.8)',
                            backgroundColor: isDark ? colors.input : 'rgba(255,255,255,0.55)',
                            opacity: pressed ? 0.88 : 1,
                          },
                        ]}>
                        <View style={[styles.calic, { backgroundColor: tf.lily2 }]}>
                          <MaterialIcons name="event" size={16} color="#64805D" />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.calMain, { color: '#59685E' }]} numberOfLines={1}>
                            {deadlineText || '设置截止日期'}
                          </Text>
                          <Text style={[styles.calSub, { color: tf.faint }]} numberOfLines={1}>
                            {[reminderText, repeatText].filter(Boolean).join(' · ') ||
                              '指派到日程请在列表长按或入格'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 11, color: '#8C998E' }}>修改 ›</Text>
                      </Pressable>

                    </View>
                  </FoldRiseIn>
                ) : null}

                <FoldRiseIn animate={foldAnimate} index={3} duration={520} staggerMs={42} fromY={10} holdHidden={foldAnimate}>
                  <View style={[styles.fcard, styles.fcardTight, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
                    <View style={styles.frow}>
                      <Text style={[styles.frowLab, { color: '#8A968C' }]}>奖励积分</Text>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: tf.ink2, fontFamily: fonts.mono }}>
                          {rewardN > 0 ? `+${rewardN}` : String(rewardN)}
                        </Text>
                        <Text style={{ fontSize: 10, color: tf.faint }}>完成时结算</Text>
                      </View>
                      <RewardPointsStepper
                        value={rewardPointsText}
                        onChange={setRewardPointsText}
                        monoFontFamily={fonts.mono}
                      />
                    </View>
                    <View
                      style={[
                        styles.frow,
                        {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: 'rgba(232,224,210,0.52)',
                          alignItems: 'flex-start',
                          paddingVertical: 10,
                        },
                      ]}>
                      <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 10 }]}>计数进度</Text>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <ProgressCountersField
                          counters={progressCounters}
                          disabled={formBusy}
                          onChange={setProgressCounters}
                          anchorYmd={getLogicalLocalYmd(new Date(), getDayBoundarySync())}
                          textColor={tf.ink2}
                          outline={tf.muted}
                          placeholderColor={tf.faint}
                          primary={tf.frog}
                          surfaceLow={isDark ? colors.input : '#F1EDE1'}
                          surfaceLowest={isDark ? colors.surfaceSubtle : '#FFFCF5'}
                        />
                      </View>
                    </View>
                    <View
                      style={[
                        styles.frow,
                        {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: 'rgba(232,224,210,0.52)',
                          alignItems: 'flex-start',
                          paddingVertical: 8,
                        },
                      ]}>
                      <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 4 }]}>备注</Text>
                      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                        <TextInput
                          value={note}
                          onChangeText={setNote}
                          placeholder="可选补充说明，下方可贴多图"
                          placeholderTextColor={tf.faint}
                          multiline
                          style={[styles.frowInput, { color: tf.ink2, minHeight: 36 }]}
                        />
                        <NoteImageAttach
                          uris={noteImageUris}
                          onChangeUris={setNoteImageUris}
                          disabled={formBusy}
                          borderColor={tf.line2}
                          mutedColor={tf.faint}
                          surfaceColor={isDark ? colors.input : '#F1EDE1'}
                        />
                      </View>
                    </View>
                  </View>
                </FoldRiseIn>

                <FoldRiseIn animate={foldAnimate} index={4} duration={520} staggerMs={42} fromY={10} holdHidden={foldAnimate}>
                  <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#5B6A5D' }}>更多设置</Text>
                      <Text style={{ fontSize: 10, color: tf.faint }}>可稍后补</Text>
                    </View>
                    <View style={styles.frow}>
                      <Text style={[styles.frowLab, { color: '#8A968C' }]}>提醒</Text>
                      <Text style={[styles.frowVal, { color: tf.ink2 }]} numberOfLines={1}>
                        {reminderText || '未设置'}
                      </Text>
                      <Pressable onPress={openSchedulePicker}>
                        <Text style={{ fontSize: 11, color: '#8C998E' }}>修改 ›</Text>
                      </Pressable>
                    </View>
                    <View
                      style={[
                        styles.frow,
                        { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(232,224,210,0.52)' },
                      ]}>
                      <Text style={[styles.frowLab, { color: '#8A968C' }]}>重复</Text>
                      <Text style={[styles.frowVal, { color: tf.ink2 }]} numberOfLines={1}>
                        {repeatText || '不重复'}
                      </Text>
                    </View>
                    {isEditStandalone ? (
                      <>
                        <Pressable
                          onPress={beginPlaceStandaloneOnSchedule}
                          disabled={formBusy || standaloneIntent === 'shelved'}
                          accessibilityRole="button"
                          accessibilityLabel="放入日程"
                          style={({ pressed }) => [
                            styles.deleteBtn,
                            {
                              marginTop: 10,
                              borderColor: isDark ? 'rgba(127,166,149,0.45)' : 'rgba(95,131,88,0.35)',
                              backgroundColor: isDark ? 'rgba(127,166,149,0.12)' : 'rgba(232,239,217,0.55)',
                              opacity:
                                formBusy || standaloneIntent === 'shelved' ? 0.55 : pressed ? 0.8 : 1,
                            },
                          ]}>
                          <MaterialIcons name="event-available" size={18} color={tf.frog} />
                          <Text style={[styles.deleteText, { color: tf.frog }]}>放入日程</Text>
                        </Pressable>
                        <Pressable
                          onPress={removeStandaloneTodo}
                          disabled={formBusy}
                          accessibilityRole="button"
                          style={({ pressed }) => [
                            styles.deleteBtn,
                            {
                              marginTop: 10,
                              borderColor: isDark ? 'rgba(248,113,113,0.45)' : 'rgba(186,26,26,0.35)',
                              opacity: formBusy ? 0.55 : pressed ? 0.8 : 1,
                            },
                          ]}>
                          <MaterialIcons name="delete-outline" size={18} color={isDark ? '#f87171' : '#ba1a1a'} />
                          <Text style={[styles.deleteText, { color: isDark ? '#f87171' : '#ba1a1a' }]}>删除待办</Text>
                        </Pressable>
                      </>
                    ) : null}
                  </View>
                </FoldRiseIn>

              </>
            )}
          </ScrollView>

          <View style={[styles.foldFoot, { paddingBottom: footPad }]}>
            <Pressable
              onPress={() => void handleCreateTask()}
              disabled={formBusy}
              style={({ pressed }) => [
                styles.foldPrimary,
                {
                  backgroundColor: tf.pond,
                  opacity: formBusy ? 0.65 : pressed ? 0.9 : 1,
                },
              ]}>
              {formBusy ? (
                <ActivityIndicator color={tf.onPond} />
              ) : (
                <>
                  <MaterialIcons name="check" size={16} color={tf.onPond} />
                  <Text style={[styles.foldPrimaryText, { color: tf.onPond }]}>
                    {isEditStandalone ? '保存待办' : '创建待办'}
                  </Text>
                </>
              )}
            </Pressable>
            <View style={[styles.hintline, { justifyContent: 'center', marginTop: 6 }]}>
              <View style={[styles.dotLive, { backgroundColor: tf.sage }]} />
              <Text style={{ fontSize: 10, color: '#99A199' }}>本机草稿已保存 · 联网后同步</Text>
            </View>
          </View>
        </KeyboardAvoidingView>

        <AddTaskAiModal
          visible={aiFillOpen}
          draft={aiFillText}
          busy={aiFillBusy}
          ink={tf.ink}
          faint={tf.faint}
          frog={tf.frog}
          pond={tf.pond}
          onPond={tf.onPond}
          cardBg={isDark ? colors.surface : '#FFFCF5'}
          titleFontFamily={fonts.serif}
          onChangeDraft={setAiFillText}
          onClose={() => {
            if (aiFillBusy) return;
            setAiFillOpen(false);
            setAiFillText('');
          }}
          onSubmit={() => void handleAiFillStandalone()}
        />
        <ReviewCreateRefHost />
      </SafeAreaView>
    );
  }

return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <ComposerTopBar
        title={screenTitle}
        subtitle={topSubtitle}
        onBack={() => router.back()}
        onSubmit={() => void handleCreateTask()}
        submitting={formBusy}
        submitLabel="创建"
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[styles.foldContent, { paddingBottom: 96 + footPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {projectName ? (
            <FoldRiseIn animate={foldAnimate} index={0} duration={520} staggerMs={42} fromY={10} holdHidden={foldAnimate}>
              <View
                style={[
                  styles.fcard,
                  styles.fcardTight,
                  { backgroundColor: inheritBannerBg, borderColor: inheritBannerBorder, paddingVertical: 9 },
                ]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={[styles.projectAvatar, { backgroundColor: tf.lily2 }]}>
                    <Text style={{ fontSize: 13 }}>{entityIcon || '📁'}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#4F6152' }} numberOfLines={1}>
                      {projectName}
                    </Text>
                    <Text style={{ fontSize: 10, color: '#8A988C', marginTop: 2 }} numberOfLines={1}>
                      {inheritsProjectSchedule
                        ? `继承项目日程${deadlineText ? ` · ${deadlineText}` : ''}`
                        : '叶子任务 · 可被指派青蛙'}
                    </Text>
                  </View>
                  <View style={[styles.leafTag, { backgroundColor: tf.lily2 }]}>
                    <Text style={{ fontSize: 10, color: tf.frog, fontWeight: '700' }}>叶子任务</Text>
                  </View>
                </View>
              </View>
            </FoldRiseIn>
          ) : null}

          <FoldRiseIn
            animate={foldAnimate}
            index={projectName ? 1 : 0}
            duration={520}
            staggerMs={42}
            fromY={10}
            holdHidden={foldAnimate}>
            <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
              <View style={styles.titleRow}>
                <EntityIconPickerField
                  compact
                  value={entityIcon}
                  onChange={setEntityIcon}
                  fallback={DEFAULT_TODO_ICON}
                  disabled={formBusy}
                  accessibilityLabel="选择任务图标"
                />
                <View style={{ flex: 1 }}>
                  <TextInput
                    ref={titleInputRef}
                    value={title}
                    onChangeText={handleTitleChange}
                    placeholder="写下任务名称…"
                    placeholderTextColor={tf.faint}
                    multiline
                    maxLength={titleMaxLength}
                    style={[styles.foldTitleInput, { color: tf.ink, fontFamily: fonts.serif }]}
                  />
                  <Text style={[styles.charCounter, { color: tf.faint }]}>
                    {title.length}/{titleMaxLength} · 标题必填
                  </Text>
                </View>
              </View>
              <View style={styles.foldChipRow}>
                <View style={[styles.fchip, { backgroundColor: tf.pond, borderColor: tf.pond }]}>
                  <Text style={[styles.fchipText, { color: tf.onPond }]}>叶子任务</Text>
                </View>
                <Pressable
                  onPress={() => {
                    setIsLongTermTask((v) => {
                      const next = !v;
                      if (next) {
                        // 开启长期：备注行迁移为验收项（若清单为空）
                        setAcceptanceItems((prev) => {
                          const hasText = prev.some((i) => i.text.trim());
                          if (hasText) return prev;
                          const fromNote = linesToAcceptanceChecklist(note);
                          return fromNote.length > 0 ? fromNote : [createEmptyAcceptanceItem()];
                        });
                        setNoteImageUris([]);
                      } else {
                        // 关闭长期：验收文案并入备注（若备注为空）
                        setNote((prev) => {
                          if (prev.trim()) return prev;
                          return acceptanceChecklistToLines(acceptanceItems);
                        });
                        setAcceptanceItems([createEmptyAcceptanceItem()]);
                      }
                      return next;
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isLongTermTask }}
                  style={[
                    styles.fchip,
                    isLongTermTask && { backgroundColor: tf.pond, borderColor: tf.pond },
                  ]}>
                  <MaterialIcons
                    name="timer"
                    size={12}
                    color={isLongTermTask ? tf.onPond : '#7C897E'}
                    style={{ marginRight: 3 }}
                  />
                  <Text
                    style={[
                      styles.fchipText,
                      { color: isLongTermTask ? tf.onPond : '#7C897E' },
                    ]}>
                    长期任务
                  </Text>
                </Pressable>
                <Text style={{ marginLeft: 'auto', fontSize: 10, color: '#A2AAA1', alignSelf: 'center' }}>
                  {isLongTermTask ? '完成可仅结束今日会话' : '可被指派青蛙'}
                </Text>
              </View>
            </View>
          </FoldRiseIn>

          <FoldRiseIn
            animate={foldAnimate}
            index={quickProjectId ? 3 : 2}
            duration={520}
            staggerMs={42}
            fromY={10}
            holdHidden={foldAnimate}>
            <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
              <TaskFoldPriorityGrid
                value={priority}
                onChange={setPriority}
                subtitle={projectName ? '从项目继承，可改' : '四象限优先级'}
                lockNonUrgent={lockNonUrgentPriority}
              />
            </View>
          </FoldRiseIn>

          <FoldRiseIn
            animate={foldAnimate}
            index={quickProjectId ? 4 : 3}
            duration={520}
            staggerMs={42}
            fromY={10}
            holdHidden={foldAnimate}>
            <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
              <Pressable
                onPress={scheduleLocked ? undefined : openSchedulePicker}
                disabled={scheduleLocked}
                accessibilityRole="button"
                accessibilityLabel={scheduleLocked ? '日程已继承项目，不可修改' : '修改日程'}
                style={({ pressed }) => [
                  styles.calendarbtn,
                  {
                    borderColor: 'rgba(216,205,187,0.8)',
                    backgroundColor: isDark ? colors.input : 'rgba(255,255,255,0.55)',
                    opacity: scheduleLocked ? 0.72 : pressed ? 0.88 : 1,
                  },
                ]}>
                <View style={[styles.calic, { backgroundColor: tf.lily2 }]}>
                  <MaterialIcons name="event" size={16} color="#64805D" />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.calMain, { color: '#59685E' }]} numberOfLines={1}>
                    {deadlineText || '设置日期 / 时间'}
                  </Text>
                  <Text style={[styles.calSub, { color: tf.faint }]} numberOfLines={1}>
                    {scheduleLocked
                      ? `继承项目${deadlineText ? ` · ${deadlineText}` : ''}`
                      : [reminderText, repeatText].filter(Boolean).join(' · ') || '提醒 / 重复可选'}
                  </Text>
                </View>
                {scheduleLocked ? (
                  <MaterialIcons name="lock-outline" size={14} color={tf.faint} />
                ) : (
                  <Text style={{ fontSize: 11, color: '#8C998E' }}>修改 ›</Text>
                )}
              </Pressable>

              <View
                style={[
                  styles.frow,
                  { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(232,224,210,0.52)' },
                ]}>
                <Text style={[styles.frowLab, { color: '#8A968C' }]}>奖励积分</Text>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: tf.ink2, fontFamily: fonts.mono }}>
                    {rewardN > 0 ? `+${rewardN}` : String(rewardN)}
                  </Text>
                  <Text style={{ fontSize: 10, color: tf.faint }}>完成时结算</Text>
                </View>
                <RewardPointsStepper
                  value={rewardPointsText}
                  onChange={setRewardPointsText}
                  monoFontFamily={fonts.mono}
                />
              </View>
              <View
                style={[
                  styles.frow,
                  {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: 'rgba(232,224,210,0.52)',
                    alignItems: 'flex-start',
                    paddingVertical: 10,
                  },
                ]}>
                <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 10 }]}>计数进度</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <ProgressCountersField
                    counters={progressCounters}
                    disabled={formBusy}
                    onChange={setProgressCounters}
                    anchorYmd={getLogicalLocalYmd(new Date(), getDayBoundarySync())}
                    textColor={tf.ink2}
                    outline={tf.muted}
                    placeholderColor={tf.faint}
                    primary={tf.frog}
                    surfaceLow={isDark ? colors.input : '#F1EDE1'}
                    surfaceLowest={isDark ? colors.surfaceSubtle : '#FFFCF5'}
                  />
                </View>
              </View>
            </View>
          </FoldRiseIn>

          <FoldRiseIn
            animate={foldAnimate}
            index={quickProjectId ? 5 : 4}
            duration={520}
            staggerMs={42}
            fromY={10}
            holdHidden={foldAnimate}>
            <View style={[styles.fcard, styles.fcardTight, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
              {isLongTermTask ? (
                <View style={{ paddingVertical: 4 }}>
                  <Text style={[styles.frowLab, { color: '#8A968C', marginBottom: 4 }]}>验收标准</Text>
                  <AcceptanceChecklistEditor
                    items={acceptanceItems}
                    onChange={setAcceptanceItems}
                    mode="edit"
                    inkColor={tf.ink2}
                    faintColor={tf.faint}
                    frogColor={tf.frog}
                    onPondColor={tf.onPond}
                    lineColor={tf.line2}
                  />
                  <View style={[styles.hintline, { marginTop: 4 }]}>
                    <MaterialIcons name="info-outline" size={12} color={tf.faint} />
                    <Text style={{ fontSize: 10, color: tf.faint, flex: 1 }}>
                      验收清单提示目标达成，与子任务拆分互不冲突。
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={[styles.frow, { alignItems: 'flex-start', paddingVertical: 8 }]}>
                  <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 4 }]}>备注</Text>
                  <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                    <TextInput
                      value={note}
                      onChangeText={setNote}
                      placeholder="可选补充说明，下方可贴多图"
                      placeholderTextColor={tf.faint}
                      multiline
                      style={[styles.frowInput, { color: tf.ink2, minHeight: 36 }]}
                    />
                    <NoteImageAttach
                      uris={noteImageUris}
                      onChangeUris={setNoteImageUris}
                      disabled={formBusy}
                      borderColor={tf.line2}
                      mutedColor={tf.faint}
                      surfaceColor={isDark ? colors.input : '#F1EDE1'}
                    />
                  </View>
                </View>
              )}
              <View style={styles.hintline}>
                <MaterialIcons name="cruelty-free" size={12} color={tf.frog} />
                <Text style={{ fontSize: 10, color: '#6F856B', flex: 1 }}>
                  保存后可长按任务，放入今日或本周空档。
                </Text>
              </View>
            </View>
          </FoldRiseIn>

          <FoldRiseIn
            animate={foldAnimate}
            index={quickProjectId ? 6 : 5}
            duration={520}
            staggerMs={42}
            fromY={10}
            holdHidden={foldAnimate}>
            <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#5B6A5D' }}>更多</Text>
                <Text style={{ fontSize: 10, color: tf.faint }}>叶子任务默认继承项目设置</Text>
              </View>
              <View style={styles.frow}>
                <Text style={[styles.frowLab, { color: '#8A968C' }]}>提醒</Text>
                <Text style={[styles.frowVal, { color: tf.ink2 }]} numberOfLines={1}>
                  {reminderText || '未设置'}
                </Text>
                <Pressable onPress={scheduleLocked ? undefined : openSchedulePicker} disabled={scheduleLocked}>
                  <Text style={{ fontSize: 11, color: scheduleLocked ? tf.faint : '#8C998E' }}>
                    {scheduleLocked ? '锁定' : '修改 ›'}
                  </Text>
                </Pressable>
              </View>
              <View
                style={[
                  styles.frow,
                  { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(232,224,210,0.52)' },
                ]}>
                <Text style={[styles.frowLab, { color: '#8A968C' }]}>重复</Text>
                <Text style={[styles.frowVal, { color: tf.ink2 }]} numberOfLines={1}>
                  {repeatText || '不重复'}
                </Text>
              </View>
            </View>
          </FoldRiseIn>

        </ScrollView>

        <View style={[styles.foldFoot, { paddingBottom: footPad }]}>
          <Pressable
            onPress={() => void handleCreateTask()}
            disabled={formBusy}
            style={({ pressed }) => [
              styles.foldPrimary,
              {
                backgroundColor: tf.pond,
                opacity: formBusy ? 0.65 : pressed ? 0.9 : 1,
              },
            ]}>
            {formBusy ? (
              <ActivityIndicator color={tf.onPond} />
            ) : (
              <>
                <MaterialIcons name="cruelty-free" size={16} color={tf.onPond} />
                <Text style={[styles.foldPrimaryText, { color: tf.onPond }]}>创建任务</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      <ReviewCreateRefHost />
    </SafeAreaView>
  );
}
