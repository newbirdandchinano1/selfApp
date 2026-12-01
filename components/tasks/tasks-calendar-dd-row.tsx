/**
 * 任务日历 · 日明细行
 */
import { tasksCalendarStyles as styles } from '@/components/tasks/tasks-calendar.styles';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type TasksCalendarDdRowProps = {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  meta: string;
  when: string;
  onPress: () => void;
  ink2: string;
  faint: string;
};

export function TasksCalendarDdRow({
  icon,
  iconBg,
  title,
  meta,
  when,
  onPress,
  ink2,
  faint,
}: TasksCalendarDdRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.ddrow, pressed && { opacity: 0.85 }]}>
      <View style={[styles.di2, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.dt}>
        <Text style={[styles.dtTitle, { color: ink2 }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.dtMeta, { color: faint }]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <Text style={[styles.when, { color: '#859385' }]}>{when}</Text>
    </Pressable>
  );
}
