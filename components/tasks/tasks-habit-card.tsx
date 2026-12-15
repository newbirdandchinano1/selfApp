import { HabitProgressDots } from '@/components/tasks/habit-progress-dots';
import {
  habitKindLabel,
  isHabitGridItemCompletedToday,
  isHabitScheduledToday,
  taskPeriodShortLabel,
  type HabitGridItem,
} from '@/hooks/tasks/habit-grid-helpers';
import { FoldStampPop } from '@/hooks/fold-motion';
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { TaskFoldMotion, type TaskFoldPalette } from '@/constants/task-fold-theme';
import type { AppPalette } from '@/constants/design-tokens';
import { getTaskUiColors, TaskUiColors } from '@/constants/design-tokens';
import {
  breakSlipBadgeColor,
  getBreakHabitDayUiState,
  isHabitDayDisplayCompleted,
} from '@/hooks/bridges/repositories/habits/habit-goal';
import { isBreakHabitSucceeded } from '@/hooks/bridges/repositories/habits/habit-break-success';
import { hasActiveSubHabits } from '@/hooks/bridges/repositories/habits/habit-sub';
import { formatPoints, normalizeRewardPoints } from '@/lib/reward-points';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type TasksHabitCheckInPressCtx = {
  item: HabitGridItem;
  scheduleAllowsToday: boolean;
  goalMet: boolean;
  breakChallengeDone: boolean;
  isBreak: boolean;
};

export type TasksHabitCardProps = {
  item: HabitGridItem;
  tf: TaskFoldPalette;
  isDark: boolean;
  colors: AppPalette;
  taskUi: ReturnType<typeof getTaskUiColors>;
  secondary: string;
  habitBreakSuccess: string;
  logicalTodayYmd: string;
  habitScheduleAnchorDate: Date;
  hasUnread: boolean;
  /** 点行主体 → 习惯详情 */
  onPressDetail: (item: HabitGridItem) => void;
  /** 点右侧打卡按钮 → 打卡/撤销等 */
  onPressCheckIn: (ctx: TasksHabitCheckInPressCtx) => void;
};

