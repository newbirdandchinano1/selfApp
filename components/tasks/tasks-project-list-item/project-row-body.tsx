import { FoldProgressBar } from '@/components/tasks/fold-progress-bar';
import { FoldProgressRing } from '@/components/tasks/fold-progress-ring';
import { ScalePressable } from '@/components/ui/scale-pressable';
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { ProjectHabitProgressBlock } from '@/components/projects/ProjectHabitProgressBlock';
import { ProgressCounterTrackBlock } from '@/components/progress/ProgressCounterTrackBlock';
import { ProjectRoadLinkBar } from '@/components/life-road/ProjectRoadLinkBar';
import type { NotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import type { ProjectLockInfo } from '@/lib/repositories/projects/project-prerequisites';
import type { ProjectRow } from '@/hooks/bridges/repositories/projects/project.types';
import {
  formatProjectStatusLabel,
  normalizeProjectStatus,
} from '@/hooks/bridges/repositories/projects/project.types';
import type { ProjectProgressHabitsEvaluation } from '@/hooks/bridges/repositories/projects/project-progress-habits';
import {
  bumpProgressCounter,
  evaluateProgressCounters,
  setProgressCounterCurrent,
  undoLastProgressCounterChange,
} from '@/hooks/bridges/repositories/progress/progress-counters';
import { EntityListIcon } from '@/components/tasks/entity-list-icon';
import { NoteImageLightbox } from '@/components/tasks/note-image-attach';
import { formatPoints } from '@/lib/reward-points';
import { formatYmdCN } from '@/lib/date';
import { parseNoteImageUris } from '@/lib/memo/note-image-extra';
import { getProjectScheduleYmdBounds } from '@/hooks/bridges/repositories/projects/project-schedule-status';
import type { AppPalette } from '@/constants/design-tokens';
import type { getTaskUiColors } from '@/constants/design-tokens';
import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ProjectCounterMutate } from './types';
import { rowStyles } from './styles';

export type ProjectRowBodyProps = {
  project: ProjectRow;
  tf: TaskFoldPalette;
  isDark: boolean;
  colors: AppPalette;
  taskUi: ReturnType<typeof getTaskUiColors>;
  outline: string;
  primary: string;
  secondary: string;
  tertiary: string;
  error: string;
  success: string;
  logicalTodayYmd: string;
  sourceBadges: NotificationSourceBadges;
  projectCardBg: string;
  projectAccent: string;
  filterMatchKind: string;
  filterMatchLabel: string;
  isLocked: boolean;
  isCompleted: boolean;
  isCancelledProject: boolean;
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
  lifeWeekKey: string | null;
  children?: React.ReactNode;
  isLongTermProject: boolean;
  hasReminder: boolean;
  hasRepeat: boolean;
  projectRewardPoints: number;
  projectRewardBadgeBg: string;
  dueDateLabel: string | null | undefined;
  dueYmd: string | null;
  rangeEndYmd: string | null;
  isRangeSchedule: boolean;
  todayYmd: string;
  lockInfo: ProjectLockInfo | undefined;
  progress: { total: number; done: number; ratio: number };
  /** 项目总进度（计数轨 + 子任务平均）；无可计入轨时为 null */
  overallProgressRatio: number | null;
  hasAnyTasks: boolean;
  isExpanded: boolean;
  showHabitProgress: boolean;
  habitProgress: ProjectProgressHabitsEvaluation | null;
  showCounterProgress: boolean;
  counterProgress: ReturnType<typeof evaluateProgressCounters>;
  getFrogAssignedHint: (extraData: string | null, todayYmd: string, hint?: string) => string;
  formatTaskPriority: (priority: number) => string;
  formatTaskPriorityShort: (priority: number) => string;
  getTaskPriorityColor: (priority: number, isDark: boolean) => string;
  formatProjectDueText: (dueYmd: string, todayYmd: string) => string;
  projectAvatarEmoji: (name: string, extraData?: string | null) => string;
  onOpenProject: (id: string) => void;
  onProjectLongPressForSchedule: (project: ProjectRow) => void;
  onProjectCompleteToggle: (project: ProjectRow) => void;
  onOpenQuickAddTask: (project: ProjectRow) => void;
  onOpenQuickPriority: (project: ProjectRow) => void;
  onToggleProjectExpand: (id: string) => void;
  onApplyProjectCounterMutation: (id: string, mutate: ProjectCounterMutate) => void | Promise<void>;
  onProjectTaskLocked?: (lockInfo: ProjectLockInfo | undefined) => void;
};

