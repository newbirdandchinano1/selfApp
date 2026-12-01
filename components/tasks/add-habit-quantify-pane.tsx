import { HabitAccordion } from '@/components/tasks/habit-create-chrome';
import { NumberControl } from '@/components/tasks/add-habit-number-control';
import {
  describeTaskExpectedGoalConstraints,
  getTaskExpectedGoalMaxValue,
  type TaskRepeatPeriod,
} from '@/hooks/bridges/repositories/habits/habit-task-period';
import { type BuildHabitExpectedGoalType } from '@/hooks/bridges/repositories/habits/habit-goal';
import { formatHabitExecutionHmLabel } from '@/hooks/bridges/repositories/habits/habit-execution-time';
import { type TasksDayBoundary } from '@/hooks/bridges/tasks-logical-day';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Radius, Spacing, Typography } from '@/constants/design-tokens';

export type AddHabitExpectedGoalTab = 'none' | BuildHabitExpectedGoalType;

const EXPECTED_GOAL_TABS: { key: AddHabitExpectedGoalTab; label: string }[] = [
  { key: 'none', label: '不限' },
  { key: 'days', label: '按天数' },
  { key: 'times', label: '按次数' },
];

type QuantifyColors = {
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryMuted: string;
  surface: string;
  surfaceSubtle: string;
  successSwitch: string;
  capsule: string;
  outline: string;
  onPrimary: string;
};

