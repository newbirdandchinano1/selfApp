/**
 * 任务日历 · 日明细行（类型色条 + 标记 chips + 状态胶囊）
 */
import { tasksCalendarStyles as styles } from '@/components/tasks/tasks-calendar.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type TasksCalendarDdMark = {
  key: string;
  label: string;
  color: string;
  bg: string;
};

export type TasksCalendarDdStatusTone = 'done' | 'pending' | 'warn' | 'progress' | 'muted';

export type TasksCalendarDdRowProps = {
  icon: React.ReactNode;
  iconBg: string;
  /** 左侧类型色条 */
  accentColor: string;
  title: string;
  marks: TasksCalendarDdMark[];
  statusLabel: string;
  statusTone: TasksCalendarDdStatusTone;
  done?: boolean;
  onPress: () => void;
  ink2: string;
  faint: string;
  rowBorderColor?: string;
};

const STATUS_ICON: Record<
  TasksCalendarDdStatusTone,
  keyof typeof MaterialIcons.glyphMap | null
> = {
  done: 'check-circle',
  pending: 'radio-button-unchecked',
  warn: 'error-outline',
  progress: 'timelapse',
  muted: null,
};

export function TasksCalendarDdRow({
  icon,
  iconBg,
  accentColor,
  title,
  marks,
  statusLabel,
  statusTone,
  done = false,
  onPress,
  ink2,
  faint,
  rowBorderColor,
}: TasksCalendarDdRowProps) {
  const statusIcon = STATUS_ICON[statusTone];
  const statusColor =
    statusTone === 'done'
      ? '#4F7C51'
      : statusTone === 'warn'
        ? '#C47055'
        : statusTone === 'progress'
          ? '#D6974B'
          : faint;
  const statusBg =
    statusTone === 'done'
      ? 'rgba(79,124,81,0.14)'
      : statusTone === 'warn'
        ? 'rgba(196,112,85,0.14)'
        : statusTone === 'progress'
          ? 'rgba(214,151,75,0.14)'
          : 'rgba(152,161,151,0.12)';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}，${marks.map((m) => m.label).join('，')}，${statusLabel}`}
      style={({ pressed }) => [
        styles.ddrow,
        {
          borderLeftColor: accentColor,
          borderTopColor: rowBorderColor,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <View style={[styles.di2, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.dt}>
        <Text
          style={[styles.dtTitle, { color: ink2 }, done ? styles.dtTitleDone : null]}
          numberOfLines={1}>
          {title}
        </Text>
        {marks.length > 0 ? (
          <View style={styles.dtMarks}>
            {marks.map((m) => (
              <Text
                key={m.key}
                style={[styles.ddMark, { color: m.color, backgroundColor: m.bg }]}
                numberOfLines={1}>
                {m.label}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.ddStatus}>
        <View style={[styles.ddStatusPill, { backgroundColor: statusBg }]}>
          {statusIcon ? <MaterialIcons name={statusIcon} size={12} color={statusColor} /> : null}
          <Text style={[styles.ddStatusText, { color: statusColor }]} numberOfLines={1}>
            {statusLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