export function ProjectRowBody(props: ProjectRowBodyProps) {
  const {
    project, tf, isDark, colors, taskUi, outline, primary, secondary, tertiary, error, success,
    logicalTodayYmd, sourceBadges, projectCardBg, projectAccent, filterMatchKind, filterMatchLabel, isLocked,
    isCompleted, isCancelledProject, isArchived, isScheduleExpired, isScheduleNotStarted, hasFrogAssignment,
    frogAbandonedToday, frogAssignedBadgeText,
    showProjectCheck, doneMuted, categoryLabel, noteText, lifeBetTitle, lifeRoadId, lifeWeekKey,
    isLongTermProject, hasReminder, hasRepeat, projectRewardPoints, projectRewardBadgeBg,
    dueDateLabel, dueYmd, rangeEndYmd, isRangeSchedule, todayYmd, lockInfo, progress,
    overallProgressRatio, hasAnyTasks,
    isExpanded, showHabitProgress, habitProgress, showCounterProgress, counterProgress,
    getFrogAssignedHint, formatTaskPriority, formatTaskPriorityShort, getTaskPriorityColor,
    formatProjectDueText, projectAvatarEmoji, onOpenProject, onProjectLongPressForSchedule,
    onProjectCompleteToggle, onOpenQuickAddTask, onOpenQuickPriority, onToggleProjectExpand,
    onApplyProjectCounterMutation, onProjectTaskLocked, children,
  } = props;

  const [notePreviewOpen, setNotePreviewOpen] = React.useState(false);
  const projectNoteImageUris = parseNoteImageUris(project.extra_data);
  const projectNoteImageUri = projectNoteImageUris[0] ?? null;

  return (
                    <View
                      style={[
                        rowStyles.projectCard,
                        {
                          backgroundColor: projectCardBg,
                          borderColor:
                            filterMatchKind !== 'none'
                              ? tf.pond
                              : isLocked
                                ? taskUi.hairlineMutedStrong
                                : isCancelledProject
                                  ? taskUi.dangerWashBorder
                                  : isCompleted
                                    ? taskUi.successWashLine
                                    : taskUi.hairline,
                          borderWidth:
                            filterMatchKind !== 'none' ? 1.5 : StyleSheet.hairlineWidth,
                          opacity: hasFrogAssignment && !isCompleted ? 0.72 : 1,
                        },
                      ]}>
                  <InboxSourceDot
                    visible={sourceBadges.hasEntity('project', project.id)}
                    size={8}
                    style={{ top: 10, right: 10 }}
                  />
                  <View
                    pointerEvents="none"
                    style={[
                      rowStyles.projectAccentBar,
                      {
                        backgroundColor: isScheduleExpired
                          ? tf.rose
                          : filterMatchKind === 'task'
                            ? tf.pond
                            : filterMatchKind === 'project' || filterMatchKind === 'both'
                              ? tf.frog
                              : isCancelledProject
                                ? tf.rose
                                : isCompleted
                                  ? tf.sage
                                  : (project.priority ?? 0) >= 4
                                    ? tf.rose
                                    : (project.priority ?? 0) >= 2
                                      ? tf.sun
                                      : tf.frog,
                        width: filterMatchKind !== 'none' ? 4 : undefined,
                      },
                    ]}
                  />
                  <ScalePressable
                    onPress={() => onOpenProject(project.id)}
                    onLongPress={() => onProjectLongPressForSchedule(project)}
                    delayLongPress={380}
                    hitSlop={6}
                    scaleTo={0.988}
                    style={rowStyles.projectHeadPressable}
                    accessibilityHint={getFrogAssignedHint(
                      project.extra_data,
                      logicalTodayYmd,
                      '长按可将项目或任务放入日程时间线',
                    )}>
                  <View style={rowStyles.projectHead}>
                    <View style={rowStyles.projectHeadLeft}>
                      {showProjectCheck ? (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onProjectCompleteToggle(project);
                          }}
                          hitSlop={8}
                          accessibilityRole="checkbox"
                          accessibilityLabel={
                            isLocked && !isCompleted
                              ? '项目已锁定，暂不可完成'
                              : isCompleted
                                ? `恢复项目 ${project.name}`
                                : `完成项目 ${project.name}`
                          }
                          accessibilityState={{
                            disabled: isLocked && !isCompleted,
                            checked: isCompleted,
                          }}
                          style={({ pressed }) => [
                            rowStyles.projectIconWrap,
                            {
                              backgroundColor: isLocked
                                ? taskUi.hairlineMuted
                                : isCancelledProject
                                  ? taskUi.dangerWash
                                  : isCompleted
                                    ? taskUi.successWashStrong
                                    : taskUi.primaryWash,
                            },
                            pressed && { opacity: 0.75 },
                          ]}>
                          {isLocked && !isCompleted ? (
                            <MaterialIcons name="lock" size={16} color={projectAccent} />
                          ) : isCancelledProject ? (
                            <MaterialIcons name="block" size={16} color={projectAccent} />
                          ) : isCompleted ? (
                            <MaterialIcons name="check" size={16} color={projectAccent} />
                          ) : (
                            <MaterialIcons
                              name="check"
                              size={14}
                              color={outline}
                              style={{ opacity: 0.35 }}
                            />
                          )}
                        </Pressable>
                      ) : (
                        <View
                          style={[rowStyles.projectIconWrap, { backgroundColor: 'transparent' }]}
                          accessibilityElementsHidden
                          importantForAccessibility="no"
                        />
                      )}
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation?.();
                          onOpenQuickPriority(project);
                        }}
                        onLongPress={
                          projectNoteImageUris.length > 0
                            ? () => setNotePreviewOpen(true)
                            : undefined
                        }
                        delayLongPress={350}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={`设置优先级 ${project.name}`}
                        accessibilityHint={
                          projectNoteImageUris.length > 0
                            ? '长按可放大查看备注图片'
                            : undefined
                        }
                        style={({ pressed }) => [
                          rowStyles.projectAvatar,
                          {
                            backgroundColor: projectNoteImageUri
                              ? 'transparent'
                              : isScheduleExpired
                                ? tf.rose2
                                : isCancelledProject
                                  ? tf.rose2
                                  : isCompleted
                                    ? tf.lily2
                                    : (project.priority ?? 0) >= 3
                                      ? tf.sun2
                                      : tf.lily2,
                            opacity: pressed ? 0.82 : 1,
                          },
                        ]}>
                        <EntityListIcon
                          emoji={projectAvatarEmoji(project.name, project.extra_data)}
                          noteImageUris={projectNoteImageUris}
                          emojiStyle={rowStyles.projectAvatarEmoji}
                        />
                      </Pressable>
                      {projectNoteImageUris.length > 0 ? (
                        <NoteImageLightbox
                          uris={projectNoteImageUris}
                          initialIndex={0}
                          visible={notePreviewOpen}
                          onClose={() => setNotePreviewOpen(false)}
                        />
                      ) : null}
                      <View style={rowStyles.projectHeadMainColumn}>
                        <View style={rowStyles.projectTitleRow}>
                          <View style={rowStyles.projectTitleWrap}>
                            <Text
                              style={[
                                rowStyles.projectTitle,
                                {
                                  color: isScheduleExpired
                                    ? error
                                    : isCancelledProject
                                      ? error
                                      : isLocked || isCompleted || hasFrogAssignment
                                        ? doneMuted
                                        : colors.text,
                                  fontWeight: isScheduleExpired || isCancelledProject ? '800' : '700',
                                },
                                // 放弃≠完成：不要划掉标题，避免在窄行里被徽章挤没
                                isCompleted && !isCancelledProject && rowStyles.projectTitleDone,
                                isCompleted && !isCancelledProject && Platform.OS === 'android'
                                  ? rowStyles.projectTitleDoneAndroid
                                  : null,
                              ]}
                              numberOfLines={1}>
                              {project.name}
                            </Text>
                          </View>
                          {filterMatchLabel ? (
                            <View
                              style={[
                                rowStyles.projectFilterHitChip,
                                {
                                  backgroundColor:
                                    filterMatchKind === 'task' ? tf.sage2 : tf.lily2,
                                },
                              ]}>
                              <Text
                                style={{
                                  fontSize: 9,
                                  fontWeight: '800',
                                  color: tf.pond,
                                }}>
                                {filterMatchLabel}
                              </Text>
                            </View>
                          ) : null}
                          {hasFrogAssignment && !isCompleted ? (
                            <View
                              style={[
                                rowStyles.projectDoneBadge,
                                {
                                  backgroundColor: frogAbandonedToday
                                    ? taskUi.dangerWash
                                    : taskUi.primaryWash,
                                  borderColor: frogAbandonedToday
                                    ? taskUi.dangerWashBorder
                                    : taskUi.primaryWashBorder,
                                },
                              ]}>
                              <MaterialIcons
                                name={frogAbandonedToday ? 'block' : 'event-available'}
                                size={12}
                                color={frogAbandonedToday ? error : primary}
                              />
                              <Text
                                style={[
                                  rowStyles.projectDoneBadgeText,
                                  { color: frogAbandonedToday ? error : primary },
                                ]}>
                                {frogAssignedBadgeText}
                              </Text>
                            </View>
                          ) : isScheduleExpired ? (
                            <View
                              style={[
                                rowStyles.projectDoneBadge,
                                {
                                  backgroundColor: taskUi.dangerWash,
                                  borderColor: taskUi.dangerWashBorder,
                                },
                              ]}>
                              <MaterialIcons name="report-problem" size={12} color={error} />
                              <Text style={[rowStyles.projectDoneBadgeText, { color: error, fontWeight: '800' }]}>
                                已过期
                              </Text>
                            </View>
                          ) : isLocked ? (
                            <View
                              style={[
                                rowStyles.projectDoneBadge,
                                {
                                  backgroundColor: taskUi.hairlineMuted,
                                  borderColor: taskUi.hairlineMutedStrong,
                                },
                              ]}>
                              <MaterialIcons name="lock" size={12} color={outline} />
                              <Text style={[rowStyles.projectDoneBadgeText, { color: outline }]}>待解锁</Text>
                            </View>
                          ) : isCancelledProject ? (
                            <View
                              style={[
                                rowStyles.projectDoneBadge,
                                {
                                  backgroundColor: taskUi.dangerWash,
                                  borderColor: taskUi.dangerWashBorder,
                                },
                              ]}>
                              <MaterialIcons name="block" size={12} color={error} />
                              <Text style={[rowStyles.projectDoneBadgeText, { color: error }]}>
                                已放弃
                              </Text>
                            </View>
                          ) : isCompleted ? (
                            <View
                              style={[
                                rowStyles.projectDoneBadge,
                                {
                                  backgroundColor: taskUi.successWashStrong,
                                  borderColor: taskUi.successWashBorder,
                                },
                              ]}>
                              <MaterialIcons name="verified" size={12} color={success} />
                              <Text style={[rowStyles.projectDoneBadgeText, { color: success }]}>
                                {isArchived ? '已归档' : '已完成'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        {lifeBetTitle ? (
                          <ProjectRoadLinkBar
                            caption={lifeBetTitle}
                            monthGoalId={lifeRoadId || null}
                          />
                        ) : null}
                        <View style={rowStyles.projectSubRow}>
                          <View
                            style={[
                              rowStyles.projectMetaChip,
                              {
                                backgroundColor: isScheduleExpired
                                  ? taskUi.dangerWash
                                  : isCompleted
                                    ? taskUi.hairlineMuted
                                    : isDark
                                      ? `${primary}28`
                                      : `${primary}14`,
                                borderColor: isScheduleExpired
                                  ? taskUi.dangerWashBorder
                                  : isCompleted
                                    ? taskUi.hairlineMutedBorder
                                    : isDark
                                      ? `${primary}44`
                                      : `${primary}30`,
                              },
                            ]}>
                            <MaterialIcons
                              name={isScheduleExpired ? 'event-busy' : 'event'}
                              size={13}
                              color={
                                isScheduleExpired ? error : isCompleted ? doneMuted : primary
                              }
                            />
                            <Text
                              style={[
                                rowStyles.projectMetaChipText,
                                {
                                  color: isScheduleExpired
                                    ? error
                                    : isCompleted
                                      ? doneMuted
                                      : primary,
                                  fontWeight: isScheduleExpired ? '800' : '700',
                                },
                              ]}
                              numberOfLines={1}>
                              {dueDateLabel
                                ? isScheduleExpired
                                  ? isRangeSchedule && rangeEndYmd
                                    ? `已于 ${formatYmdCN(rangeEndYmd)} 过期`
                                    : dueYmd
                                      ? `已于 ${formatYmdCN(dueYmd)} 过期`
                                      : `已于 ${dueDateLabel} 过期`
                                  : isRangeSchedule
                                    ? dueDateLabel
                                    : dueYmd
                                      ? formatProjectDueText(dueYmd, logicalTodayYmd)
                                      : `截止 ${dueDateLabel}`
                                : '无截止日期'}
                            </Text>
                          </View>
                          <View
                            style={[
                              rowStyles.projectMetaChip,
                              {
                                backgroundColor: isCompleted
                                  ? taskUi.hairlineMuted
                                  : isDark
                                    ? `${tertiary}28`
                                    : `${tertiary}14`,
                                borderColor: isCompleted
                                  ? taskUi.hairlineMutedBorder
                                  : isDark
                                    ? `${tertiary}44`
                                    : `${tertiary}30`,
                              },
                            ]}>
                            <MaterialIcons
                              name="folder"
                              size={13}
                              color={isCompleted ? doneMuted : tertiary}
                            />
                            <Text
                              style={[
                                rowStyles.projectMetaChipText,
                                { color: isCompleted ? doneMuted : tertiary },
                              ]}
                              numberOfLines={1}>
                              {categoryLabel}
                            </Text>
                          </View>
                          {isLongTermProject ? (
                            <View
                              style={[
                                rowStyles.projectMetaChip,
                                {
                                  backgroundColor: isCompleted
                                    ? taskUi.hairlineMuted
                                    : isDark
                                      ? `${secondary}28`
                                      : `${secondary}14`,
                                  borderColor: isCompleted
                                    ? taskUi.hairlineMutedBorder
                                    : isDark
                                      ? `${secondary}44`
                                      : `${secondary}30`,
                                },
                              ]}
                              accessibilityLabel="长期项目">
                              <MaterialIcons
                                name="timelapse"
                                size={13}
                                color={isCompleted ? doneMuted : secondary}
                              />
                              <Text
                                style={[
                                  rowStyles.projectMetaChipText,
                                  { color: isCompleted ? doneMuted : secondary },
                                ]}
                                numberOfLines={1}>
                                长期
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        {isLocked && (lockInfo?.unmetPrerequisiteNames.length ?? 0) > 0 ? (
                          <Text style={[rowStyles.projectLockHint, { color: outline }]} numberOfLines={2}>
                            等待前置：{lockInfo!.unmetPrerequisiteNames.join('、')}（完成后解锁，暂不可分配青蛙）
                          </Text>
                        ) : null}
                        {isScheduleNotStarted ? (
                          <Text style={[rowStyles.projectLockHint, { color: outline }]} numberOfLines={2}>
                            计划将于{' '}
                            {formatYmdCN(
                              lockInfo?.scheduleStartYmd ??
                                getProjectScheduleYmdBounds(project).startYmd ??
                                '',
                            )}{' '}
                            开始，到达前暂不可分配青蛙
                          </Text>
                        ) : null}
                        {noteText ? (
                          <View
                            style={[
                              rowStyles.projectNoteRow,
                              {
                                borderTopColor: taskUi.treeLine,
                              },
                            ]}>
                            <MaterialIcons name="notes" size={14} color={outline} style={rowStyles.projectNoteIcon} />
                            <Text
                              style={[rowStyles.projectNoteText, { color: colors.textSecondary }]}
                              numberOfLines={2}>
                              {noteText}
                            </Text>
                          </View>
                        ) : null}
                        <View style={rowStyles.projectMetaRow}>
                          {!isCompleted ? (() => {
                            const normalized = normalizeProjectStatus(project.status);
                            const statusLabel = formatProjectStatusLabel(normalized);
                            const statusColor =
                              normalized === 'shelved' || normalized === 'blocked'
                                ? taskUi.priorityP3
                                : normalized === 'doing'
                                  ? secondary
                                  : outline;
                            const statusIcon =
                              normalized === 'shelved'
                                ? 'inventory-2'
                                : normalized === 'blocked'
                                  ? 'block'
                                  : normalized === 'doing'
                                    ? 'play-circle-filled'
                                    : 'radio-button-unchecked';
                            return (
                              <View
                                style={[
                                  rowStyles.projectMetaChip,
                                  {
                                    backgroundColor: isDark ? `${statusColor}28` : `${statusColor}14`,
                                    borderColor: isDark ? `${statusColor}44` : `${statusColor}30`,
                                  },
                                ]}>
                                <MaterialIcons
                                  name={statusIcon}
                                  size={13}
                                  color={statusColor}
                                />
                                <Text style={[rowStyles.projectMetaChipText, { color: statusColor }]}>
                                  {statusLabel}
                                </Text>
                              </View>
                            );
                          })() : null}
                          {(project.priority ?? 0) >= 1
                            ? (() => {
                                const projectPriority = project.priority ?? 0;
                                const priorityLabel = formatTaskPriority(projectPriority);
                                const priorityColor = isCompleted
                                  ? doneMuted
                                  : getTaskPriorityColor(projectPriority, isDark);
                                if (!priorityLabel) return null;
                                return (
                                  <View
                                    style={[
                                      rowStyles.projectMetaChip,
                                      {
                                        backgroundColor: isDark
                                          ? `${priorityColor}28`
                                          : `${priorityColor}14`,
                                        borderColor: isDark
                                          ? `${priorityColor}44`
                                          : `${priorityColor}40`,
                                      },
                                    ]}>
                                    <MaterialIcons name="flag" size={13} color={priorityColor} />
                                    <Text
                                      style={[rowStyles.projectMetaChipText, { color: priorityColor }]}
                                      numberOfLines={1}>
                                      {priorityLabel}
                                    </Text>
                                  </View>
                                );
                              })()
                            : null}
                          {hasReminder ? (
                            <View
                              style={[
                                rowStyles.projectMetaChip,
                                {
                                  backgroundColor: isCompleted
                                    ? taskUi.hairlineMuted
                                    : isDark
                                      ? `${primary}28`
                                      : `${primary}14`,
                                  borderColor: isCompleted
                                    ? taskUi.hairlineMutedBorder
                                    : isDark
                                      ? `${primary}44`
                                      : `${primary}30`,
                                },
                              ]}>
                              <MaterialIcons
                                name="notifications-active"
                                size={13}
                                color={isCompleted ? doneMuted : primary}
                              />
                              <Text
                                style={[
                                  rowStyles.projectMetaChipText,
                                  { color: isCompleted ? doneMuted : primary },
                                ]}>
                                提醒
                              </Text>
                            </View>
                          ) : null}
                          {hasRepeat ? (
                            <View
                              style={[
                                rowStyles.projectMetaChip,
                                {
                                  backgroundColor: isCompleted
                                    ? taskUi.hairlineMuted
                                    : isDark
                                      ? `${primary}28`
                                      : `${primary}14`,
                                  borderColor: isCompleted
                                    ? taskUi.hairlineMutedBorder
                                    : isDark
                                      ? `${primary}44`
                                      : `${primary}30`,
                                },
                              ]}>
                              <MaterialIcons
                                name="repeat"
                                size={13}
                                color={isCompleted ? doneMuted : primary}
                              />
                              <Text
                                style={[
                                  rowStyles.projectMetaChipText,
                                  { color: isCompleted ? doneMuted : primary },
                                ]}>
                                重复
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        {overallProgressRatio != null ? (
                          <View style={{ marginTop: 6 }}>
                            <FoldProgressBar
                              ratio={overallProgressRatio}
                              colorFrom={
                                isScheduleExpired || isCancelledProject ? '#E3B39C' : '#A9C184'
                              }
                              colorTo={
                                isScheduleExpired || isCancelledProject
                                  ? tf.rose
                                  : isCompleted
                                    ? tf.sage
                                    : tf.frog
                              }
                            />
                          </View>
                        ) : null}
                        {showHabitProgress ? (
                          <ProjectHabitProgressBlock
                            evaluation={habitProgress!}
                            muted={tf.muted}
                            faint={tf.faint}
                            ink={isCompleted ? doneMuted : tf.ink}
                            trackAccentFrom={
                              isScheduleExpired || isCancelledProject ? '#E3B39C' : '#A9C184'
                            }
                            trackAccentTo={
                              isScheduleExpired || isCancelledProject
                                ? tf.rose
                                : isCompleted
                                  ? tf.sage
                                  : tf.frog
                            }
                          />
                        ) : null}
                        {showCounterProgress ? (
                          <ProgressCounterTrackBlock
                            evaluation={counterProgress}
                            muted={tf.muted}
                            faint={tf.faint}
                            ink={isCompleted ? doneMuted : tf.ink}
                            primary={tf.frog}
                            surface={tf.card}
                            surfaceLow={isDark ? colors.input : '#F1EDE1'}
                            trackAccentFrom={
                              isScheduleExpired || isCancelledProject ? '#E3B39C' : '#7BA3C9'
                            }
                            trackAccentTo={
                              isScheduleExpired || isCancelledProject
                                ? tf.rose
                                : isCompleted
                                  ? tf.sage
                                  : '#4F7FA8'
                            }
                            interactive={!isCompleted}
                            disabled={isCompleted}
                            actions={{
                              onBump: (counterId, delta) => {
                                void onApplyProjectCounterMutation(project.id, (counters) =>
                                  bumpProgressCounter(
                                    counters,
                                    counterId,
                                    delta,
                                    logicalTodayYmd,
                                  ),
                                );
                              },
                              onSetCurrent: (counterId, value) => {
                                void onApplyProjectCounterMutation(project.id, (counters) =>
                                  setProgressCounterCurrent(
                                    counters,
                                    counterId,
                                    value,
                                    logicalTodayYmd,
                                  ),
                                );
                              },
                              onUndo: (counterId) => {
                                void onApplyProjectCounterMutation(project.id, (counters) =>
                                  undoLastProgressCounterChange(
                                    counters,
                                    counterId,
                                    logicalTodayYmd,
                                  ),
                                );
                              },
                            }}
                          />
                        ) : null}
                      </View>
                    </View>
                    <View style={rowStyles.projectHeadRight}>
                      {overallProgressRatio != null ? (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            if (hasAnyTasks) onToggleProjectExpand(project.id);
                          }}
                          hitSlop={6}
                          accessibilityRole="button"
                          accessibilityLabel={
                            hasAnyTasks
                              ? isExpanded
                                ? '收起任务树'
                                : '展开任务树'
                              : `进度 ${Math.round(overallProgressRatio * 100)}%`
                          }>
                          <FoldProgressRing
                            ratio={overallProgressRatio}
                            size={28}
                            color={
                              isScheduleExpired || isCancelledProject
                                ? tf.rose
                                : isCompleted
                                  ? tf.sage
                                  : tf.frog
                            }
                          />
                        </Pressable>
                      ) : null}
                      {!isCancelledProject && projectRewardPoints !== 0 ? (
                        <View
                          style={[rowStyles.projectRewardBadge, { backgroundColor: projectRewardBadgeBg }]}
                          accessibilityLabel={
                            projectRewardPoints > 0
                              ? `完成项目可获得 ${formatPoints(projectRewardPoints)} 积分`
                              : `完成项目将扣除 ${formatPoints(Math.abs(projectRewardPoints))} 积分`
                          }>
                          <Text style={rowStyles.habitRewardBadgeText}>
                            {projectRewardPoints > 0 ? '+' : ''}
                            {formatPoints(projectRewardPoints)}
                          </Text>
                        </View>
                      ) : null}
                      {!isCancelledProject ? (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            onOpenQuickAddTask(project);
                          }}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={`为「${project.name}」快捷添加任务`}
                          style={({ pressed }) => [
                            rowStyles.projectQuickAddBtn,
                            rowStyles.projectQuickAddBtnBottom,
                            isCompleted && { opacity: 0.55 },
                            pressed && { opacity: 0.75 },
                          ]}>
                          <MaterialIcons name="add-task" size={20} color={isCompleted ? doneMuted : primary} />
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                  </ScalePressable>
                  {children}
                    </View>
  );
}
