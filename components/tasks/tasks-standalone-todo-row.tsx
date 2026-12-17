import { SwipeActionsReveal } from '@/components/tasks/swipe-actions-reveal';
import {
  TasksStandaloneTodoMetaChips,
  truncateTodoNotePreview,
} from '@/components/tasks/tasks-standalone-todo-meta-chips';
import {
  shouldShowTaskStatusMarker,
  taskStatusMarkerLabel,
  resolveTaskStatusTone,
  type TaskStatusTone,
} from '@/components/tasks/task-status-tag';
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { FoldStampPop } from '@/hooks/fold-motion';
import { ProgressCounterListHint } from '@/components/progress/ProgressCounterListHint';
import {
  Spacing,
  TaskUiColors,
  getTaskPriorityCheckTone,
  getTaskPriorityTone,
  getTaskUiColors,
  type AppPalette,
} from '@/constants/design-tokens';
import { TaskFoldMotion, type TaskFoldPalette } from '@/constants/task-fold-theme';
import { getDeadlineEffectivePriority, resolveTaskDueYmdForPriority } from '@/hooks/bridges/due-soon-priority-bump';
import { getActiveFrogAssignedDates } from '@/lib/tasks/frog-assignment';
import { isFrogAbandonedOn } from '@/hooks/bridges/long-term-task';
import { resolveTaskDisplayIcon } from '@/lib/constants/entity-icon-choices';
import type { TaskRow } from '@/hooks/bridges/repositories/tasks/task.types';
import { isTaskShelvedStatus, isTaskTerminalStatus } from '@/hooks/bridges/repositories/tasks/task.types';
import { formatPoints, parseRewardPointsFromExtraData } from '@/lib/reward-points';
import { isTaskInScheduleGridOnDay } from '@/hooks/bridges/schedule/task-virtual-placement';
import {
  getStandaloneTodoOverdueDisplayYmd,
  isStandaloneTodoOverdue,
  isStandaloneTodoRepeatWaiting,
  isStandaloneTodoTomorrowPreview,
  isTaskOverdueForList,
} from '@/hooks/bridges/standalone-todo-visibility';
import { MaterialIcons } from '@expo/vector-icons';
import type { NotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

type TaskMetaExtra = {
  reminder?: string;
  repeat?: string;
  frogAssignedOn?: string;
};

function parseTaskMeta(extraData: string | null): TaskMetaExtra {
  if (!extraData) return {};
  try {
    const parsed = JSON.parse(extraData) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as TaskMetaExtra;
    }
    return {};
  } catch {
    return {};
  }
}

function getEffectiveTaskPriority(task: TaskRow, logicalTodayYmd: string): number {
  return getDeadlineEffectivePriority(task.priority, {
    todayYmd: logicalTodayYmd,
    dueYmd: resolveTaskDueYmdForPriority(task),
    overdue: isTaskOverdueForList(task, logicalTodayYmd),
  });
}

function formatTaskPriority(priority: number): string {
  if (priority >= 4) return '紧急重要';
  if (priority === 3) return '紧急不重要';
  if (priority === 2) return '不紧急重要';
  if (priority === 1) return '不紧急不重要';
  return '';
}

function trimTaskAcceptanceCriteria(task: Pick<TaskRow, 'description'>): string {
  return (task.description ?? '').trim();
}

export type TasksStandaloneTodoRowProps = {
  task: TaskRow;
  tf: TaskFoldPalette;
  isDark: boolean;
  colors: AppPalette;
  taskUi: ReturnType<typeof getTaskUiColors>;
  primary: string;
  secondary: string;
  outline: string;
  error: string;
  todoListSurface: string;
  logicalTodayYmd: string;
  drawerOpen: boolean;
  highlighted: boolean;
  upgrading: boolean;
  activating: boolean;
  shelving: boolean;
  swipeBusy: boolean;
  sourceBadges: NotificationSourceBadges;
  taskStatusTones: Record<TaskStatusTone, { bg: string; fg: string }>;
  swipeableRef: (methods: SwipeableMethods | null) => void;
  formatTaskDueText: (dueYmd: string, todayYmd: string) => string;
  formatFrogAssignDayLabel: (ymd: string, todayYmd: string) => string;
  formatFrogAssignedBadgeText: (extraData: string | null, todayYmd: string) => string;
  getFrogAssignedHint: (extraData: string | null, todayYmd: string, hint?: string) => string;
  onToggleDrawer: () => void;
  onToggleDone: () => void;
  onOpenTask: () => void;
  onOpenQuickPriority: () => void;
  onLongPressSchedule: () => void;
  onBumpCounter: (counterId: string, delta: number) => void;
  onConfirmActivate: () => void;
  onConfirmShelve: () => void;
  onConfirmCancel: () => void;
  onConfirmUncancel: () => void;
  onConfirmDelete: () => void;
  onUpgrade: () => void;
};

