/**
 * schedule-picker · 日期/时刻 Tab + 快捷芯片（1.G.3a）纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  PICK_RISE_MS,
} from '@/hooks/tasks/schedule-picker-calendar-helpers';
import { schedulePickerCalendarStyles as styles } from '@/components/tasks/schedule-picker-calendar.styles';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import * as React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

export type SchedulePickerTabMode = 'date' | 'time';

export type SchedulePickerDateChromeProps = {
  enterAnimate: boolean;
  holdEntrance: boolean;
  riseStaggerMs: number;
  tab: SchedulePickerTabMode;
  onSelectDateTab: () => void;
  onSelectTimeTab: () => void;
  isSingleDayLimit: boolean;
  tabSlide: Animated.Value;
  pickTabWidth: number;
  onPickTabLayout: (width: number) => void;
  trackColor: string;
  indicatorColor: string;
  pond: string;
  muted: string;
  chips: string[];
  selectedQuickChip: string;
  onQuickChipPress: (chip: string) => void;
  isDark: boolean;
  paper2: string;
  lily2: string;
};

export function SchedulePickerDateChrome({
  enterAnimate,
  holdEntrance,
  riseStaggerMs,
  tab,
  onSelectDateTab,
  onSelectTimeTab,
  isSingleDayLimit,
  tabSlide,
  pickTabWidth,
  onPickTabLayout,
  trackColor,
  indicatorColor,
  pond,
  muted,
  chips,
  selectedQuickChip,
  onQuickChipPress,
  isDark,
  paper2,
  lily2,
}: SchedulePickerDateChromeProps) {
  return (
    <>
      <FoldRiseIn
        animate={enterAnimate}
        index={0}
        duration={PICK_RISE_MS}
        staggerMs={riseStaggerMs}
        fromY={10}
        fromScale={0.985}
        holdHidden={holdEntrance}>
        <View
          style={[styles.pickTabs, { backgroundColor: trackColor }]}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0) onPickTabLayout(w);
          }}>
          {pickTabWidth > 0 ? (
            <Animated.View
              style={[
                styles.pickTabInd,
                {
                  backgroundColor: indicatorColor,
                  width: (pickTabWidth - 6) / 2,
                  transform: [
                    {
                      translateX: tabSlide.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, (pickTabWidth - 6) / 2],
                      }),
                    },
                  ],
                },
              ]}
            />
          ) : null}
          <Pressable onPress={onSelectDateTab} style={styles.pickTabBtn}>
            <Text
              style={[
                styles.pickTabText,
                { color: tab === 'date' ? pond : muted, fontWeight: tab === 'date' ? '700' : '600' },
              ]}>
              日期
            </Text>
          </Pressable>
          <Pressable
            disabled={isSingleDayLimit}
            onPress={onSelectTimeTab}
            style={[styles.pickTabBtn, isSingleDayLimit && { opacity: 0.45 }]}>
            <Text
              style={[
                styles.pickTabText,
                { color: tab === 'time' ? pond : muted, fontWeight: tab === 'time' ? '700' : '600' },
              ]}>
              时刻
            </Text>
          </Pressable>
        </View>
      </FoldRiseIn>

      <FoldRiseIn
        animate={enterAnimate}
        index={1}
        duration={PICK_RISE_MS}
        staggerMs={riseStaggerMs}
        fromY={10}
        fromScale={0.985}
        holdHidden={holdEntrance}>
        <View style={styles.chipsWrap}>
          {chips.map((chip) => {
            const isActive = selectedQuickChip === chip;
            return (
              <Pressable
                key={chip}
                onPress={() => onQuickChipPress(chip)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isActive ? lily2 : isDark ? paper2 : '#F1EDE1',
                    borderColor: isActive ? '#B7CA9C' : 'transparent',
                    borderWidth: isActive ? 1 : 0,
                  },
                ]}>
                <Text style={[styles.chipText, { color: isActive ? '#42613E' : muted }]}>{chip}</Text>
              </Pressable>
            );
          })}
        </View>
      </FoldRiseIn>
    </>
  );
}

/** 供页层复用：与原先 TaskFoldMotion.schedBlockStagger 对齐 */
export const SCHEDULE_PICKER_RISE_STAGGER = TaskFoldMotion.schedBlockStagger;
