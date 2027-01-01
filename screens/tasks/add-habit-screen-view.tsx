/**
 * add-habit 纯展示（2.G.1）。数据与回调来自 useAddHabitScreen。
 * Model 为宽 Record；本文件为 JSX 薄壳，关闭检查避免 setter 回调隐式 any 噪音。
 */
// @ts-nocheck
import { FoldRiseIn } from '@/hooks/fold-motion';
import { ReviewCreateRefHost } from '@/components/review';
import { AppButton, AppCard } from '@/components/ui';
import { AiParseHabitSheet } from '@/components/tasks/ai-parse-habit-sheet';
import { AddHabitIdentityPane } from '@/components/tasks/add-habit-identity-pane';
import { AddHabitQuantifyPane } from '@/components/tasks/add-habit-quantify-pane';
import { AddHabitSubHabitsPane } from '@/components/tasks/add-habit-sub-pane';
import { AddHabitReminderPane } from '@/components/tasks/add-habit-reminder-pane';
import { NumberControl } from '@/components/tasks/add-habit-number-control';
import type { TaskParseHabitJson } from '@/lib/ai-api-client';
import {
  contextTone,
  formatSignedPoints,
  HabitAccordion,
  HabitCard,
  HabitScoreFade,
  HabitSect,
  HabitTile,
  HabitTypeCard,
  HBT_KIND_META,
  HBT_PREVIEWS,
  HBT_SUM,
} from '@/components/tasks/habit-create-chrome';
import {
  createHabitSubItemId,
  habitSubItemsLabel,
} from '@/hooks/bridges/repositories/habits/habit-sub';
import type { HabitKind } from '@/lib/repositories/habits/habit-kind';
import {
  DEFAULT_TASK_REPEAT_PERIOD,
  type TaskRepeatPeriod,
} from '@/hooks/bridges/repositories/habits/habit-task-period';
import {
  normalizeHabitExecutionRange,
  wallHmToHabitLogicalMinutes,
} from '@/hooks/bridges/repositories/habits/habit-execution-time';
import {
  SCHEDULE_DAY_END_MAX_MINUTES,
  scheduleEndMinutesFromDayBoundary,
} from '@/hooks/bridges/schedule/axis';
import { toast, Alert } from '@/lib/app-feedback';
import { Spacing, Typography } from '@/constants/design-tokens';
import type { CycleTab } from '@/hooks/tasks/add-habit-form';
import type { AddHabitScreenModel } from '@/hooks/tasks/use-add-habit-screen';
import { addHabitScreenStyles as styles } from '@/screens/tasks/add-habit-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type AddHabitScreenViewProps = AddHabitScreenModel;