/** 独立待办行：勾选/侧滑/行下抽屉（纯展示；动作经回调）。 */
export function TasksStandaloneTodoRow({
  task: t,
  tf,
  isDark,
  colors,
  taskUi,
  primary,
  secondary,
  outline,
  error,
  todoListSurface,
  logicalTodayYmd,
  drawerOpen,
  highlighted,
  upgrading: isUpgrading,
  activating: isActivating,
  shelving: isShelving,
  swipeBusy,
  sourceBadges,
  taskStatusTones,
  swipeableRef,
  formatTaskDueText,
  formatFrogAssignDayLabel,
  formatFrogAssignedBadgeText,
  getFrogAssignedHint,
  onToggleDrawer,
  onToggleDone,
  onOpenTask,
  onOpenQuickPriority,
  onLongPressSchedule,
  onBumpCounter,
  onConfirmActivate,
  onConfirmShelve,
  onConfirmCancel,
  onConfirmUncancel,
  onConfirmDelete,
  onUpgrade,
}: TasksStandaloneTodoRowProps) {
  const isDone = isTaskTerminalStatus(t.status);
  const isShelved = isTaskShelvedStatus(t.status);
  const frogAssignedDates = getActiveFrogAssignedDates(t.extra_data, logicalTodayYmd);
  const hasManualFrogAssignment = frogAssignedDates.length > 0;
  const frogAbandonedToday = isFrogAbandonedOn(t.extra_data, logicalTodayYmd);
  const inGridToday =
    !isShelved && isTaskInScheduleGridOnDay(t, logicalTodayYmd, logicalTodayYmd);
  const hasFrogAssignment = hasManualFrogAssignment || inGridToday || frogAbandonedToday;
  const frogAssignedBadgeText = formatFrogAssignedBadgeText(t.extra_data, logicalTodayYmd);
  const noteText = (t.note ?? '').trim();
  const acceptanceText = trimTaskAcceptanceCriteria(t);
  const meta = parseTaskMeta(t.extra_data);
  const rewardPoints = parseRewardPointsFromExtraData(t.extra_data);
  const due = t.due_date?.slice(0, 10) ?? '';
  const repeat = (meta.repeat ?? '').trim();
  const reminder = (meta.reminder ?? '').trim();
  const overdue = isStandaloneTodoOverdue(t, logicalTodayYmd);
  const isRepeatWaiting =
    !isDone && !isShelved && isStandaloneTodoRepeatWaiting(t, logicalTodayYmd);
  const isTomorrowPreview =
    !isDone && !isShelved && isStandaloneTodoTomorrowPreview(t, logicalTodayYmd);
  const isDeferredPreview = isRepeatWaiting || isTomorrowPreview;
  const dueDisplayYmd = getStandaloneTodoOverdueDisplayYmd(t);
  const effectivePriority = getEffectiveTaskPriority(t, logicalTodayYmd);
  const checkColor = isDeferredPreview
    ? colors.textMuted
    : getTaskPriorityCheckTone(effectivePriority, isDark);

  /** 状态/重复等仍走灰字；指派、日期、加分改独立标记；备注单独换行。 */
  const todoMetaParts: string[] = [];
  if (t.status === 'cancelled') todoMetaParts.push('已取消 · 可取消放弃');
  else if (isShelved) todoMetaParts.push('暂时搁置 · 不可入格');
  else if (isTomorrowPreview) todoMetaParts.push('明天');
  else if (isRepeatWaiting) todoMetaParts.push('未到执行日');
  else if (frogAbandonedToday) {
    todoMetaParts.push(frogAssignedBadgeText || '已放弃 · 今日');
  } else if (!overdue && !due && !dueDisplayYmd && !hasManualFrogAssignment && !inGridToday) {
    todoMetaParts.push('今天');
  }
  if (repeat) todoMetaParts.push(repeat);
  else if (reminder) todoMetaParts.push(reminder);
  else if (!noteText && acceptanceText) todoMetaParts.push(acceptanceText.slice(0, 24));

  const showSpecialMeta =
    !isDone && !isShelved && t.status !== 'cancelled' && !isTomorrowPreview && !isRepeatWaiting;

  let dateChipLabel: string | null = null;
  let dateChipDanger = false;
  if (showSpecialMeta) {
    if (overdue) {
      dateChipLabel = '已过期';
      dateChipDanger = true;
    } else if (due) {
      dateChipLabel = formatTaskDueText(due, logicalTodayYmd);
    } else if (dueDisplayYmd) {
      dateChipLabel = formatTaskDueText(dueDisplayYmd, logicalTodayYmd);
    }
  }

  let assignChipLabel: string | null = null;
  if (showSpecialMeta && !frogAbandonedToday) {
    if (hasManualFrogAssignment) {
      const assignLabel =
        frogAssignedDates.map((d) => formatFrogAssignDayLabel(d, logicalTodayYmd)).join('、') ||
        frogAssignedBadgeText;
      assignChipLabel = assignLabel ? `已指派 · ${assignLabel}` : '已指派';
    } else if (inGridToday) {
      assignChipLabel = '已指派';
    }
  }

  const pointsChipLabel =
    rewardPoints !== 0 ? `${rewardPoints > 0 ? '+' : ''}${formatPoints(rewardPoints)}` : null;
  const notePreview = truncateTodoNotePreview(noteText);

  const prioLabel = formatTaskPriority(effectivePriority);
  const hasMetaLine = Boolean(prioLabel) || todoMetaParts.length > 0;
  const prioColor = getTaskPriorityTone(effectivePriority, isDark);
  const statusTag = shouldShowTaskStatusMarker(t.status)
    ? (() => {
        const tone = resolveTaskStatusTone(t.status);
        const colorsForTone = taskStatusTones[tone];
        return {
          label: taskStatusMarkerLabel(t.status),
          bg: colorsForTone.bg,
          fg: colorsForTone.fg,
        };
      })()
    : isTomorrowPreview
      ? {
          label: '明天',
          bg: isDark ? tf.paper3 : '#EAE6DC',
          fg: isDark ? tf.muted : '#7E8B81',
        }
      : frogAbandonedToday
        ? {
            label: '已放弃',
            bg: isDark ? tf.rose2 : '#F3E4DF',
            fg: isDark ? tf.rose : '#9A5B4A',
          }
        : hasFrogAssignment
          ? { label: '已入格', bg: tf.sage2, fg: '#36594D' }
          : { label: '未入格', bg: tf.amber2, fg: tf.amberInk };
  const todoIcon = resolveTaskDisplayIcon(t.extra_data);
  const todoIconBg =
    isShelved || isDeferredPreview
      ? isDark
        ? tf.paper3
        : '#EAE6DC'
      : overdue && !isDone
        ? tf.rose2
        : effectivePriority >= 4
          ? tf.rose2
          : effectivePriority >= 3
            ? tf.sun2
            : tf.lily2;

  return (
    <View style={styles.standaloneTodoSwipeWrap}>
      <Swipeable
        ref={swipeableRef}
        overshootRight={false}
        friction={2}
        rightThreshold={40}
        childrenContainerStyle={[styles.standaloneTodoSwipeChild, { backgroundColor: todoListSurface }]}
        renderRightActions={(progress) => {
          const isCancelledTodo = t.status === 'cancelled';
          return (
            <SwipeActionsReveal progress={progress} style={styles.standaloneSwipeActions}>
              {isCancelledTodo ? (
                <Pressable
                  onPress={onConfirmUncancel}
                  disabled={swipeBusy}
                  style={({ pressed }) => [
                    styles.standaloneSwipeUpgrade,
                    { backgroundColor: primary, opacity: pressed ? 0.9 : 1 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`取消放弃 ${t.title}`}>
                  <MaterialIcons name="undo" size={22} color={taskUi.onAccent} />
                  <Text style={styles.standaloneSwipeUpgradeText} numberOfLines={1}>
                    取消放弃
                  </Text>
                </Pressable>
              ) : isShelved ? (
                <Pressable
                  onPress={onConfirmActivate}
                  disabled={swipeBusy}
                  style={({ pressed }) => [
                    styles.standaloneSwipeUpgrade,
                    {
                      backgroundColor: primary,
                      opacity: isActivating ? 0.55 : pressed ? 0.9 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`激活 ${t.title} 为正常待办`}>
                  {isActivating ? (
                    <ActivityIndicator color={taskUi.onAccent} size="small" />
                  ) : (
                    <MaterialIcons name="play-arrow" size={22} color={taskUi.onAccent} />
                  )}
                  <Text style={styles.standaloneSwipeUpgradeText} numberOfLines={1}>
                    激活
                  </Text>
                </Pressable>
              ) : (
                <>
                  {!isDone ? (
                    <>
                      <Pressable
                        onPress={onConfirmShelve}
                        disabled={swipeBusy}
                        style={({ pressed }) => [
                          styles.standaloneSwipeUpgrade,
                          {
                            backgroundColor: outline,
                            opacity: isShelving ? 0.55 : pressed ? 0.9 : 1,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`搁置 ${t.title}`}>
                        {isShelving ? (
                          <ActivityIndicator color={taskUi.onAccent} size="small" />
                        ) : (
                          <MaterialIcons name="inventory-2" size={20} color={taskUi.onAccent} />
                        )}
                        <Text style={styles.standaloneSwipeUpgradeText} numberOfLines={1}>
                          搁置
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={onConfirmCancel}
                        disabled={swipeBusy}
                        style={({ pressed }) => [
                          styles.standaloneSwipeDelete,
                          {
                            backgroundColor: colors.danger,
                            opacity: pressed ? 0.9 : 1,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`放弃 ${t.title}`}>
                        <MaterialIcons name="block" size={20} color={taskUi.onAccent} />
                        <Text style={styles.standaloneSwipeDeleteText} numberOfLines={1}>
                          放弃
                        </Text>
                      </Pressable>
                    </>
                  ) : null}
                  <Pressable
                    onPress={onUpgrade}
                    disabled={swipeBusy}
                    style={({ pressed }) => [
                      styles.standaloneSwipeUpgrade,
                      {
                        backgroundColor: secondary,
                        opacity: isUpgrading ? 0.55 : pressed ? 0.9 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`将 ${t.title} 升级为项目`}>
                    {isUpgrading ? (
                      <ActivityIndicator color={taskUi.onAccent} size="small" />
                    ) : (
                      <MaterialIcons name="upgrade" size={22} color={taskUi.onAccent} />
                    )}
                    <Text style={styles.standaloneSwipeUpgradeText} numberOfLines={1}>
                      升级
                    </Text>
                  </Pressable>
                </>
              )}
              {!isCancelledTodo ? (
                <Pressable
                  onPress={onConfirmDelete}
                  disabled={swipeBusy}
                  style={({ pressed }) => [
                    styles.standaloneSwipeDelete,
                    { backgroundColor: colors.danger, opacity: pressed ? 0.9 : 1 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`删除 ${t.title}`}>
                  <MaterialIcons name="delete-outline" size={22} color={taskUi.onAccent} />
                  <Text style={styles.standaloneSwipeDeleteText} numberOfLines={1}>
                    删除
                  </Text>
                </Pressable>
              ) : null}
            </SwipeActionsReveal>
          );
        }}>
        <View>
          <View
            style={[
              styles.standaloneTodoCard,
              {
                backgroundColor: highlighted
                  ? isDark
                    ? 'rgba(248,236,215,0.22)'
                    : 'rgba(248,236,215,0.55)'
                  : hasFrogAssignment && !isDone
                    ? isDark
                      ? 'rgba(248,236,215,0.14)'
                      : 'rgba(248,236,215,0.38)'
                    : todoListSurface,
                borderTopColor: isDark ? tf.line : 'rgba(232,224,210,0.52)',
                opacity: isDeferredPreview ? 0.55 : 1,
                minHeight: 39,
              },
            ]}>
            {isShelved ? (
              <Pressable
                onPress={onConfirmActivate}
                disabled={swipeBusy}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`激活 ${t.title}`}
                style={({ pressed }) => [
                  styles.habitTick,
                  {
                    backgroundColor: tf.pond,
                    borderColor: tf.pond,
                    opacity: isActivating ? 0.55 : pressed ? 0.88 : 1,
                  },
                ]}>
                {isActivating ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <MaterialIcons name="play-arrow" size={14} color="#fff" />
                )}
              </Pressable>
            ) : (
              <Pressable
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                onPress={onToggleDone}
                disabled={isShelved}
                accessibilityRole="button"
                accessibilityLabel={isDone ? '标记为未完成' : '标记为已完成'}>
                <FoldStampPop active={isDone} durationMs={TaskFoldMotion.stampPop}>
                  <View
                    style={[
                      styles.habitTick,
                      isDone
                        ? { backgroundColor: checkColor, borderColor: checkColor }
                        : { borderColor: isDark ? tf.line : '#C9D2C2' },
                    ]}>
                    <MaterialIcons
                      name="check"
                      size={12}
                      color={isDone ? '#fff' : isDark ? tf.muted : '#C9D2C2'}
                    />
                  </View>
                </FoldStampPop>
              </Pressable>
            )}
            <Pressable
              onPress={onOpenQuickPriority}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`设置优先级 ${t.title}`}
              style={({ pressed }) => [
                styles.habitCardIconWrap,
                { backgroundColor: todoIconBg, opacity: pressed ? 0.82 : 1 },
              ]}>
              <Text style={styles.habitCardIcon}>{todoIcon}</Text>
              <InboxSourceDot visible={sourceBadges.hasEntity('task', t.id)} size={7} />
            </Pressable>
            <Pressable
              style={[styles.habitCardBody, { flex: 1 }]}
              onPress={onOpenTask}
              onLongPress={() => {
                if (!isDone && !isShelved) onLongPressSchedule();
              }}
              delayLongPress={TaskFoldMotion.todoLongPress}
              accessibilityHint={
                !isDone && !isShelved
                  ? '长按可预选入格'
                  : getFrogAssignedHint(t.extra_data, logicalTodayYmd)
              }>
              <Text
                style={[
                  styles.habitCardTitle,
                  {
                    color: overdue && !isShelved && !isDone ? error : tf.ink2,
                    textDecorationLine: isDone ? 'line-through' : 'none',
                    opacity: isDone ? 0.55 : isShelved ? 0.82 : 1,
                  },
                ]}
                numberOfLines={1}>
                {t.title}
              </Text>
              {hasMetaLine ? (
                <Text style={[styles.habitCardMeta, { color: tf.faint }]} numberOfLines={1}>
                  {prioLabel ? (
                    <>
                      <Text style={{ color: prioColor, fontWeight: '700' }}>P {prioLabel}</Text>
                      {todoMetaParts.length > 0 ? ' · ' : ''}
                    </>
                  ) : null}
                  {todoMetaParts.join(' · ')}
                </Text>
              ) : null}
              <TasksStandaloneTodoMetaChips
                tf={tf}
                isDark={isDark}
                primary={primary}
                error={error}
                dateChipLabel={dateChipLabel}
                dateChipDanger={dateChipDanger}
                assignChipLabel={assignChipLabel}
                pointsChipLabel={pointsChipLabel}
                notePreview={notePreview}
              />
              <ProgressCounterListHint
                extraData={t.extra_data}
                logicalTodayYmd={logicalTodayYmd}
                muted={tf.muted}
                primary={tf.frog}
                ink={tf.ink2}
                surfaceLow={isDark ? colors.input : '#F1EDE1'}
                disabled={isDone || isShelved}
                onBump={!isDone && !isShelved ? onBumpCounter : undefined}
              />
            </Pressable>
            <View
              style={[
                styles.todoStatTag,
                { backgroundColor: statusTag.bg, height: 18, paddingHorizontal: 6 },
              ]}>
              <Text style={[styles.todoStatTagText, { color: statusTag.fg, fontSize: 9 }]}>
                {statusTag.label}
              </Text>
            </View>
            <Pressable
              hitSlop={8}
              onPress={onToggleDrawer}
              accessibilityRole="button"
              accessibilityLabel={`更多操作 ${t.title}`}
              style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, padding: 2 }]}>
              <MaterialIcons name="more-horiz" size={18} color={tf.muted} />
            </Pressable>
          </View>
          {drawerOpen ? (
            <View style={styles.todoActionDrawer}>
              {!isDone && !isShelved ? (
                <Pressable
                  onPress={() => {
                    onToggleDrawer();
                    onUpgrade();
                  }}
                  disabled={swipeBusy}
                  style={({ pressed }) => [
                    styles.todoActionChip,
                    {
                      backgroundColor: isDark ? tf.paper3 : '#F4EFE2',
                      opacity: isUpgrading ? 0.55 : pressed ? 0.85 : 1,
                    },
                  ]}>
                  <MaterialIcons name="north-east" size={12} color={tf.muted} />
                  <Text style={[styles.todoActionChipText, { color: '#7E8B81' }]}>升级为项目</Text>
                </Pressable>
              ) : null}
              {isShelved ? (
                <Pressable
                  onPress={() => {
                    onToggleDrawer();
                    onConfirmActivate();
                  }}
                  disabled={swipeBusy}
                  style={({ pressed }) => [
                    styles.todoActionChip,
                    {
                      backgroundColor: isDark ? tf.paper3 : '#F4EFE2',
                      opacity: isActivating ? 0.55 : pressed ? 0.85 : 1,
                    },
                  ]}>
                  <MaterialIcons name="play-arrow" size={12} color={tf.muted} />
                  <Text style={[styles.todoActionChipText, { color: '#7E8B81' }]}>激活</Text>
                </Pressable>
              ) : !isDone ? (
                <Pressable
                  onPress={() => {
                    onToggleDrawer();
                    onConfirmShelve();
                  }}
                  disabled={swipeBusy}
                  style={({ pressed }) => [
                    styles.todoActionChip,
                    {
                      backgroundColor: isDark ? tf.paper3 : '#F4EFE2',
                      opacity: isShelving ? 0.55 : pressed ? 0.85 : 1,
                    },
                  ]}>
                  <MaterialIcons name="schedule" size={12} color={tf.muted} />
                  <Text style={[styles.todoActionChipText, { color: '#7E8B81' }]}>搁置</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  onToggleDrawer();
                  onConfirmDelete();
                }}
                disabled={swipeBusy}
                style={({ pressed }) => [
                  styles.todoActionChip,
                  {
                    backgroundColor: tf.clay2,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <MaterialIcons name="delete-outline" size={12} color={tf.clay} />
                <Text style={[styles.todoActionChipText, { color: '#A56547' }]}>删除</Text>
              </Pressable>
              <Text
                style={{
                  marginLeft: 'auto',
                  fontSize: 9,
                  color: tf.faint,
                  alignSelf: 'center',
                }}>
                长按行可入格
              </Text>
            </View>
          ) : null}
        </View>
      </Swipeable>
    </View>
  );
}

const styles = StyleSheet.create({
  standaloneTodoSwipeWrap: {
    marginBottom: 0,
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  standaloneTodoSwipeChild: {
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  standaloneTodoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 0,
    borderWidth: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 3,
    paddingVertical: 8,
    overflow: 'hidden',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  habitTick: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  habitCardIconWrap: {
    position: 'relative',
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'visible',
  },
  habitCardIcon: { fontSize: 22 },
  habitCardBody: { flex: 1, gap: 1, minWidth: 0 },
  habitCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
    letterSpacing: -0.1,
    textAlign: 'left',
  },
  habitCardMeta: {
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 14,
    textAlign: 'left',
  },
  todoStatTag: {
    height: 18,
    paddingHorizontal: 7,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todoStatTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  todoActionDrawer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    paddingLeft: 28,
    paddingRight: 4,
    paddingTop: 4,
    paddingBottom: 6,
  },
  todoActionChip: {
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  todoActionChipText: {
    fontSize: 10,
    fontWeight: '600',
  },
  standaloneSwipeActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginLeft: -10,
    borderRadius: 12,
    overflow: 'hidden',
  },
  standaloneSwipeUpgrade: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    minWidth: 96,
    paddingHorizontal: Spacing['2xl'],
    borderRadius: 0,
    gap: Spacing.md,
  },
  standaloneSwipeUpgradeText: {
    color: TaskUiColors.light.onAccent,
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 0,
  },
  standaloneSwipeDelete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    minWidth: 96,
    paddingHorizontal: Spacing['2xl'],
    borderRadius: 0,
    gap: Spacing.md,
  },
  standaloneSwipeDeleteText: {
    color: TaskUiColors.light.onAccent,
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 0,
  },
});
