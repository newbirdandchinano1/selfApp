import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { assignDisplayKindLabel } from '@/hooks/bridges/schedule/assign-kind-label';
import { scheduleBlockStyle } from '@/hooks/tasks/weekly-frog-schedule-block-colors';
import { styles } from './styles';
import type { ScheduleBlockKind, TodayCompactItem } from './types';

type Props = {
  item: TodayCompactItem;
  index: number;
  listLength: number;
  dense?: boolean;
  isDark: boolean;
  outline: string;
  primary: string;
  rose: string;
  onPress: () => void;
};

/** 最简态日程块行（块 UI） */
export function WeeklyFrogCompactRow({
  item,
  index,
  listLength,
  dense,
  isDark,
  outline,
  primary,
  rose,
  onPress,
}: Props) {
  'use no memo';
  const kind: ScheduleBlockKind = item.assignKind;
  const kindLabel = assignDisplayKindLabel(kind);
  const abandoned = !!item.abandoned;
  const settled = item.done || abandoned;
  const fill = scheduleBlockStyle(kind, {
    isPast: false,
    allDone: settled,
    isDark,
  });
  const kindLine = abandoned ? `${kindLabel} · 已放弃` : kindLabel;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${kindLabel} ${item.timeLabel} ${item.title}${
        abandoned ? '，已放弃' : item.done ? '，已完成' : ''
      }`}
      style={({ pressed }) => [
        styles.dlRow,
        index < listLength - 1 && { marginBottom: 2 },
        { opacity: pressed ? 0.88 : abandoned ? 0.78 : item.done ? 0.72 : 1 },
      ]}>
      <View style={styles.dlTime}>
        <Text style={[styles.dlTimeStart, { color: outline }]}>{item.timeLabel}</Text>
      </View>
      <View
        style={[
          styles.dlBlock,
          dense && styles.dlBlockDense,
          {
            backgroundColor: fill.backgroundColor,
            borderColor: fill.borderColor,
            borderStyle: fill.borderStyle,
          },
        ]}>
        <View style={styles.dlBlockMain}>
          <Text
            style={[
              styles.dlBlockTitle,
              {
                color: fill.titleColor,
                textDecorationLine: settled ? 'line-through' : 'none',
              },
            ]}
            numberOfLines={1}>
            {item.title}
          </Text>
          <Text
            style={[
              styles.dlBlockKind,
              dense && styles.dlBlockKindDense,
              { color: fill.titleColor },
            ]}
            numberOfLines={1}>
            {kindLine}
          </Text>
        </View>
        <View
          style={[
            styles.dlBlockCk,
            {
              borderColor: settled
                ? fill.doneOnLight
                  ? 'rgba(255,255,255,0.92)'
                  : fill.titleColor
                : fill.titleColor,
              backgroundColor: settled
                ? fill.doneOnLight
                  ? 'rgba(255,255,255,0.92)'
                  : kind === 'frog'
                    ? '#DDE9CB'
                    : fill.titleColor
                : 'transparent',
              opacity: settled ? 1 : 0.5,
            },
          ]}>
          {settled ? (
            <MaterialIcons
              name={abandoned ? 'block' : 'check'}
              size={8}
              color={
                fill.doneOnLight
                  ? abandoned
                    ? rose
                    : primary
                  : kind === 'frog'
                    ? '#35604A'
                    : '#fff'
              }
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function compactRowKey(item: TodayCompactItem): string {
  return (
    item.placement?.id ??
    (item.habit
      ? `habit-${item.habit.habitId}-${item.startMins}`
      : `vtask-${item.virtualTask?.taskId}-${item.startMins}`)
  );
}