export function AddHabitScreenView(m: AddHabitScreenViewProps) {
  const {
    tf,
    fonts,
    colors,
    isDark,
    scheme,
    shadows,
    foldAnimate,
    insets,
    refreshControl,
    isEditMode,
    saving,
    deleting,
    shelving,
    habitShelved,
    habitName,
    setHabitName,
    habitIcon,
    setHabitIcon,
    habitNote,
    setHabitNote,
    nameFocused,
    setNameFocused,
    habitKind,
    setHabitKind,
    setKindWithMorph,
    setReminderOpen,
    scoreFadeKey,
    kindMeta,
    previewEms,
    contextOpen,
    toggleAccordion,
    contextOptions,
    selectedContext,
    setSelectedContext,
    quantifyOpen,
    quantifyEnabled,
    setQuantifyEnabled,
    unitInput,
    setUnitInput,
    eachPlus,
    setEachPlus,
    dailyGoal,
    setDailyGoal,
    consecutiveTargetDays,
    setConsecutiveTargetDays,
    openNumberEditor,
    numberEditor,
    setNumberEditor,
    expectedGoalOpen,
    expectedGoalTab,
    setExpectedGoalTab,
    expectedGoalValue,
    setExpectedGoalValue,
    expectedSummary,
    taskGoalTypeOptions,
    taskGoalMaxValue,
    buildGoalMaxValue,
    BUILD_EXPECTED_CONDITION_TABS,
    BUILD_EXPECTED_GOAL_TABS,
    cycleOpen,
    activeTab,
    setActiveTab,
    buildCycleTabs,
    CYCLE_TABS,
    TASK_CYCLE_TABS,
    selectedDays,
    toggleWeekDay,
    weeklyNDays,
    setWeeklyNDays,
    monthlyNDays,
    setMonthlyNDays,
    monthlySpecificDays,
    toggleMonthlyDay,
    activeMonthlyFilter,
    handleMonthlyFilter,
    WORK_DAYS,
    WEEKEND_DAYS,
    MONTH_FILTERS,
    PRESET_MONTHLY_N_DAYS,
    cycleSummary,
    schedulePlacementHint,
    reminderOpen,
    reminderEnabled,
    setReminderEnabled,
    reminderTime,
    setReminderTime,
    reminderTimePickerOpen,
    setReminderTimePickerOpen,
    reminderIntensity,
    setReminderIntensity,
    reminderSummary,
    executionAllDay,
    setExecutionAllDay,
    executionStartTime,
    setExecutionStartTime,
    executionEndTime,
    setExecutionEndTime,
    executionTimePicker,
    setExecutionTimePicker,
    subHabitsOpen,
    subHabitsEnabled,
    setSubHabitsEnabled,
    subHabits,
    setSubHabits,
    subHabitEditor,
    setSubHabitEditor,
    subLabel,
    rewardPointsText,
    setRewardPointsText,
    breakPenaltyText,
    setBreakPenaltyText,
    cleanRewardText,
    setCleanRewardText,
    goalRewardText,
    setGoalRewardText,
    stepReward,
    rewardPts,
    breakPen,
    breakClean,
    breakGoal,
    activeTile,
    toggleTile,
    aiHabitOpen,
    setAiHabitOpen,
    handleSave,
    handleDelete,
    handleToggleShelve,
    router,
    dayBoundary,
    taskRepeatPeriod,
    HABIT_NOTE_MAX_LEN,
    DEFAULT_QUANTIFY_UNIT,
    HABIT_KIND_BUILD,
    HABIT_KIND_BREAK_BORDER,
    HABIT_KIND_TASK,
    pad2,
  } = m;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <View style={[styles.appbar, { paddingTop: Math.max(insets.top, 8) }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => [styles.iconbtn, pressed && { opacity: 0.75 }]}>
          <MaterialIcons name="arrow-back" size={20} color={tf.ink2} />
        </Pressable>
        <View style={styles.appbarCenter}>
          <Text style={[styles.appbarTitle, { color: tf.ink }]}>
            {isEditMode ? '编辑习惯' : '新建习惯'}
          </Text>
          <Text style={[styles.appbarSub, { color: tf.muted }]} numberOfLines={1}>
            {isEditMode && habitShelved
              ? '已搁置 · 主页列表不显示'
              : '类型决定积分与打卡逻辑'}
          </Text>
        </View>
        <Pressable
          onPress={() => void handleSave()}
          disabled={deleting || saving}
          style={({ pressed }) => [
            styles.pillbtn,
            {
              borderColor: tf.line2,
              backgroundColor: isDark ? 'rgba(255,252,245,0.08)' : 'rgba(255,252,245,0.66)',
              opacity: deleting || saving ? 0.5 : pressed ? 0.85 : 1,
            },
          ]}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: tf.ink2 }}>
            {isEditMode ? (saving ? '保存中…' : '保存') : saving ? '创建中…' : '保存'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Spacing['7xl'] + 72 + Math.max(insets.bottom, Spacing.md) },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.main}>
          {/* —— 身份卡 —— */}
          <AddHabitIdentityPane
            animate={foldAnimate}
            habitIcon={habitIcon}
            habitName={habitName}
            habitNote={habitNote}
            isDark={isDark}
            isEditMode={isEditMode}
            ink={tf.ink}
            ink2={tf.ink2}
            faint={tf.faint}
            frog={tf.frog}
            line={tf.line}
            lily2={tf.lily2}
            nameFontFamily={fonts.serif}
            onAiFill={() => setAiHabitOpen(true)}
            onChangeIcon={setHabitIcon}
            onChangeName={setHabitName}
            onChangeNote={(t) => setHabitNote(t.slice(0, HABIT_NOTE_MAX_LEN))}
            onNameBlur={() => setNameFocused(false)}
            onNameFocus={() => setNameFocused(true)}
            nameFocused={nameFocused}
          />

          {/* —— 打卡类型 —— */}
          <FoldRiseIn animate={foldAnimate} index={1} duration={420} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
            <HabitCard>
              <HabitSect title="打卡类型" hint="切换后字段形变" count="3 选 1" />
              <View style={styles.typeRow}>
                {(['build', 'break', 'task'] as HabitKind[]).map((k) => (
                  <HabitTypeCard
                    key={k}
                    kind={k}
                    selected={habitKind === k}
                    onPress={() => setKindWithMorph(k)}
                  />
                ))}
              </View>
              <View style={[styles.typeNote, { backgroundColor: isDark ? tf.paper2 : 'rgba(241,237,225,0.7)' }]}>
                <View
                  style={[
                    styles.typeDot,
                    {
                      backgroundColor:
                        habitKind === 'break' ? HABIT_KIND_BREAK_BORDER : habitKind === 'task' ? HABIT_KIND_TASK : HABIT_KIND_BUILD,
                    },
                  ]}
                />
                <Text style={[styles.typeNoteText, { color: tf.ink2 }]} numberOfLines={1}>
                  {kindMeta.note}
                </Text>
                <Text style={{ marginLeft: 'auto', fontSize: 10, color: tf.faint }}>{kindMeta.noteTag}</Text>
              </View>
            </HabitCard>
          </FoldRiseIn>

          {/* —— 积分配置 —— */}
          <FoldRiseIn animate={foldAnimate} index={2} duration={420} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
            <HabitScoreFade animateKey={scoreFadeKey}>
              <HabitCard style={styles.scoreCard}>
                <HabitSect title="积分配置" hint="可为负 · 支持小数" count={kindMeta.badge} />
                {habitKind === 'break' ? (
                  <>
                    <View style={styles.breakGrid}>
                      <View style={styles.breakCell}>
                        <Text style={styles.breakCellLabel}>破戒扣分</Text>
                        <TextInput
                          value={breakPenaltyText}
                          onChangeText={setBreakPenaltyText}
                          keyboardType="numbers-and-punctuation"
                          style={[styles.breakCellInput, { color: '#A25740', fontFamily: fonts.mono }]}
                        />
                      </View>
                      <View style={styles.breakCell}>
                        <Text style={styles.breakCellLabel}>未破戒加分</Text>
                        <TextInput
                          value={cleanRewardText}
                          onChangeText={setCleanRewardText}
                          keyboardType="numbers-and-punctuation"
                          style={[styles.breakCellInput, { color: '#4F7450', fontFamily: fonts.mono }]}
                        />
                      </View>
                      <View style={styles.breakCell}>
                        <Text style={styles.breakCellLabel}>达成加分</Text>
                        <TextInput
                          value={goalRewardText}
                          onChangeText={setGoalRewardText}
                          keyboardType="numbers-and-punctuation"
                          style={[styles.breakCellInput, { color: '#4F7450', fontFamily: fonts.mono }]}
                        />
                      </View>
                    </View>
                    <Text style={[styles.breakNote, { color: '#A08377' }]}>
                      连续目标{' '}
                      <Text style={{ color: '#8E5A43', fontFamily: fonts.mono, fontWeight: '700' }}>
                        {consecutiveTargetDays == null ? '无限' : `${consecutiveTargetDays} 天`}
                      </Text>
                      {' · '}破戒按当日次数累计扣分
                    </Text>
                  </>
                ) : (
                  <View
                    style={[
                      styles.scoreMain,
                      {
                        borderColor: habitKind === 'task' ? '#EBD4AE' : '#E1E6D4',
                        backgroundColor:
                          habitKind === 'task'
                            ? isDark
                              ? tf.scoreFrom
                              : '#FAF0DF'
                            : isDark
                              ? tf.lily2
                              : '#F2F5E9',
                      },
                    ]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: tf.ink2 }}>{kindMeta.scoreLabel}</Text>
                      <Text style={{ fontSize: 10, color: tf.faint, marginTop: 2 }}>{kindMeta.scoreDesc}</Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        openNumberEditor('奖励积分', Math.round(rewardPts) || 0, -999, 999, (v) =>
                          setRewardPointsText(String(v)),
                        )
                      }
                      hitSlop={6}>
                      <View style={styles.scoreNum}>
                        <Text
                          style={{
                            fontSize: 22,
                            fontWeight: '700',
                            fontFamily: fonts.mono,
                            color: habitKind === 'task' ? '#9C6B2B' : '#355E45',
                          }}>
                          {formatSignedPoints(rewardPts)}
                        </Text>
                        <Text style={{ fontSize: 10, color: tf.muted }}>分</Text>
                      </View>
                    </Pressable>
                    <View style={styles.scoreStep}>
                      <Pressable
                        onPress={() => stepReward(-1)}
                        style={({ pressed }) => [styles.scoreStepBtn, pressed && { opacity: 0.75 }]}>
                        <Text style={{ color: tf.ink2, fontSize: 14 }}>−</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => stepReward(1)}
                        style={({ pressed }) => [styles.scoreStepBtn, pressed && { opacity: 0.75 }]}>
                        <Text style={{ color: tf.ink2, fontSize: 14 }}>＋</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
                <View style={styles.previewGrid}>
                  {HBT_PREVIEWS[habitKind].map((p) => (
                    <View
                      key={p.b}
                      style={[styles.previewCell, { backgroundColor: isDark ? tf.paper2 : '#F4F0E6' }]}>
                      <View
                        style={[
                          styles.previewIcon,
                          p.tone === 'ok'
                            ? { backgroundColor: '#E4ECDA' }
                            : p.tone === 'cont'
                              ? { backgroundColor: '#F3EAD8' }
                              : p.tone === 'make'
                                ? { backgroundColor: '#E8EEF0' }
                                : p.tone === 'pen'
                                  ? { backgroundColor: '#F5E1D9' }
                                  : { backgroundColor: '#EEEAE0' },
                        ]}>
                        {p.icon === '0' ? (
                          <Text style={{ fontSize: 10, fontFamily: fonts.mono, color: '#A5ABA3' }}>0</Text>
                        ) : (
                          <MaterialIcons
                            name={p.icon}
                            size={12}
                            color={
                              p.tone === 'ok'
                                ? '#557048'
                                : p.tone === 'cont'
                                  ? '#9A6C2E'
                                  : p.tone === 'make'
                                    ? '#5E7478'
                                    : p.tone === 'pen'
                                      ? '#A25740'
                                      : '#A5ABA3'
                            }
                          />
                        )}
                      </View>
                      <Text style={{ fontSize: 10, color: tf.faint }} numberOfLines={1}>
                        {p.b}
                      </Text>
                      <Text style={{ fontSize: 11, fontFamily: fonts.mono, color: tf.ink2, marginTop: 1 }}>
                        {previewEms(p.em)}
                      </Text>
                    </View>
                  ))}
                </View>
              </HabitCard>
            </HabitScoreFade>
          </FoldRiseIn>

          <View style={styles.optDivider}>
            <View style={[styles.optLine, { backgroundColor: tf.line }]} />
            <Text style={[styles.optLabel, { color: tf.muted }]}>下列为可选设置</Text>
            <View style={[styles.optLine, { backgroundColor: tf.line }]} />
            <Text style={{ fontSize: 10, color: tf.faint }}>按需展开</Text>
          </View>

          <HabitAccordion
            open={contextOpen}
            onToggle={() => toggleAccordion('context')}
            icon={<Text style={{ fontSize: 13 }}>🌅</Text>}
            iconTone="rose"
            title="打卡情境"
            subtitle="会影响主屏分组与卡片底色"
            summary={selectedContext || '未选'}>
            <View style={styles.toneChips}>
              {contextOptions.map((ctx, i) => {
                const active = ctx === selectedContext;
                const tone = contextTone(i);
                return (
                  <Pressable
                    key={ctx}
                    onPress={() => setSelectedContext(ctx)}
                    style={[
                      styles.toneChip,
                      {
                        backgroundColor: tone.bg,
                        borderColor: active ? tf.frog : tone.border,
                        borderWidth: active ? 1.5 : 1,
                      },
                    ]}>
                    <Text style={{ fontSize: 12, color: tone.fg, fontWeight: active ? '700' : '500' }}>{ctx}</Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => router.push('/habit-context')}
                style={[styles.toneChipAdd, { borderColor: tf.line2 }]}>
                <Text style={{ color: tf.muted, fontSize: 14 }}>＋</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/habit-context')} hitSlop={6}>
                <Text style={{ fontSize: 11, color: tf.muted }}>管理 ›</Text>
              </Pressable>
            </View>
            <Text style={[styles.hbtHint, { color: tf.faint }]}>
              新建时聚焦拉取 habit_contexts；选中项不在列表则回落到第一项。
            </Text>
          </HabitAccordion>

          <AddHabitQuantifyPane
            open={quantifyOpen}
            onToggle={() => toggleAccordion('quantify')}
            habitKind={habitKind}
            quantifyEnabled={quantifyEnabled}
            onToggleQuantify={() => {
              if (habitKind === 'break') {
                toast.info('戒除类量化记录强制开启，不可关闭');
                return;
              }
              setQuantifyEnabled((v) => !v);
            }}
            colors={colors}
            faintColor={tf.faint}
            unitInput={unitInput}
            onChangeUnit={setUnitInput}
            eachPlus={eachPlus}
            setEachPlus={setEachPlus}
            dailyGoal={dailyGoal}
            setDailyGoal={setDailyGoal}
            consecutiveTargetDays={consecutiveTargetDays}
            setConsecutiveTargetDays={setConsecutiveTargetDays}
            openNumberEditor={openNumberEditor}
            executionAllDay={executionAllDay}
            setExecutionAllDay={setExecutionAllDay}
            executionStartTime={executionStartTime}
            executionEndTime={executionEndTime}
            setExecutionTimePicker={setExecutionTimePicker}
            dayBoundary={dayBoundary}
            expectedGoalTab={expectedGoalTab}
            setExpectedGoalTab={setExpectedGoalTab}
            expectedGoalValue={expectedGoalValue}
            setExpectedGoalValue={setExpectedGoalValue}
            taskGoalTypeOptions={taskGoalTypeOptions}
            taskGoalMaxValue={taskGoalMaxValue}
            taskRepeatPeriod={taskRepeatPeriod}
          />

          {/* —— 2×2 磁贴 —— */}
          <View style={[styles.tilesCard, { backgroundColor: tf.card, borderColor: tf.line2 }]}>
            <View style={styles.tilesGrid}>
              <HabitTile
                icon={<Text style={{ fontSize: 11 }}>☑</Text>}
                iconTone="green"
                title={subLabel.section}
                subtitle={
                  habitKind === 'break'
                    ? '任一项破戒即整日破'
                    : habitKind === 'task'
                      ? '进度按周期保留'
                      : '全部完成才计父打卡'
                }
                trailing={subHabitsEnabled ? `${subHabits.length} 项 ›` : '关 ›'}
                onPress={() => toggleTile('sub')}
              />
              {habitKind === 'build' ? (
                <HabitTile
                  icon={<MaterialIcons name="flag" size={12} color="#9C6B2B" />}
                  iconTone="amber"
                  title="预期目标"
                  subtitle={expectedSummary}
                  trailing={expectedGoalTab === 'none' ? '未设 ›' : '已设 ›'}
                  onPress={() => toggleTile('expected')}
                />
              ) : null}
              <HabitTile
                icon={<MaterialIcons name="notifications-none" size={12} color="#5A7680" />}
                iconTone="blue"
                title="提醒"
                subtitle={reminderSummary}
                trailing={reminderEnabled ? '开 ›' : '关 ›'}
                onPress={() => toggleTile('reminder')}
              />
              <HabitTile
                icon={<MaterialIcons name="repeat" size={12} color="#74627A" />}
                iconTone="violet"
                title="重复"
                subtitle={
                  habitKind === 'break'
                    ? '每天（固定，不可改）'
                    : `${cycleSummary} · 可改周期`
                }
                trailing={habitKind === 'break' ? '固定 ›' : `${cycleSummary} ›`}
                wide={habitKind !== 'build'}
                onPress={() => {
                  if (habitKind === 'break') {
                    toast.info('戒除坏习惯固定按每天记录');
                    return;
                  }
                  toggleTile('cycle');
                }}
              />
            </View>
          </View>

          {activeTile === 'sub' ? (
            <AddHabitSubHabitsPane
              subHabitsEnabled={subHabitsEnabled}
              onToggleSubHabitsEnabled={() => setSubHabitsEnabled((v) => !v)}
              subHabits={subHabits}
              onOpenSubHabitEditor={(editingId, name) => setSubHabitEditor({ visible: true, editingId, name })}
              onMoveSubHabit={(from, to) => {
                if (to < 0 || to >= subHabits.length) return;
                setSubHabits((prev) => {
                  const next = [...prev];
                  const tmp = next[from];
                  next[from] = next[to];
                  next[to] = tmp;
                  return next.map((it, i) => ({ ...it, sortOrder: i }));
                });
              }}
              onDeleteSubHabit={(item) => {
                Alert.alert(`删除${subLabel.singular}`, `确定删除「${item.name}」？`, [
                  { text: '取消', style: 'cancel' },
                  {
                    text: '删除',
                    style: 'destructive',
                    onPress: () =>
                      setSubHabits((prev) =>
                        prev.filter((it) => it.id !== item.id).map((it, i) => ({ ...it, sortOrder: i })),
                      ),
                  },
                ]);
              }}
              onAddSubHabit={() => setSubHabitEditor({ visible: true, editingId: null, name: '' })}
              subLabel={subLabel}
              colors={colors}
            />
          ) : null}

          {habitKind === 'build' && activeTile === 'expected' ? (
                <AppCard variant="default" padded style={styles.sectionCardInner}>
                  <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.text }]}>达成条件</Text>
                  <Text style={[Typography.caption, styles.expectedGoalHint, { color: colors.textSecondary }]}>
                    选择用累计天数、累计次数或连续天数作为完成依据
                  </Text>
                  <View style={styles.expectedGoalTabs}>
                    {BUILD_EXPECTED_CONDITION_TABS.map((tab) => {
                      const active = expectedGoalTab === tab.key;
                      return (
                        <Pressable
                          key={tab.key}
                          onPress={() => {
                            setExpectedGoalTab(tab.key);
                            if (tab.key === 'none') return;
                            const max = tab.key === 'times' ? 9999 : 999;
                            setExpectedGoalValue((v) => Math.min(max, Math.max(1, v)));
                          }}
                          style={[
                            styles.expectedGoalTab,
                            active
                              ? { backgroundColor: colors.primary, borderColor: colors.primary }
                              : { backgroundColor: colors.surface, borderColor: colors.outline },
                          ]}>
                          <Text
                            style={[
                              Typography.bodyStrong,
                              styles.expectedGoalTabText,
                              { color: active ? colors.onPrimary : colors.textSecondary },
                            ]}>
                            {tab.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {expectedGoalTab !== 'none' &&
                  (expectedGoalTab === 'days' ||
                    expectedGoalTab === 'times' ||
                    expectedGoalTab === 'consecutive_days') ? (
                    <NumberControl
                      label={
                        expectedGoalTab === 'times'
                          ? '目标次数'
                          : expectedGoalTab === 'consecutive_days'
                            ? '连续天数'
                            : '累计天数'
                      }
                      value={expectedGoalValue}
                      onMinus={() => setExpectedGoalValue((v) => Math.max(1, v - 1))}
                      onPlus={() => setExpectedGoalValue((v) => Math.min(buildGoalMaxValue, v + 1))}
                      textColor={colors.text}
                      mutedColor={colors.textSecondary}
                    />
                  ) : null}
                </AppCard>
          ) : null}

          {activeTile === 'reminder' ? (
            <AddHabitReminderPane
              schedulePlacementHint={schedulePlacementHint}
              reminderEnabled={reminderEnabled}
              onToggleReminderEnabled={() => setReminderEnabled((v) => !v)}
              reminderTime={reminderTime}
              onOpenReminderTimePicker={() => setReminderTimePickerOpen(true)}
              reminderIntensity={reminderIntensity}
              onSetReminderIntensity={setReminderIntensity}
              colors={colors}
            />
          ) : null}

          {activeTile === 'cycle' && habitKind !== 'break' ? (
              <AppCard variant="muted" padded={false} style={styles.cycleSectionOuter}>
                <View style={[styles.tabWrap, { backgroundColor: colors.capsule }]}>
                  {(habitKind === 'task' ? TASK_CYCLE_TABS : buildCycleTabs).map((tab) => {
                    const active = tab === activeTab;
                    return (
                      <Pressable
                        key={tab}
                        onPress={() => setActiveTab(tab as CycleTab & TaskRepeatPeriod)}
                        style={({ pressed }) => [
                          styles.tabItem,
                          active && [{ backgroundColor: colors.surface }, shadows.card],
                          pressed && { opacity: 0.9 },
                        ]}>
                        <Text
                          style={[
                            Typography.caption,
                            styles.tabText,
                            { color: active ? colors.text : colors.textSecondary },
                          ]}>
                          {tab}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={[styles.cycleBody, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
                  {habitKind === 'build' &&
                  (activeTab === '每周N天' || activeTab === '每月N天') ? (
                    <Text style={[Typography.body, styles.cycleHintText, { color: colors.textSecondary }]}>
                      「每周 / 每月 N 天」已归入周期配额；可改选上方节奏循环，或新建一条周期配额承接凑量目标
                    </Text>
                  ) : null}
                  {habitKind === 'task' ? (
                    <Text style={[Typography.body, styles.cycleHintText, { color: colors.textSecondary }]}>
                      在
                      <Text style={[Typography.h3, styles.cycleHintStrong, { color: colors.text }]}>
                        {' '}
                        {(TASK_CYCLE_TABS as string[]).includes(activeTab) ? activeTab : DEFAULT_TASK_REPEAT_PERIOD}
                        {' '}
                      </Text>
                      周期内完成预期目标后，本周期内不再展示
                    </Text>
                  ) : null}

                  {habitKind !== 'task' && activeTab === '每天' ? (
                    <Text style={[Typography.body, styles.cycleHintText, { color: colors.textSecondary }]}>
                      每天都可打卡，全年无休
                    </Text>
                  ) : null}

                  {habitKind !== 'task' && activeTab === '每周定期' ? (
                    <>
                      <Text style={[Typography.caption, styles.cycleLabel, { color: colors.textSecondary }]}>工作日</Text>
                      <View style={styles.dayRow}>
                        {WORK_DAYS.map((day) => {
                          const selected = selectedDays.includes(day);
                          return (
                            <Pressable
                              key={day}
                              onPress={() => toggleWeekDay(day)}
                              style={[
                                styles.dayBtn,
                                selected
                                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                                  : { backgroundColor: colors.input, borderColor: colors.outline },
                              ]}>
                              <Text
                                style={[
                                  Typography.caption,
                                  styles.dayBtnText,
                                  { color: selected ? colors.onPrimary : colors.textSecondary },
                                ]}>
                                {day}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <Text
                        style={[
                          Typography.caption,
                          styles.cycleLabel,
                          { color: colors.textSecondary, marginTop: Spacing.lg },
                        ]}>
                        周末
                      </Text>
                      <View style={styles.dayRow}>
                        {WEEKEND_DAYS.map((day) => {
                          const selected = selectedDays.includes(day);
                          return (
                            <Pressable
                              key={day}
                              onPress={() => toggleWeekDay(day)}
                              style={[
                                styles.dayBtn,
                                selected
                                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                                  : { backgroundColor: colors.input, borderColor: colors.outline },
                              ]}>
                              <Text
                                style={[
                                  Typography.caption,
                                  styles.dayBtnText,
                                  { color: selected ? colors.onPrimary : colors.textSecondary },
                                ]}>
                                {day}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}

                  {habitKind !== 'task' && activeTab === '每周N天' ? (
                    <>
                      <Text style={[Typography.body, styles.cycleHintText, { color: colors.textSecondary }]}>
                        每周完成任意{' '}
                        <Text style={[Typography.h3, styles.cycleHintStrong, { color: colors.text }]}>{weeklyNDays}</Text>{' '}
                        天即可
                      </Text>
                      <View style={styles.dayRow}>
                        {Array.from({ length: 7 }, (_, i) => i + 1).map((num) => (
                          <Pressable
                            key={num}
                            onPress={() => setWeeklyNDays(num)}
                            style={[
                              styles.smallCountBtn,
                              { borderColor: colors.outline },
                              weeklyNDays === num && {
                                backgroundColor: colors.primary,
                                borderColor: colors.primary,
                              },
                            ]}>
                            <Text
                              style={[
                                Typography.bodyStrong,
                                styles.smallCountText,
                                { color: weeklyNDays === num ? colors.onPrimary : colors.text },
                              ]}>
                              {num}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </>
                  ) : null}

                  {habitKind !== 'task' && activeTab === '每月定期' ? (
                    <>
                      <View style={styles.monthFilterGrid}>
                        {MONTH_FILTERS.map((filter) => {
                          const active = activeMonthlyFilter === filter;
                          return (
                            <Pressable
                              key={filter}
                              onPress={() => handleMonthlyFilter(filter)}
                              style={[
                                styles.monthFilterBtn,
                                active
                                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                                  : { backgroundColor: colors.surface, borderColor: colors.outline },
                              ]}>
                              <Text
                                style={[
                                  Typography.bodyStrong,
                                  styles.monthFilterText,
                                  { color: active ? colors.onPrimary : colors.textSecondary },
                                ]}>
                                {filter}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <View style={styles.monthDaysGrid}>
                        {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => {
                          const selected = monthlySpecificDays.includes(day);
                          return (
                            <Pressable
                              key={day}
                              onPress={() => toggleMonthlyDay(day)}
                              style={[
                                styles.monthDayBtn,
                                selected
                                  ? { backgroundColor: colors.primary, borderColor: colors.primary }
                                  : { backgroundColor: colors.surface, borderColor: colors.outline },
                              ]}>
                              <Text
                                style={[
                                  Typography.bodyStrong,
                                  styles.monthDayText,
                                  { color: selected ? colors.onPrimary : colors.textSecondary },
                                ]}>
                                {day}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : null}

                  {habitKind !== 'task' && activeTab === '每月N天' ? (
                    <>
                      <Text style={[Typography.body, styles.cycleHintText, { color: colors.textSecondary }]}>
                        每月完成任意{' '}
                        <Text style={[Typography.h3, styles.cycleHintStrong, { color: colors.text }]}>{monthlyNDays}</Text>{' '}
                        天即可
                      </Text>
                      <View style={styles.monthNWrap}>
                        {PRESET_MONTHLY_N_DAYS.map((n) => (
                          <Pressable
                            key={n}
                            onPress={() => setMonthlyNDays(n)}
                            style={[
                              styles.monthNPreset,
                              { borderColor: colors.outline },
                              monthlyNDays === n && {
                                backgroundColor: colors.primary,
                                borderColor: colors.primary,
                              },
                            ]}>
                            <Text
                              style={[
                                Typography.bodyStrong,
                                styles.monthNPresetText,
                                { color: monthlyNDays === n ? colors.onPrimary : colors.text },
                              ]}>
                              {n}d
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <View style={styles.customMonthNRow}>
                        <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.textSecondary }]}>
                          自定义天数
                        </Text>
                        <View style={styles.numberActions}>
                          <Pressable
                            onPress={() => setMonthlyNDays((v) => Math.max(1, v - 1))}
                            style={({ pressed }) => [
                              styles.numberBtn,
                              { backgroundColor: colors.surfaceMuted },
                              pressed && { opacity: 0.75 },
                            ]}>
                            <MaterialIcons name="remove" size={16} color={colors.textSecondary} />
                          </Pressable>
                          <Text style={[Typography.bodyStrong, styles.numberValue, { color: colors.text }]}>{monthlyNDays}</Text>
                          <Pressable
                            onPress={() => setMonthlyNDays((v) => Math.min(31, v + 1))}
                            style={({ pressed }) => [
                              styles.numberBtn,
                              { backgroundColor: colors.surfaceMuted },
                              pressed && { opacity: 0.75 },
                            ]}>
                            <MaterialIcons name="add" size={16} color={colors.textSecondary} />
                          </Pressable>
                        </View>
                      </View>
                    </>
                  ) : null}
                </View>
              </AppCard>
          ) : null}

          {/* —— 只读规则摘要 —— */}
          <HabitCard style={[styles.summaryCard, { backgroundColor: isDark ? tf.card : 'rgba(245,241,231,0.92)' }]}>
            <HabitSect title="当前类型会怎样计算" count="只读摘要" />
            <View style={styles.sumGrid}>
              {HBT_SUM[habitKind].cells.map((c) => (
                <View
                  key={c.b}
                  style={[styles.sumCell, { backgroundColor: isDark ? tf.paper2 : '#F4F0E6' }]}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: tf.ink2 }} numberOfLines={1}>
                    {c.b}
                  </Text>
                  <Text style={{ fontSize: 10, color: tf.faint, marginTop: 2 }} numberOfLines={1}>
                    {c.s}
                  </Text>
                </View>
              ))}
            </View>
            <View style={styles.sumBadgeRow}>
              <Text style={[styles.sumBadge, { backgroundColor: isDark ? tf.paper2 : '#F1EDE1', color: tf.muted }]}>
                {HBT_SUM[habitKind].title}
              </Text>
            </View>
          </HabitCard>
          <Text style={[styles.footnote, { color: tf.faint }]}>
            草稿实时写本机 · 保存失败只提示「仅本机」
          </Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          {
            paddingBottom: Spacing['3xl'] + Math.max(insets.bottom, Spacing.md),
            backgroundColor: colors.headerScrim,
            borderTopColor: colors.outline,
          },
        ]}>
        {isEditMode ? (
          <View style={{ gap: 8 }}>
            <AppButton
              variant={habitShelved ? 'primary' : 'secondary'}
              size="lg"
              fullWidth
              label={
                shelving
                  ? habitShelved
                    ? '恢复中…'
                    : '搁置中…'
                  : habitShelved
                    ? '恢复习惯'
                    : '搁置习惯'
              }
              loading={shelving}
              disabled={deleting || shelving || saving}
              onPress={handleToggleShelve}
            />
            <AppButton
              variant="danger"
              size="lg"
              fullWidth
              label="删除习惯"
              loading={deleting}
              disabled={deleting || shelving || saving}
              onPress={handleDelete}
            />
          </View>
        ) : (
          <AppButton
            variant="primary"
            size="lg"
            fullWidth
            label={saving ? '创建中…' : '创建习惯'}
            loading={saving}
            disabled={deleting || saving}
            onPress={() => void handleSave()}
          />
        )}
      </View>

      <Modal
        visible={numberEditor.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setNumberEditor((prev) => ({ ...prev, visible: false }))}>
        <View style={styles.iconModalRoot}>
          <Pressable style={[styles.iconModalBackdrop, { backgroundColor: colors.overlay }]} onPress={() => setNumberEditor((prev) => ({ ...prev, visible: false }))} />
          <View style={[styles.iconModalCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}> 
            <Text style={[Typography.title, styles.iconModalTitle, { color: colors.text }]}>{numberEditor.label}</Text>
            <TextInput
              autoFocus
              value={numberEditor.value}
              onChangeText={(value) => setNumberEditor((prev) => ({ ...prev, value: value.replace(/[^0-9]/g, '') }))}
              keyboardType="number-pad"
              style={[styles.subHabitEditorInput, Typography.body, { color: colors.text, backgroundColor: colors.surfaceSubtle, borderColor: colors.outline }]}
            />
            <AppButton variant="primary" size="md" label="确定" onPress={() => {
              const value = Number(numberEditor.value);
              if (!Number.isInteger(value) || value < numberEditor.min || value > numberEditor.max) {
                Alert.alert('输入无效', `请输入 ${numberEditor.min}～${numberEditor.max} 的整数`);
                return;
              }
              numberEditor.onSave(value);
              setNumberEditor((prev) => ({ ...prev, visible: false }));
            }} />
          </View>
        </View>
      </Modal>

      <Modal
        visible={subHabitEditor.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setSubHabitEditor({ visible: false, editingId: null, name: '' })}>
        <View style={styles.iconModalRoot}>
          <Pressable
            style={[styles.iconModalBackdrop, { backgroundColor: colors.overlay }]}
            onPress={() => setSubHabitEditor({ visible: false, editingId: null, name: '' })}
          />
          <View style={[styles.iconModalCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
            <Text style={[Typography.title, styles.iconModalTitle, { color: colors.text }]}>
              {habitSubItemsLabel(habitKind).editorTitle(!!subHabitEditor.editingId)}
            </Text>
            <TextInput
              value={subHabitEditor.name}
              onChangeText={(name) => setSubHabitEditor((prev) => ({ ...prev, name }))}
              placeholder={
                habitKind === 'task'
                  ? '例如：写大纲、改一稿'
                  : habitKind === 'break'
                    ? '例如：不抽烟、不晚睡刷手机'
                    : '例如：叠被子、喝一杯水'
              }
              placeholderTextColor={colors.textMuted}
              autoFocus
              style={[
                styles.subHabitEditorInput,
                Typography.body,
                {
                  color: colors.text,
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.outline,
                },
              ]}
            />
            <View style={styles.subHabitEditorActions}>
              <Pressable
                onPress={() => setSubHabitEditor({ visible: false, editingId: null, name: '' })}
                style={({ pressed }) => [
                  styles.subHabitEditorBtnGhost,
                  { borderColor: colors.outline, opacity: pressed ? 0.8 : 1 },
                ]}>
                <Text style={[Typography.bodyStrong, { color: colors.textSecondary }]}>取消</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const name = subHabitEditor.name.trim();
                  if (!name) {
                    Alert.alert('提示', '请输入子习惯名称');
                    return;
                  }
                  setSubHabits((prev) => {
                    if (subHabitEditor.editingId) {
                      return prev.map((it) =>
                        it.id === subHabitEditor.editingId ? { ...it, name } : it,
                      );
                    }
                    return [
                      ...prev,
                      { id: createHabitSubItemId(), name, sortOrder: prev.length },
                    ];
                  });
                  setSubHabitEditor({ visible: false, editingId: null, name: '' });
                }}
                style={({ pressed }) => [
                  styles.subHabitEditorBtnPrimary,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.88 : 1 },
                ]}>
                <Text style={[Typography.bodyStrong, { color: colors.onPrimary }]}>
                  {subHabitEditor.editingId ? '保存' : '添加'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={reminderTimePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReminderTimePickerOpen(false)}>
        <View style={styles.iconModalRoot}>
          <Pressable
            style={[styles.iconModalBackdrop, { backgroundColor: colors.overlay }]}
            onPress={() => setReminderTimePickerOpen(false)}
          />
          <View style={[styles.reminderPickerCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
            <Text style={[Typography.title, styles.iconModalTitle, { color: colors.text }]}>选择提醒时间</Text>
            <DateTimePicker
              value={reminderTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'spinner'}
              themeVariant={scheme === 'dark' ? 'dark' : 'light'}
              locale={Platform.OS === 'ios' ? 'zh_CN' : undefined}
              onChange={(_, date) => {
                if (date) setReminderTime(date);
              }}
            />
            <View style={styles.reminderPickerActions}>
              <Pressable
                onPress={() => setReminderTimePickerOpen(false)}
                style={({ pressed }) => [
                  styles.reminderPickerBtnGhost,
                  { borderColor: colors.outline },
                  pressed && { opacity: 0.85 },
                ]}>
                <Text style={[Typography.bodyStrong, styles.reminderPickerBtnGhostText, { color: colors.textSecondary }]}>
                  取消
                </Text>
              </Pressable>
              <AppButton
                variant="primary"
                size="md"
                label="确定"
                onPress={() => setReminderTimePickerOpen(false)}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={executionTimePicker != null}
        transparent
        animationType="fade"
        onRequestClose={() => setExecutionTimePicker(null)}>
        <View style={styles.iconModalRoot}>
          <Pressable
            style={[styles.iconModalBackdrop, { backgroundColor: colors.overlay }]}
            onPress={() => setExecutionTimePicker(null)}
          />
          <View style={[styles.reminderPickerCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
            <Text style={[Typography.title, styles.iconModalTitle, { color: colors.text }]}>
              {executionTimePicker === 'end' ? '选择结束时间' : '选择开始时间'}
            </Text>
            <DateTimePicker
              value={executionTimePicker === 'end' ? executionEndTime : executionStartTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'spinner'}
              themeVariant={scheme === 'dark' ? 'dark' : 'light'}
              locale={Platform.OS === 'ios' ? 'zh_CN' : undefined}
              onChange={(_, date) => {
                if (!date || !executionTimePicker) return;
                if (executionTimePicker === 'start') {
                  setExecutionStartTime(date);
                  setExecutionEndTime((prev) => {
                    const startAxis = wallHmToHabitLogicalMinutes(
                      date.getHours(),
                      date.getMinutes(),
                      dayBoundary,
                    );
                    let endAxis = wallHmToHabitLogicalMinutes(
                      prev.getHours(),
                      prev.getMinutes(),
                      dayBoundary,
                    );
                    const dayEnd = scheduleEndMinutesFromDayBoundary(dayBoundary);
                    if (!(endAxis > startAxis) && dayEnd > SCHEDULE_DAY_END_MAX_MINUTES) {
                      const asNext =
                        prev.getHours() * 60 + prev.getMinutes() + SCHEDULE_DAY_END_MAX_MINUTES;
                      if (asNext > startAxis && asNext <= dayEnd) endAxis = asNext;
                    }
                    if (endAxis > startAxis) return prev;
                    const range = normalizeHabitExecutionRange(
                      {
                        startHour: date.getHours(),
                        startMinute: date.getMinutes(),
                        endHour: date.getHours(),
                        endMinute: date.getMinutes(),
                      },
                      dayBoundary,
                    );
                    const next = new Date(date);
                    next.setHours(range.endHour, range.endMinute, 0, 0);
                    return next;
                  });
                } else {
                  setExecutionEndTime(date);
                }
              }}
            />
            <View style={styles.reminderPickerActions}>
              <Pressable
                onPress={() => setExecutionTimePicker(null)}
                style={({ pressed }) => [
                  styles.reminderPickerBtnGhost,
                  { borderColor: colors.outline },
                  pressed && { opacity: 0.85 },
                ]}>
                <Text style={[Typography.bodyStrong, styles.reminderPickerBtnGhostText, { color: colors.textSecondary }]}>
                  取消
                </Text>
              </Pressable>
              <AppButton
                variant="primary"
                size="md"
                label="确定"
                onPress={() => {
                  if (executionTimePicker === 'end') {
                    const startAxis = wallHmToHabitLogicalMinutes(
                      executionStartTime.getHours(),
                      executionStartTime.getMinutes(),
                      dayBoundary,
                    );
                    let endAxis = wallHmToHabitLogicalMinutes(
                      executionEndTime.getHours(),
                      executionEndTime.getMinutes(),
                      dayBoundary,
                    );
                    const dayEnd = scheduleEndMinutesFromDayBoundary(dayBoundary);
                    if (!(endAxis > startAxis) && dayEnd > SCHEDULE_DAY_END_MAX_MINUTES) {
                      const asNext =
                        executionEndTime.getHours() * 60 +
                        executionEndTime.getMinutes() +
                        SCHEDULE_DAY_END_MAX_MINUTES;
                      if (asNext > startAxis && asNext <= dayEnd) endAxis = asNext;
                    }
                    if (!(endAxis > startAxis)) {
                      const range = normalizeHabitExecutionRange(
                        {
                          startHour: executionStartTime.getHours(),
                          startMinute: executionStartTime.getMinutes(),
                          endHour: executionEndTime.getHours(),
                          endMinute: executionEndTime.getMinutes(),
                        },
                        dayBoundary,
                      );
                      const next = new Date(executionStartTime);
                      next.setHours(range.endHour, range.endMinute, 0, 0);
                      setExecutionEndTime(next);
                      toast.info('结束须晚于开始（按日界逻辑日），已自动调整');
                    }
                  }
                  setExecutionTimePicker(null);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <ReviewCreateRefHost />
      <AiParseHabitSheet
        visible={aiHabitOpen}
        onClose={() => setAiHabitOpen(false)}
        onApply={(draft: TaskParseHabitJson) => {
          setHabitName(draft.name.slice(0, 24));
          const kind = draft.habitKind;
          if (kind === 'build' || kind === 'break' || kind === 'task') {
            setHabitKind(kind);
          }
          if (draft.daily_goal != null && (kind === 'build' || kind === 'break' || !kind)) {
            setDailyGoal(draft.daily_goal);
          }
          if (draft.reward_points != null) {
            setRewardPointsText(String(draft.reward_points));
          }
          if (draft.reminder) {
            if (draft.reminder.enabled) {
              setReminderEnabled(true);
              setReminderOpen(true);
              setReminderTime(() => {
                const d = new Date();
                d.setHours(draft.reminder?.hour ?? 8, draft.reminder?.minute ?? 0, 0, 0);
                return d;
              });
            } else {
              setReminderEnabled(false);
            }
          }
        }}
      />
    </SafeAreaView>
  );
}