/** 小习惯列表行卡（纯展示；详情/打卡经回调）。 */
export function TasksHabitCard({
  item,
  tf,
  isDark,
  colors,
  taskUi,
  secondary,
  habitBreakSuccess,
  logicalTodayYmd,
  habitScheduleAnchorDate,
  hasUnread,
  onPressDetail,
  onPressCheckIn,
}: TasksHabitCardProps) {
  const scheduleAllowsToday = item.extraData
    ? isHabitScheduledToday(item.extraData, habitScheduleAnchorDate)
    : true;
  const isBreak = item.kind === 'break';
  const isTask = item.kind === 'task';
  const goalMet = isBreak
    ? scheduleAllowsToday &&
      isHabitDayDisplayCompleted({
        kind: item.kind,
        todayCount: item.todayCount,
        dailyGoal: item.dailyGoal,
        hasDayRecord: item.hasTodayRecord,
        ymd: logicalTodayYmd,
        logicalTodayYmd,
      })
    : isHabitGridItemCompletedToday(item, logicalTodayYmd);

  const taskPeriodProgress = item.periodProgress ?? 0;
  const breakChallengeDone = isBreak && isBreakHabitSucceeded(item.extraData);
  const breakUi = isBreak
    ? getBreakHabitDayUiState(item.todayCount, item.dailyGoal, {
        hasDayRecord: item.hasTodayRecord,
        ymd: logicalTodayYmd,
        logicalTodayYmd,
      })
    : null;
  const brokeToday =
    isBreak &&
    scheduleAllowsToday &&
    !breakChallengeDone &&
    item.todayCount > 0 &&
    (breakUi === 'slipping' || breakUi === 'failed');
  const hasSubs = Boolean(item.hasSubHabits || hasActiveSubHabits(item.extraData));
  const subTotal = item.subHabits?.length ?? 0;
  const subDone = Math.max(0, Math.floor(item.subHabitCompletedCount ?? 0));
  const hasPeriodGoal =
    typeof item.periodGoal === 'number' && Number.isFinite(item.periodGoal) && item.periodGoal > 0;

  let progressCurrent: number;
  let progressTotal: number | null;
  if (hasSubs && subTotal > 0) {
    progressCurrent = subDone;
    progressTotal = subTotal;
  } else if (isTask) {
    progressCurrent = taskPeriodProgress;
    progressTotal = hasPeriodGoal ? item.periodGoal : null;
  } else {
    progressCurrent = item.todayCount;
    progressTotal = item.dailyGoal != null && item.dailyGoal > 0 ? item.dailyGoal : null;
  }
  const taskCompletionCount = isTask ? Math.max(0, Math.floor(item.taskCompletionCount ?? 0)) : 0;
  const rewardPoints = normalizeRewardPoints(item.rewardPoints);
  const kindTone =
    item.kind === 'break'
      ? taskUi.habitKindBreak
      : item.kind === 'task'
        ? taskUi.habitKindTask
        : secondary;
  const useProgressDots = progressTotal != null && progressTotal > 0 && progressTotal <= 5;
  const dotsTotal = useProgressDots ? Math.min(5, Math.max(1, Math.floor(progressTotal!))) : 0;

  const metaParts: string[] = [];
  if (!scheduleAllowsToday) {
    metaParts.push('今日不可打卡');
  } else if (breakChallengeDone) {
    metaParts.push('挑战已完成');
  } else if (brokeToday) {
    metaParts.push(`破戒 ${Math.floor(item.todayCount)}`);
  } else if (hasSubs && subTotal > 0) {
    metaParts.push(`子习惯 ${subDone} / ${subTotal}`);
    if (isTask && hasPeriodGoal) {
      metaParts.push(
        `${taskPeriodShortLabel(item.extraData)} ${Math.max(0, Math.floor(taskPeriodProgress))}/${item.periodGoal}`,
      );
    }
  } else if (isTask && hasPeriodGoal) {
    metaParts.push(
      `${taskPeriodShortLabel(item.extraData)} ${Math.max(0, Math.floor(taskPeriodProgress))}/${item.periodGoal}`,
    );
    if (taskCompletionCount > 0) metaParts.push(`累计 ${taskCompletionCount}`);
  } else if (goalMet) {
    metaParts.push('今日已打卡');
  } else if (progressTotal != null && progressTotal > 0) {
    metaParts.push(`${Math.max(0, Math.floor(progressCurrent))}/${progressTotal}`);
  } else if (Math.max(0, Math.floor(progressCurrent)) > 0) {
    metaParts.push(`${Math.floor(progressCurrent)} 次`);
  } else {
    metaParts.push(habitKindLabel(item.kind));
  }
  if (rewardPoints !== 0) {
    metaParts.push(`${rewardPoints > 0 ? '+' : ''}${formatPoints(rewardPoints)}`);
  }
  const metaLine = metaParts.join(' · ');
  const tickOn = goalMet || breakChallengeDone;
  const tickPart =
    hasSubs && subTotal > 0 && !goalMet && subDone > 0 ? `${subDone}/${subTotal}` : null;

  const checkInA11y =
    !scheduleAllowsToday
      ? '，今日不可打卡'
      : breakChallengeDone
        ? '，挑战已完成'
        : isBreak && brokeToday
          ? '，点击继续记录破戒'
          : isBreak && goalMet
            ? '，今日已保持戒除，撤销请到习惯详情'
            : goalMet
              ? '，点击撤销打卡'
              : isBreak
                ? '，点击确认戒除状态'
                : '，点击打卡';

  const checkInCtx: TasksHabitCheckInPressCtx = {
    item,
    scheduleAllowsToday,
    goalMet,
    breakChallengeDone,
    isBreak,
  };

  return (
    <View
      style={[
        styles.habitCard,
        {
          borderTopColor: isDark ? tf.line : 'rgba(232,224,210,0.52)',
          opacity: scheduleAllowsToday ? (goalMet ? 0.72 : 1) : 0.55,
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.name}，查看详情`}
        onPress={() => onPressDetail(item)}
        style={({ pressed }) => [styles.habitCardMain, pressed && { opacity: 0.9 }]}>
        <View
          style={[
            styles.habitCardIconWrap,
            {
              backgroundColor:
                item.kind === 'break' ? tf.rose2 : item.kind === 'task' ? tf.sun2 : tf.lily2,
            },
          ]}>
          <Text style={styles.habitCardIcon}>{item.icon}</Text>
          <InboxSourceDot visible={hasUnread} size={7} />
          {!scheduleAllowsToday ? (
            <View style={styles.habitCardLockMark} pointerEvents="none">
              <MaterialIcons name="lock" size={12} color={colors.textSecondary} />
            </View>
          ) : null}
        </View>

        <View style={styles.habitCardBody}>
          <Text
            style={[
              styles.habitCardTitle,
              {
                color: colors.text,
                textDecorationLine: goalMet ? 'line-through' : 'none',
                opacity: goalMet ? 0.55 : 1,
              },
            ]}
            numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.habitCardMeta, { color: tf.faint }]} numberOfLines={1}>
            {metaLine}
          </Text>
        </View>

        {useProgressDots ? (
          <View style={styles.habitDotsWrap} pointerEvents="none">
            <HabitProgressDots
              current={progressCurrent}
              total={dotsTotal}
              activeColor={
                brokeToday ? breakSlipBadgeColor(item.todayCount, item.dailyGoal, isDark) : kindTone
              }
              idleColor={isDark ? '#3A4540' : '#D4DCCD'}
              nowColor={tf.sun}
            />
          </View>
        ) : null}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.name}${checkInA11y}`}
        hitSlop={8}
        onPress={() => onPressCheckIn(checkInCtx)}
        style={({ pressed }) => [styles.habitTickHit, pressed && { opacity: 0.85 }]}>
        <FoldStampPop active={tickOn && !brokeToday} durationMs={TaskFoldMotion.stampPop}>
          <View
            style={[
              styles.habitTick,
              tickOn
                ? {
                    backgroundColor: brokeToday
                      ? breakSlipBadgeColor(item.todayCount, item.dailyGoal, isDark)
                      : breakChallengeDone
                        ? habitBreakSuccess
                        : tf.frog,
                    borderColor: brokeToday
                      ? breakSlipBadgeColor(item.todayCount, item.dailyGoal, isDark)
                      : breakChallengeDone
                        ? habitBreakSuccess
                        : tf.frog,
                  }
                : tickPart
                  ? { borderColor: '#B7CAA0' }
                  : { borderColor: isDark ? tf.line : '#C9D2C2' },
            ]}>
            {tickPart && !tickOn ? (
              <Text style={[styles.habitTickPartText, { color: '#7C9869' }]}>{tickPart}</Text>
            ) : (
              <MaterialIcons
                name={brokeToday ? 'close' : 'check'}
                size={12}
                color={tickOn ? '#fff' : isDark ? tf.muted : '#C9D2C2'}
              />
            )}
          </View>
        </FoldStampPop>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  habitCard: {
    borderWidth: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRadius: 0,
    paddingHorizontal: 3,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    width: '100%',
  },
  habitCardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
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
  habitCardLockMark: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: TaskUiColors.dark.overlayDim,
  },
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
  habitDotsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    paddingHorizontal: 2,
  },
  habitTickHit: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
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
  habitTickPartText: {
    fontSize: 7,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
});