export function AddHabitQuantifyPane({
  open,
  onToggle,
  habitKind,
  quantifyEnabled,
  onToggleQuantify,
  colors,
  faintColor,
  unitInput,
  onChangeUnit,
  eachPlus,
  setEachPlus,
  dailyGoal,
  setDailyGoal,
  consecutiveTargetDays,
  setConsecutiveTargetDays,
  openNumberEditor,
  executionAllDay,
  setExecutionAllDay,
  executionStartTime,
  executionEndTime,
  setExecutionTimePicker,
  dayBoundary,
  expectedGoalTab,
  setExpectedGoalTab,
  expectedGoalValue,
  setExpectedGoalValue,
  taskGoalTypeOptions,
  taskGoalMaxValue,
  taskRepeatPeriod,
}: {
  open: boolean;
  onToggle: () => void;
  habitKind: 'build' | 'break' | 'task';
  quantifyEnabled: boolean;
  onToggleQuantify: () => void;
  colors: QuantifyColors;
  faintColor: string;
  unitInput: string;
  onChangeUnit: (value: string) => void;
  eachPlus: number;
  setEachPlus: React.Dispatch<React.SetStateAction<number>>;
  dailyGoal: number | null;
  setDailyGoal: React.Dispatch<React.SetStateAction<number | null>>;
  consecutiveTargetDays: number | null;
  setConsecutiveTargetDays: React.Dispatch<React.SetStateAction<number | null>>;
  openNumberEditor: (label: string, value: number, min: number, max: number, onSave: (value: number) => void) => void;
  executionAllDay: boolean;
  setExecutionAllDay: (value: boolean) => void;
  executionStartTime: Date;
  executionEndTime: Date;
  setExecutionTimePicker: (value: 'start' | 'end' | null) => void;
  dayBoundary: TasksDayBoundary;
  expectedGoalTab: AddHabitExpectedGoalTab;
  setExpectedGoalTab: (value: AddHabitExpectedGoalTab) => void;
  expectedGoalValue: number;
  setExpectedGoalValue: React.Dispatch<React.SetStateAction<number>>;
  taskGoalTypeOptions: BuildHabitExpectedGoalType[];
  taskGoalMaxValue: number;
  taskRepeatPeriod: TaskRepeatPeriod;
}) {
  return (
    <HabitAccordion
      open={open}
      onToggle={onToggle}
      icon={<MaterialIcons name="bar-chart" size={14} color="#5C7B54" />}
      iconTone="green"
      title="量化记录"
      subtitle="关掉后仅记录「做过 / 没做」"
      headerRight={
        <Pressable
          onPress={onToggleQuantify}
          style={[
            styles.switchTrack,
            habitKind === 'break' && styles.switchForced,
            { backgroundColor: quantifyEnabled ? colors.successSwitch : colors.capsule },
          ]}>
          <View style={[styles.switchDot, quantifyEnabled && styles.switchDotOn]} />
        </Pressable>
      }>
      <View style={styles.quantifyTop}>
        <View>
          <Text style={[Typography.bodyStrong, styles.quantifyTitle, { color: colors.text }]}>启用量化记录</Text>
          <Text style={[Typography.caption, styles.quantifyHint, { color: colors.textSecondary }]}>
            追踪喝水杯数、运动时长等数值
          </Text>
        </View>
      </View>

      {quantifyEnabled ? (
        <View style={[styles.quantifyBody, { borderTopColor: colors.outline }]}>
          <View style={[styles.unitRow, { borderBottomColor: colors.outline }]}>
            <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.text }]}>单位</Text>
            <TextInput
              value={unitInput}
              onChangeText={onChangeUnit}
              placeholder="杯 / 分钟 / 页"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.unitInput,
                Typography.body,
                { backgroundColor: colors.surfaceSubtle, color: colors.text, borderRadius: Radius.sm },
              ]}
            />
          </View>
          <NumberControl
            label="每次 +"
            value={eachPlus}
            onMinus={() => setEachPlus((v) => Math.max(1, v - 1))}
            onPlus={() => setEachPlus((v) => Math.min(99, v + 1))}
            onValuePress={() => openNumberEditor('每次 +', eachPlus, 1, 99, setEachPlus)}
            textColor={colors.text}
            mutedColor={colors.textSecondary}
          />
          {habitKind !== 'task' ? (
            <NumberControl
              label="每日目标"
              value={habitKind === 'break' ? dailyGoal ?? 1 : dailyGoal}
              displayValue={
                habitKind === 'break' ? String(dailyGoal ?? 1) : dailyGoal === null ? '不限' : String(dailyGoal)
              }
              onMinus={() =>
                setDailyGoal((v) => {
                  if (habitKind === 'break') return Math.max(1, (v ?? 1) - 1);
                  if (v === null) return null;
                  if (v <= 1) return null;
                  return v - 1;
                })
              }
              onPlus={() =>
                setDailyGoal((v) => {
                  if (habitKind === 'break') return Math.min(99, (v ?? 1) + 1);
                  return v === null ? 1 : Math.min(99, v + 1);
                })
              }
              onValuePress={() =>
                openNumberEditor('每日目标', habitKind === 'break' ? dailyGoal ?? 1 : dailyGoal ?? 1, 1, 99, (v) => setDailyGoal(v))
              }
              showOptional={habitKind !== 'break'}
              textColor={colors.text}
              mutedColor={colors.textSecondary}
            />
          ) : null}
          {habitKind === 'break' ? (
            <>
              <Text style={[Typography.caption, styles.quantifyBreakHint, { color: colors.textSecondary }]}>
                当日记录次数低于此值视为达成目标（1 表示零次破戒）；达到此值起每次破戒才扣分
              </Text>
              <NumberControl
                label="连续目标天数"
                value={consecutiveTargetDays}
                displayValue={consecutiveTargetDays === null ? '无限' : String(consecutiveTargetDays)}
                onMinus={() =>
                  setConsecutiveTargetDays((v) => {
                    if (v === null) return null;
                    if (v <= 1) return null;
                    return v - 1;
                  })
                }
                onPlus={() => setConsecutiveTargetDays((v) => (v === null ? 1 : Math.min(999, v + 1)))}
                onValuePress={() =>
                  openNumberEditor('连续目标天数', consecutiveTargetDays ?? 7, 1, 999, setConsecutiveTargetDays)
                }
                showOptional
                textColor={colors.text}
                mutedColor={colors.textSecondary}
              />
            </>
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.executionTimeBlock,
          {
            borderTopColor: colors.outline,
            borderTopWidth: StyleSheet.hairlineWidth,
            marginTop: Spacing.sm,
            paddingTop: Spacing.md,
          },
        ]}>
        <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.text }]}>执行时间</Text>
        <Text style={[Typography.caption, styles.quantifyHint, { color: colors.textSecondary }]}>
          默认全天不入日程表；指定时间段后才会入格。可跨自然日午夜，但须落在同一逻辑日（与日界对齐）。与打卡提醒相互独立
        </Text>
        <View style={styles.executionModeRow}>
          {(
            [
              { key: 'allDay' as const, label: '全天' },
              { key: 'range' as const, label: '指定时间段' },
            ] as const
          ).map((opt) => {
            const on = opt.key === 'allDay' ? executionAllDay : !executionAllDay;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setExecutionAllDay(opt.key === 'allDay')}
                style={[
                  styles.executionModeChip,
                  {
                    borderColor: on ? colors.primary : colors.outline,
                    backgroundColor: on ? colors.primaryMuted : colors.surfaceSubtle,
                  },
                ]}>
                <Text style={[Typography.bodyStrong, { color: on ? colors.primary : colors.textSecondary, fontSize: 13 }]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {!executionAllDay ? (
          <View style={{ gap: Spacing.sm }}>
            <Pressable
              onPress={() => {
                if (Platform.OS === 'web') return;
                setExecutionTimePicker('start');
              }}
              style={[
                styles.reminderTimeRow,
                { borderColor: colors.outline, backgroundColor: colors.surfaceSubtle },
                Platform.OS === 'web' && { opacity: 0.65 },
              ]}>
              <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.text }]}>开始</Text>
              <View style={styles.reminderTimeRight}>
                <Text style={[Typography.title, styles.reminderTimeValue, { color: colors.text }]}>
                  {formatHabitExecutionHmLabel(executionStartTime.getHours(), executionStartTime.getMinutes(), dayBoundary)}
                </Text>
                {Platform.OS !== 'web' ? (
                  <MaterialIcons name="schedule" size={20} color={colors.textSecondary} />
                ) : null}
              </View>
            </Pressable>
            <Pressable
              onPress={() => {
                if (Platform.OS === 'web') return;
                setExecutionTimePicker('end');
              }}
              style={[
                styles.reminderTimeRow,
                { borderColor: colors.outline, backgroundColor: colors.surfaceSubtle },
                Platform.OS === 'web' && { opacity: 0.65 },
              ]}>
              <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.text }]}>结束</Text>
              <View style={styles.reminderTimeRight}>
                <Text style={[Typography.title, styles.reminderTimeValue, { color: colors.text }]}>
                  {formatHabitExecutionHmLabel(executionEndTime.getHours(), executionEndTime.getMinutes(), dayBoundary)}
                </Text>
                {Platform.OS !== 'web' ? (
                  <MaterialIcons name="schedule" size={20} color={colors.textSecondary} />
                ) : null}
              </View>
            </Pressable>
          </View>
        ) : null}
      </View>

      {habitKind === 'task' ? (
        <View
          style={[
            styles.expectedGoalBlock,
            quantifyEnabled && { borderTopColor: colors.outline, borderTopWidth: StyleSheet.hairlineWidth },
          ]}>
          <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.text }]}>预期目标</Text>
          <Text style={[Typography.caption, styles.expectedGoalHint, { color: colors.textSecondary }]}>
            在当前重复周期内达成后，本周期内不再展示；下一周期重新出现
          </Text>
          <Text style={[Typography.caption, styles.expectedGoalHint, { color: colors.textSecondary }]}>
            {describeTaskExpectedGoalConstraints(taskRepeatPeriod)}
          </Text>
          <View style={styles.expectedGoalTabs}>
            {EXPECTED_GOAL_TABS.filter((tab) => tab.key !== 'none' && taskGoalTypeOptions.includes(tab.key)).map((tab) => {
              const active = expectedGoalTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    setExpectedGoalTab(tab.key);
                    const max = getTaskExpectedGoalMaxValue(taskRepeatPeriod, tab.key as BuildHabitExpectedGoalType);
                    setExpectedGoalValue((v) => {
                      const next = tab.key === 'times' && v < 1 ? 1 : Math.max(1, v);
                      return Math.min(max, next);
                    });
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
          <NumberControl
            label={expectedGoalTab === 'times' ? '目标次数' : '目标天数'}
            value={expectedGoalValue}
            onMinus={() => setExpectedGoalValue((v) => Math.max(1, v - 1))}
            onPlus={() => setExpectedGoalValue((v) => Math.min(taskGoalMaxValue, v + 1))}
            textColor={colors.text}
            mutedColor={colors.textSecondary}
          />
        </View>
      ) : null}
      <Text style={[styles.hbtHint, { color: faintColor, marginTop: 6 }]}>
        {habitKind === 'break'
          ? '无记录 ≠ 达标；任一子习惯破戒，当日整体破戒。'
          : habitKind === 'task'
            ? '周期内达标才发积分；达标次日隐藏，下周期再现。'
            : '次数达到目标即算达标；0 次时不发积分。'}
      </Text>
    </HabitAccordion>
  );
}

