/**
 * habit-detail 纯展示（2.G.4）。数据与回调来自 useHabitDetailScreen。
 */
// @ts-nocheck
import {
  FoldCountUpText,
  FoldPopIn,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import {
  BLUE,
  BG,
  BREAK_GOAL_FAIL,
  BREAK_GOAL_MET,
  CAL_DAY_EMPTY,
  CARD,
  CARD_BORDER,
  GREEN_TEXT,
  HEAT0,
  HEAT_DEEP,
  HEAT_LEGEND,
  HEAT_MID,
  HEAT_MISS,
  HEAT_ON,
  SUN_RING,
  TEXT_MAIN,
  TEXT_MUTED,
  checkInsMapsEqual,
  completionBreakDay,
  completionHeat,
  formatRecentDayLabel,
  habitOverviewEqual,
  loadLinkedProjectForHabit,
  monthMatrix,
  needsLightTextOnHeat,
  normalizeCheckIns,
  parseExtra,
  pickParam,
  toYMD,
  type LinkedProjectInfo,
} from '@/hooks/tasks/habit-detail-helpers';
import { HeatCellFade, SparkGrowBar } from '@/components/tasks/habit-detail-widgets';
import { habitDetailStyles as styles } from '@/components/tasks/habit-detail.styles';
import { pad2 } from '@/hooks/tasks/add-habit-form';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { addDaysToYmd } from '@/lib/date';
import { playHabitCheckInDing } from '@/lib/tasks/play-habit-check-in-ding';
import {
  acknowledgeHabitInbox,
  applyBreakHabitReward,
  computeBuildExpectedGoalProgress,
  computeConsecutiveGoalMetDays,
  computeTaskPeriodGoalProgress,
  decrementCheckInForDay,
  formatBuildExpectedGoalProgressUnit,
  formatBuildExpectedGoalShort,
  formatHabitReminderClock,
  formatProjectProgressHabitsFullMessage,
  habitBoundToTask,
  habitKindLabel,
  habitSubItemsLabel,
  hasActiveSubHabits,
  hasCheckInRecordForDay,
  incrementCheckInForDay,
  isBreakHabitSucceeded,
  isBuildHabitSucceeded,
  isHabitDayGoalMet,
  isTaskHabitPeriodGoalMet,
  isTaskTerminalStatus,
  loadCheckInsMapByHabitId,
  loadHabitById,
  loadHabitCheckInMeta,
  loadProjectById,
  loadTasks,
  notifyProgressHabitsAfterCheckIn,
  parseBreakHabitCycle,
  parseBuildHabitExpectedGoal,
  parseHabitConsecutiveTargetDays,
  parseHabitDailyGoal,
  parseHabitIncrementCap,
  parseHabitKind,
  parseHabitReminder,
  parseHabitRewardPoints,
  parseTaskHabitExpectedGoal,
  parseTaskRepeatPeriod,
  resolveBreakCycleStartYmd,
  resyncHabitReminder,
  syncBreakCompletions,
  syncBreakPenaltyPoints,
  syncBuildCompletions,
  syncBuildDayPoints,
  syncHabitDetailFromApi,
  syncTaskPeriodPoints,
  tryMarkBreakCompleted,
  tryMarkBuildCompleted,
  type HabitCheckInMetaRow,
  type HabitKind,
  type HabitRow,
} from '@/hooks/tasks/habit-detail-entity-writes';
import {
  logicalYmdToLocalDate,
  refreshYmdFocusAfterLogicalDayChange,
} from '@/hooks/bridges/tasks-logical-day';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

/** 设计稿 shot 24 月历热力色阶 */

const SCREEN_TITLE = '习惯详情';
const PAGE_API_KEY = 'habit-detail';
const HABIT_DETAIL_PRESS_DEBOUNCE_MS = 500;

import type { HabitDetailScreenModel } from '@/hooks/tasks/use-habit-detail-screen';

export type HabitDetailScreenViewProps = HabitDetailScreenModel;

export function HabitDetailScreenView(m: HabitDetailScreenViewProps) {
  const {
    applyHabitOverviewState,
    boundary,
    boundaryRef,
    breakCycle,
    breakSucceeded,
    buildExpectedGoal,
    buildExpectedProgress,
    buildSucceeded,
    calendarMonth,
    cancelMakeUpSaving,
    cardBg,
    checkInMeta,
    checkIns,
    consecutiveStreak,
    consecutiveTargetDays,
    consumeHabitDetailPressDebounce,
    dailyGoal,
    datePickerOpen,
    daysInMonth,
    extraParsed,
    focusDate,
    focusHasRecord,
    focusYmd,
    foldAnimate,
    fonts,
    goEdit,
    goalBarLabel,
    habit,
    habitDetailPressAtByIdRef,
    habitId,
    habitKind,
    habitLoadGenerationRef,
    habitRef,
    habitReminder,
    habitReminderClock,
    handleDecrementFocusDayCheckIn,
    handleMakeUpCheckIn,
    incrementCap,
    insets,
    isDark,
    leadingBlank,
    linkedProject,
    loadHabitOverview,
    loading,
    logicalTodayDate,
    logicalTodayYmd,
    logicalTodayYmdRef,
    makeUpSaving,
    monthStats,
    params,
    prevLogicalTodayYmdRef,
    quantify,
    rate30,
    recentExpanded,
    recentRows,
    refreshControl,
    refreshSidePanels,
    reload,
    reloadRef,
    rewardPts,
    router,
    selectCalendarDay,
    setCalendarMonth,
    setCancelMakeUpSaving,
    setCheckInMeta,
    setCheckIns,
    setDatePickerOpen,
    setFocusDate,
    setHabit,
    setLinkedProject,
    setLoading,
    setMakeUpSaving,
    setRecentExpanded,
    spark14,
    sparkMax,
    subtitleParts,
    taskExpectedGoal,
    taskPeriodMet,
    taskPeriodProgress,
    taskRepeatPeriod,
    tf,
    todayDone,
    totalCompletedDays,
    wrapLoad,
  } = m;

  const renderAppBar = (showEdit: boolean) => (
    <View style={[styles.appbar, { paddingTop: Math.max(insets.top, 8) }]}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={8}
        style={({ pressed }) => [styles.iconbtn, pressed && { opacity: 0.75 }]}>
        <MaterialIcons name="arrow-back" size={20} color={tf.ink2} />
      </Pressable>
      <View style={styles.appbarCenter}>
        <Text style={[styles.appbarTitle, { color: tf.ink }]}>{SCREEN_TITLE}</Text>
        <Text style={[styles.appbarSub, { color: tf.muted }]} numberOfLines={1}>
          {habit ? subtitleParts.join(' · ') : '…'}
        </Text>
      </View>
      {showEdit ? (
        <Pressable
          onPress={goEdit}
          style={({ pressed }) => [
            styles.pillbtn,
            {
              borderColor: tf.line2,
              backgroundColor: isDark ? 'rgba(255,252,245,0.08)' : 'rgba(255,252,245,0.66)',
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <MaterialIcons name="edit" size={12} color={tf.ink2} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: tf.ink2 }}>编辑</Text>
        </Pressable>
      ) : (
        <View style={{ width: 28 }} />
      )}
    </View>
  );

  if (!habitId) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
        {renderAppBar(false)}
        <View style={styles.centerMsg}>
          <Text style={[styles.muted, { color: tf.muted }]}>缺少习惯参数</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading || !habit) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
        {renderAppBar(false)}
        <View style={styles.centerMsg}>
          {loading ? (
            <ActivityIndicator color={tf.frog} />
          ) : (
            <Text style={[styles.muted, { color: tf.muted }]}>未找到该习惯</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      {renderAppBar(true)}

      <ScrollView
        refreshControl={refreshControl}
        style={styles.scrollFlex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 28 + Math.max(insets.bottom, 12) },
        ]}
        showsVerticalScrollIndicator={false}>
        <FoldRiseIn animate={foldAnimate} index={0} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
          <View style={[styles.hhero, { backgroundColor: cardBg, borderColor: tf.line2 }]}>
            <View style={styles.hhtop}>
              <View style={[styles.bigicon, { backgroundColor: tf.lily2 }]}>
                <Text style={styles.bigiconEmoji}>{habit.icon || '📖'}</Text>
              </View>
              <View style={styles.hhc}>
                <Text style={[styles.heroName, { color: tf.pond, fontFamily: fonts.serif }]} numberOfLines={2}>
                  {habit.name}
                </Text>
                <View style={styles.heroMetaRow}>
                  <View
                    style={[
                      styles.todayTag,
                      {
                        backgroundColor: todayDone ? tf.lily2 : isDark ? tf.paper2 : '#F1EDE1',
                      },
                    ]}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: todayDone ? '#42613E' : tf.muted }}>
                      {todayDone ? '今日已打卡' : '今日未打卡'}
                    </Text>
                  </View>
                  {habitReminder.enabled && habitReminderClock ? (
                    <Text style={{ fontSize: 11, color: tf.faint }}>{habitReminderClock} 入格</Text>
                  ) : (
                    <Text style={{ fontSize: 11, color: tf.faint }}>未设时刻 · 不入日程</Text>
                  )}
                </View>
              </View>
              <FoldPopIn animate={foldAnimate} index={0} delayMs={120} duration={380}>
                <View style={styles.streakbig}>
                  <View style={styles.streakNumRow}>
                    <MaterialIcons name="local-fire-department" size={16} color="#D6974B" />
                    <FoldCountUpText
                      value={consecutiveStreak}
                      animate={foldAnimate}
                      delayMs={160}
                      duration={700}
                      textStyle={[styles.streakNum, { color: '#4F7450', fontFamily: fonts.mono }]}
                    />
                  </View>
                  <Text style={{ fontSize: 10, color: tf.faint }}>连续天数</Text>
                </View>
              </FoldPopIn>
            </View>
            <View style={styles.hhstats}>
              <View style={[styles.hhstat, { backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)' }]}>
                <Text style={[styles.hhstatNum, { color: '#4E6552', fontFamily: fonts.mono }]}>
                  {monthStats.hit} / {daysInMonth}
                </Text>
                <Text style={[styles.hhstatLabel, { color: tf.faint }]}>本月达标</Text>
              </View>
              <View style={[styles.hhstat, { backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)' }]}>
                <Text style={[styles.hhstatNum, { color: '#4E6552', fontFamily: fonts.mono }]}>
                  {totalCompletedDays}
                </Text>
                <Text style={[styles.hhstatLabel, { color: tf.faint }]}>总完成天数</Text>
              </View>
              <View style={[styles.hhstat, { backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)' }]}>
                <Text style={[styles.hhstatNum, { color: '#4E6552', fontFamily: fonts.mono }]}>
                  ¥ {rewardPts}
                </Text>
                <Text style={[styles.hhstatLabel, { color: tf.faint }]}>累计积分</Text>
              </View>
              <View style={[styles.hhstat, { backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)' }]}>
                <Text style={[styles.hhstatNum, { color: '#4E6552', fontFamily: fonts.mono }]}>
                  {rate30}%
                </Text>
                <Text style={[styles.hhstatLabel, { color: tf.faint }]}>近 30 天完成率</Text>
              </View>
            </View>
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={foldAnimate} index={1} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: tf.line2 }]}>
            <View style={styles.hmhead2}>
              <Text style={[styles.sectionTitle, { color: tf.ink2 }]}>
                {calendarMonth.getMonth() + 1}月热力
              </Text>
              <Text style={{ fontSize: 11, color: tf.faint, fontFamily: fonts.mono, marginLeft: 6 }}>
                {calendarMonth.getFullYear()}
              </Text>
              <View style={styles.legendInline}>
                {HEAT_LEGEND.map((c) => (
                  <View key={c} style={[styles.legendSq, { backgroundColor: c }]} />
                ))}
              </View>
            </View>
            <View style={styles.monthNav}>
              <Pressable
                onPress={() =>
                  setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                hitSlop={8}>
                <MaterialIcons name="chevron-left" size={22} color={TEXT_MUTED} />
              </Pressable>
              <Pressable onPress={() => setDatePickerOpen(true)} hitSlop={6}>
                <Text style={[styles.monthTitle, { color: tf.ink2 }]}>
                  {focusYmd} · 选日补卡
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                hitSlop={8}>
                <MaterialIcons name="chevron-right" size={22} color={TEXT_MUTED} />
              </Pressable>
            </View>
            <View style={styles.weekdayRow}>
              {['一', '二', '三', '四', '五', '六', '日'].map((w) => (
                <Text key={w} style={[styles.weekdayCell, { color: tf.faint }]}>
                  {w}
                </Text>
              ))}
            </View>
            <View style={styles.calGrid}>
              {Array.from({ length: leadingBlank }).map((_, i) => (
                <View key={`b-${i}`} style={styles.calCell} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const y = calendarMonth.getFullYear();
                const m = calendarMonth.getMonth();
                const ymd = `${y}-${pad2(m + 1)}-${pad2(day)}`;
                const cnt = checkIns[ymd] ?? 0;
                const hasDayRecord =
                  habitKind === 'break' ? Object.prototype.hasOwnProperty.call(checkIns, ymd) : false;
                const isSel = ymd === focusYmd;
                const isToday = ymd === logicalTodayYmd;
                const fill =
                  habitKind === 'break'
                    ? completionBreakDay(cnt, dailyGoal, CAL_DAY_EMPTY, hasDayRecord, ymd, logicalTodayYmd)
                    : completionHeat(cnt, CAL_DAY_EMPTY);
                const showLightText =
                  habitKind === 'break'
                    ? hasDayRecord &&
                      !isHabitDayGoalMet({
                        kind: 'break',
                        todayCount: cnt,
                        dailyGoal,
                        hasDayRecord: true,
                      }) &&
                      cnt > 0
                    : cnt > 0 && needsLightTextOnHeat(fill);
                const weekIndex = Math.floor((leadingBlank + idx) / 7);
                const dayIndex = (leadingBlank + idx) % 7;
                return (
                  <HeatCellFade
                    key={ymd}
                    animate={foldAnimate}
                    weekIndex={weekIndex}
                    dayIndex={dayIndex}
                    style={styles.calCell}>
                    <Pressable onPress={() => selectCalendarDay(y, m, day)} style={styles.calCellPress}>
                      <View
                        style={[
                          styles.calDayInner,
                          { backgroundColor: fill },
                          isToday && styles.calDayToday,
                          isSel && styles.calDaySelected,
                        ]}>
                        <Text
                          style={[
                            styles.calDayText,
                            !isSel && showLightText && { color: '#ffffff' },
                            isSel && showLightText && { color: '#ffffff', fontWeight: '700' },
                            isSel && !showLightText && { color: BLUE, fontWeight: '700' },
                          ]}>
                          {day}
                        </Text>
                      </View>
                    </Pressable>
                  </HeatCellFade>
                );
              })}
            </View>
            <View style={styles.heatFoot}>
              <View style={[styles.dot, { backgroundColor: HEAT_ON }]} />
              <Text style={{ flex: 1, fontSize: 11, color: tf.faint }}>
                已打卡 {monthStats.hit} 天 · 漏 {monthStats.miss} 天 · 补卡 {monthStats.makeup} 天
              </Text>
              <Text style={{ fontSize: 11, color: '#6F856B' }}>月历格可点 ›</Text>
            </View>
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={foldAnimate} index={2} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: tf.line2 }]}>
            <View style={styles.sparkHead}>
              <Text style={[styles.sectionTitle, { color: tf.ink2 }]}>近 14 天</Text>
              <Text style={{ fontSize: 11, color: tf.faint, marginLeft: 6 }}>
                {dailyGoal != null
                  ? `目标 ${dailyGoal}${typeof quantify?.unit === 'string' && quantify.unit.trim() ? ` ${quantify.unit.trim()}` : ''} / 天`
                  : '次数趋势'}
              </Text>
              <Text style={{ marginLeft: 'auto', fontSize: 11, color: '#6F856B' }}>趋势 ›</Text>
            </View>
            <View style={styles.spark}>
              {spark14.map((v, i) => {
                const pct = Math.max(6, Math.round((v / sparkMax) * 100));
                return (
                  <SparkGrowBar
                    key={i}
                    pct={pct}
                    hot={i === spark14.length - 1}
                    animate={foldAnimate}
                    index={i}
                  />
                );
              })}
            </View>
            <View style={styles.sparkX}>
              <Text style={{ fontSize: 10, color: tf.faint }}>{addDaysToYmd(logicalTodayYmd, -13).slice(5)}</Text>
              <Text style={{ fontSize: 10, color: tf.faint }}>{addDaysToYmd(logicalTodayYmd, -7).slice(5)}</Text>
              <Text style={{ fontSize: 10, color: tf.faint }}>今天</Text>
            </View>
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={foldAnimate} index={3} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
          <View style={[styles.card, styles.extraCard, { backgroundColor: cardBg, borderColor: tf.line2 }]}>
            <View style={styles.goalHead}>
              <Text style={[styles.sectionTitle, { color: tf.ink2, fontSize: 13 }]}>{goalBarLabel.title}</Text>
              <Text style={{ fontSize: 11, color: tf.faint, marginLeft: 6, flex: 1 }} numberOfLines={1}>
                {goalBarLabel.sub}
              </Text>
              <Text style={{ fontSize: 11, color: '#6F856B', fontFamily: fonts.mono }}>{goalBarLabel.pct}%</Text>
            </View>
            <View style={[styles.pcprog, { backgroundColor: isDark ? tf.paper2 : '#EFEADD' }]}>
              <View
                style={[
                  styles.pcprogFill,
                  { width: `${Math.max(0, Math.min(100, goalBarLabel.pct))}%` },
                ]}
              />
            </View>
            <View style={styles.miniStat3}>
              <View style={[styles.miniStatCell, { backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)' }]}>
                <Text style={[styles.miniStatNum, { color: '#4E6552', fontFamily: fonts.mono }]}>{monthStats.hit}</Text>
                <Text style={[styles.miniStatLabel, { color: tf.faint }]}>达标天数</Text>
              </View>
              <View style={[styles.miniStatCell, { backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)' }]}>
                <Text style={[styles.miniStatNum, { color: '#4E6552', fontFamily: fonts.mono }]}>{monthStats.miss}</Text>
                <Text style={[styles.miniStatLabel, { color: tf.faint }]}>漏卡</Text>
              </View>
              <View style={[styles.miniStatCell, { backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)' }]}>
                <Text style={[styles.miniStatNum, { color: '#4E6552', fontFamily: fonts.mono }]}>{monthStats.makeup}</Text>
                <Text style={[styles.miniStatLabel, { color: tf.faint }]}>补卡</Text>
              </View>
            </View>
            {habitKind === 'break' && !breakSucceeded ? (
              <Text style={[styles.makeUpSub, { marginTop: 6 }]}>
                {consecutiveTargetDays != null
                  ? `连续挑战 ${consecutiveStreak} / ${consecutiveTargetDays} 天`
                  : `已连续 ${consecutiveStreak} 天`}
              </Text>
            ) : null}
            {habitKind === 'build' && buildExpectedGoal != null && !buildSucceeded ? (
              <Text style={[styles.makeUpSub, { marginTop: 6 }]}>
                预期目标进度 {buildExpectedProgress} / {buildExpectedGoal.value}{' '}
                {formatBuildExpectedGoalProgressUnit(buildExpectedGoal.type)}
              </Text>
            ) : null}
            {habitKind === 'task' && taskExpectedGoal != null ? (
              <Text style={[styles.makeUpSub, { marginTop: 6, color: taskPeriodMet ? GREEN_TEXT : TEXT_MUTED }]}>
                {taskPeriodMet
                  ? `本${taskRepeatPeriod.replace('每', '')}已达成`
                  : `本${taskRepeatPeriod.replace('每', '')}进度 ${taskPeriodProgress} / ${taskExpectedGoal.value}`}
              </Text>
            ) : null}
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={foldAnimate} index={4} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
          <View style={[styles.card, styles.extraCardTight, { backgroundColor: cardBg, borderColor: tf.line2 }]}>
            <View style={styles.goalHead}>
              <Text style={[styles.sectionTitle, { color: tf.ink2, fontSize: 13 }]}>最近打卡</Text>
              <Text style={{ fontSize: 11, color: tf.faint, marginLeft: 6 }}>
                {Math.min(recentExpanded ? 12 : 3, checkInMeta.filter((r) => habitKind === 'break' || r.count > 0).length)} 条
              </Text>
              <Pressable
                onPress={() => setRecentExpanded((v) => !v)}
                hitSlop={8}
                style={{ marginLeft: 'auto' }}>
                <Text style={{ fontSize: 11, color: '#6F856B' }}>{recentExpanded ? '收起 ›' : '全部 ›'}</Text>
              </Pressable>
            </View>
            {recentRows.length === 0 ? (
              <Text style={[styles.makeUpSub, { paddingVertical: 8 }]}>暂无打卡记录</Text>
            ) : (
              recentRows.map((row, i) => (
                <View key={row.key} style={[styles.histrow, i === 0 && { borderTopWidth: 0 }]}>
                  <View style={styles.histIcon}>
                    <Text style={{ fontSize: 14 }}>{row.icon}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.histTitle, { color: tf.ink2 }]} numberOfLines={1}>
                      {row.title}
                    </Text>
                    <Text style={[styles.histMeta, { color: tf.faint }]} numberOfLines={1}>
                      {row.meta}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.histPts,
                      { color: row.pts > 0 ? '#5D8457' : tf.faint, fontFamily: fonts.mono },
                    ]}>
                    {row.pts > 0 ? `+${row.pts}` : '0'}
                  </Text>
                </View>
              ))
            )}
          </View>
        </FoldRiseIn>

        {linkedProject ? (
          <FoldRiseIn animate={foldAnimate} index={5} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/edit-project', params: { id: linkedProject.projectId } })
              }
              style={[styles.linkedCard, { backgroundColor: cardBg, borderColor: tf.line2 }]}>
              <View style={[styles.frogmark, { backgroundColor: tf.lily2 }]}>
                <MaterialIcons name="spa" size={16} color={tf.frog} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#536155' }} numberOfLines={1}>
                  关联项目：{linkedProject.name}
                </Text>
                <Text style={{ fontSize: 11, color: '#9CA59C', marginTop: 2 }} numberOfLines={1}>
                  {linkedProject.subtitle}
                </Text>
              </View>
              <Text style={{ fontSize: 11, color: '#6F856B' }}>查看 ›</Text>
            </Pressable>
          </FoldRiseIn>
        ) : null}

        <View style={[styles.hnote, { backgroundColor: isDark ? tf.sun2 : '#F8F1E2', borderColor: '#EBD7B7' }]}>
          <MaterialIcons name="lightbulb-outline" size={14} color={tf.sun} />
          <Text style={{ flex: 1, fontSize: 11, lineHeight: 16, color: '#8B6B37' }}>
            <Text style={{ fontWeight: '800' }}>补卡规则</Text>
            {' · '}仅支持逻辑日之前；今天请回任务页打卡。带子习惯时必须在清单逐项勾选；撤销会同步扣回积分。
            {focusYmd < logicalTodayYmd
              ? ` 当前选中 ${focusYmd}，已记 ${checkIns[focusYmd] ?? 0} 次。`
              : ''}
          </Text>
        </View>

        <View style={styles.ghostBtnRow}>
          <Pressable
            onPress={() => {
              if (focusYmd === logicalTodayYmd) {
                toast.info(todayDone ? '今天已在任务页打卡 · 可在此撤销一次' : '今天请回任务页打卡');
                router.push('/(tabs)/tasks');
                return;
              }
              void handleDecrementFocusDayCheckIn();
            }}
            disabled={cancelMakeUpSaving || (focusYmd !== logicalTodayYmd && !focusHasRecord)}
            style={({ pressed }) => [
              styles.ghostBtn,
              {
                borderColor: tf.line2,
                backgroundColor: isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.7)',
                opacity: pressed || cancelMakeUpSaving ? 0.75 : 1,
              },
            ]}>
            {cancelMakeUpSaving ? (
              <ActivityIndicator size="small" color={tf.frog} />
            ) : (
              <>
                <MaterialIcons
                  name={focusYmd === logicalTodayYmd ? 'spa' : 'undo'}
                  size={14}
                  color={tf.ink2}
                />
                <Text style={{ fontSize: 12, fontWeight: '700', color: tf.ink2 }}>
                  {focusYmd === logicalTodayYmd ? '今日打卡记录' : '撤销补卡'}
                </Text>
              </>
            )}
          </Pressable>
          <Pressable
            onPress={() => void handleMakeUpCheckIn()}
            disabled={makeUpSaving || focusYmd >= logicalTodayYmd || buildSucceeded}
            style={({ pressed }) => [
              styles.ghostBtn,
              {
                borderColor: tf.line2,
                backgroundColor: isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.7)',
                opacity:
                  makeUpSaving || focusYmd >= logicalTodayYmd || buildSucceeded
                    ? 0.45
                    : pressed
                      ? 0.75
                      : 1,
              },
            ]}>
            {makeUpSaving ? (
              <ActivityIndicator size="small" color={tf.frog} />
            ) : (
              <>
                <MaterialIcons name="event-available" size={14} color={tf.ink2} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: tf.ink2 }}>补卡</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={datePickerOpen} transparent animationType="fade" onRequestClose={() => setDatePickerOpen(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setDatePickerOpen(false)} />
          <View style={[styles.pickerCard, { marginBottom: insets.bottom + 20 }]}>
            <Text style={styles.pickerTitle}>选择日期</Text>
            <DateTimePicker
              value={focusDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'spinner'}
              onChange={(_, date) => {
                if (!date) return;
                const n = new Date(date);
                n.setHours(0, 0, 0, 0);
                setFocusDate(n);
                setCalendarMonth(new Date(n.getFullYear(), n.getMonth(), 1));
                if (Platform.OS !== 'ios') setDatePickerOpen(false);
              }}
            />
            {Platform.OS === 'ios' ? (
              <Pressable style={[styles.pickerOk, { backgroundColor: BLUE }]} onPress={() => setDatePickerOpen(false)}>
                <Text style={styles.pickerOkText}>完成</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
