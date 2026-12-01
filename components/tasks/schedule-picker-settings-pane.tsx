/**
 * schedule-picker · 时间开关 / 时刻行 / 提醒重复摘要（1.G.3b）纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { PICK_RISE_MS } from '@/hooks/tasks/schedule-picker-calendar-helpers';
import type { DateLimit } from '@/hooks/tasks/schedule-picker-helpers';
import { formatLimitLabel } from '@/hooks/tasks/schedule-picker-helpers';
import { schedulePickerSettingsStyles as styles } from '@/components/tasks/schedule-picker-settings.styles';
import type { SchedulePickerTabMode } from '@/components/tasks/schedule-picker-date-chrome';
import { TaskFoldSwitch } from '@/components/tasks/task-fold-switch';
import { MaterialIcons } from '@expo/vector-icons';
import * as React from 'react';
import { Pressable, Text, View } from 'react-native';

export type SchedulePickerSettingsPaneProps = {
  enterAnimate: boolean;
  holdEntrance: boolean;
  riseStaggerMs: number;
  tab: SchedulePickerTabMode;
  hasExactTime: boolean;
  allDay: boolean;
  onToggleExactOrAllDay: (next: boolean) => void;
  selectedDayLabel: string;
  sage: string;
  ink2: string;
  faint: string;
  muted: string;
  frog: string;
  line2: string;
  foldCardBg: string;
  monoFontFamily?: string;
  startTimeLabel: string;
  endTimeLabel: string;
  onOpenStartTime: () => void;
  onOpenEndTime: () => void;
  onOpenAi: () => void;
  onOpenReminder: () => void;
  reminderSettingHint: string;
  showReminderTimeRow: boolean;
  reminderTimeLabel: string;
  onOpenReminderTime: () => void;
  advanceLabel: string;
  onOpenAdvance: () => void;
  onOpenRepeat: () => void;
  repeatSummary: string;
  dateLimit: DateLimit | null;
  isDark: boolean;
  amber2: string;
  scoreBorder: string;
  amberInk: string;
};

export function SchedulePickerSettingsPane({
  enterAnimate,
  holdEntrance,
  riseStaggerMs,
  tab,
  hasExactTime,
  allDay,
  onToggleExactOrAllDay,
  selectedDayLabel,
  sage,
  ink2,
  faint,
  muted,
  frog,
  line2,
  foldCardBg,
  monoFontFamily,
  startTimeLabel,
  endTimeLabel,
  onOpenStartTime,
  onOpenEndTime,
  onOpenAi,
  onOpenReminder,
  reminderSettingHint,
  showReminderTimeRow,
  reminderTimeLabel,
  onOpenReminderTime,
  advanceLabel,
  onOpenAdvance,
  onOpenRepeat,
  repeatSummary,
  dateLimit,
  isDark,
  amber2,
  scoreBorder,
  amberInk,
}: SchedulePickerSettingsPaneProps) {
  const showTimeRow = tab === 'date' ? hasExactTime : !allDay;

  return (
    <>
      <FoldRiseIn
        animate={enterAnimate}
        index={3}
        duration={PICK_RISE_MS}
        staggerMs={riseStaggerMs}
        fromY={10}
        fromScale={0.985}
        holdHidden={holdEntrance}>
        <View style={styles.alltog}>
          <View style={[styles.dot, { backgroundColor: sage }]} />
          <Text style={{ fontSize: 13, color: ink2, fontWeight: '600' }}>
            {tab === 'date' ? '具体时间' : '全天'}
          </Text>
          <TaskFoldSwitch
            value={tab === 'date' ? hasExactTime : allDay}
            onValueChange={onToggleExactOrAllDay}
            accessibilityLabel={tab === 'date' ? '具体时间' : '全天'}
          />
          <Text style={{ marginLeft: 'auto', fontSize: 11, color: faint }}>{selectedDayLabel}</Text>
        </View>

        {showTimeRow ? (
          <View style={styles.timerow}>
            <Pressable
              onPress={onOpenStartTime}
              style={[styles.timebox, { borderColor: line2, backgroundColor: foldCardBg }]}>
              <View>
                <Text style={styles.timeboxSmall}>开始</Text>
                <Text style={[styles.timeboxBig, { color: ink2, fontFamily: monoFontFamily }]}>
                  {startTimeLabel}
                </Text>
              </View>
              <Text style={{ marginLeft: 'auto', color: faint }}>⌄</Text>
            </Pressable>
            <Pressable
              onPress={onOpenEndTime}
              style={[styles.timebox, { borderColor: line2, backgroundColor: foldCardBg }]}>
              <View>
                <Text style={styles.timeboxSmall}>结束</Text>
                <Text style={[styles.timeboxBig, { color: ink2, fontFamily: monoFontFamily }]}>
                  {endTimeLabel}
                </Text>
              </View>
              <Text style={{ marginLeft: 'auto', color: faint }}>⌄</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          style={[styles.pickrow, { borderTopColor: 'rgba(232,224,210,0.52)' }]}
          onPress={onOpenAi}>
          <Text style={[styles.pl, { color: muted }]}>一句话改</Text>
          <View style={styles.pv}>
            <MaterialIcons name="auto-awesome" size={14} color={frog} />
            <Text style={{ fontSize: 13, fontWeight: '600', color: frog }} numberOfLines={1}>
              AI 解析日程
            </Text>
          </View>
          <Text style={{ fontSize: 11, color: muted }}>›</Text>
        </Pressable>
        <Pressable
          style={[styles.pickrow, { borderTopColor: 'rgba(232,224,210,0.52)' }]}
          onPress={onOpenReminder}>
          <Text style={[styles.pl, { color: muted }]}>截止提醒</Text>
          <View style={styles.pv}>
            <MaterialIcons name="notifications-none" size={14} color={muted} />
            <Text style={{ fontSize: 13, fontWeight: '600', color: ink2 }} numberOfLines={1}>
              {reminderSettingHint}
            </Text>
          </View>
          <Text style={{ fontSize: 11, color: muted }}>修改 ›</Text>
        </Pressable>
        {showReminderTimeRow ? (
          <Pressable
            style={[styles.pickrow, { borderTopColor: 'rgba(232,224,210,0.52)' }]}
            onPress={onOpenReminderTime}>
            <Text style={[styles.pl, { color: muted }]}>提醒时刻</Text>
            <View style={styles.pv}>
              <MaterialIcons name="access-time" size={14} color={muted} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: ink2 }}>{reminderTimeLabel}</Text>
            </View>
            <Text style={{ fontSize: 11, color: muted }}>›</Text>
          </Pressable>
        ) : null}
        <Pressable
          style={[styles.pickrow, { borderTopColor: 'rgba(232,224,210,0.52)' }]}
          onPress={onOpenAdvance}>
          <Text style={[styles.pl, { color: muted }]}>入格提前</Text>
          <View style={styles.pv}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: ink2 }}>{advanceLabel}</Text>
          </View>
          <Text style={{ fontSize: 11, color: muted }}>›</Text>
        </Pressable>
        <Pressable
          style={[styles.pickrow, { borderTopColor: 'rgba(232,224,210,0.52)' }]}
          onPress={onOpenRepeat}>
          <Text style={[styles.pl, { color: muted }]}>重复</Text>
          <View style={styles.pv}>
            <MaterialIcons name="repeat" size={14} color={muted} />
            <Text style={{ fontSize: 13, fontWeight: '600', color: ink2 }} numberOfLines={1}>
              {repeatSummary}
            </Text>
          </View>
          <Text style={{ fontSize: 11, color: muted, marginLeft: 2 }}>›</Text>
        </Pressable>
      </FoldRiseIn>

      {dateLimit?.end || dateLimit?.start ? (
        <FoldRiseIn
          animate={enterAnimate}
          index={4}
          duration={PICK_RISE_MS}
          staggerMs={riseStaggerMs}
          fromY={8}
          fromScale={0.985}
          holdHidden={holdEntrance}>
          <View
            style={[
              styles.boundHint,
              {
                backgroundColor: isDark ? amber2 : '#F8ECD7',
                borderColor: isDark ? scoreBorder : '#E8CDA2',
              },
            ]}>
            <Text style={{ fontSize: 11, color: amberInk, lineHeight: 16 }}>
              {dateLimit.end
                ? `父项目截止 ${formatLimitLabel(dateLimit.end)} · 超出范围的日期会被钳制并提示。`
                : `不早于 ${formatLimitLabel(dateLimit.start!)} · 超出范围的日期会被钳制并提示。`}
            </Text>
          </View>
        </FoldRiseIn>
      ) : null}

      <FoldRiseIn
        animate={enterAnimate}
        index={5}
        duration={PICK_RISE_MS}
        staggerMs={riseStaggerMs}
        fromY={6}
        fromScale={0.99}
        holdHidden={holdEntrance}>
        <View style={styles.hintline}>
          <MaterialIcons name="lightbulb-outline" size={14} color={faint} />
          <Text style={{ flex: 1, fontSize: 11, color: faint, lineHeight: 16 }}>
            确认后结果回传调用方；日期与时刻两个 Tab 共享同一份草稿。
          </Text>
        </View>
      </FoldRiseIn>
    </>
  );
}