const styles = {
  quantifyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quantifyTitle: { fontSize: 15 },
  quantifyHint: { marginTop: 2 },
  quantifyBreakHint: { marginTop: -4, marginBottom: 8, paddingHorizontal: 2 },
  quantifyBody: { borderTopWidth: 1, marginTop: 8, paddingTop: 16, gap: 2 },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  unitInput: { minWidth: 120, textAlign: 'center', paddingHorizontal: 16, paddingVertical: 12, fontSize: 14 },
  numberLabel: { fontSize: 14 },
  switchTrack: { width: 48, height: 26, borderRadius: 13, paddingHorizontal: 3, justifyContent: 'center' },
  switchForced: { shadowColor: '#C47055', shadowOpacity: 0.18, shadowRadius: 2, elevation: 1 },
  switchDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  switchDotOn: { alignSelf: 'flex-end' },
  executionTimeBlock: { gap: Spacing.sm, paddingHorizontal: 2 },
  executionModeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  executionModeChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  reminderTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  reminderTimeRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reminderTimeValue: { fontVariant: ['tabular-nums'] },
  expectedGoalBlock: { marginTop: 8, paddingTop: 12, gap: 8 },
  expectedGoalHint: { paddingHorizontal: 2, lineHeight: 18 },
  expectedGoalTabs: { flexDirection: 'row', gap: 12 },
  expectedGoalTab: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  expectedGoalTabText: { fontSize: 13 },
  hbtHint: { fontSize: 10, marginTop: 6, lineHeight: 14 },
};
