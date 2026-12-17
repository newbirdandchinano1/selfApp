import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export const TODO_NOTE_PREVIEW_MAX = 40;

export function truncateTodoNotePreview(note: string, max = TODO_NOTE_PREVIEW_MAX): string {
  const text = note.trim();
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export type TasksStandaloneTodoMetaChipsProps = {
  tf: TaskFoldPalette;
  isDark: boolean;
  primary: string;
  error: string;
  dateChipLabel: string | null;
  dateChipDanger: boolean;
  assignChipLabel: string | null;
  pointsChipLabel: string | null;
  notePreview: string;
};

/** 待办行：日期 / 已指派 / 加分标记 + 备注预览（纯展示）。 */
export function TasksStandaloneTodoMetaChips({
  tf,
  isDark,
  primary,
  error,
  dateChipLabel,
  dateChipDanger,
  assignChipLabel,
  pointsChipLabel,
  notePreview,
}: TasksStandaloneTodoMetaChipsProps) {
  const hasMetaChips = Boolean(dateChipLabel || assignChipLabel || pointsChipLabel);
  if (!hasMetaChips && !notePreview) return null;

  return (
    <>
      {hasMetaChips ? (
        <View style={styles.todoMetaChipRow}>
          {dateChipLabel ? (
            <View
              style={[
                styles.todoMetaChip,
                {
                  backgroundColor: dateChipDanger
                    ? isDark
                      ? tf.rose2
                      : '#F3E4DF'
                    : isDark
                      ? `${primary}28`
                      : `${primary}14`,
                  borderColor: dateChipDanger
                    ? isDark
                      ? tf.rose
                      : '#E2C4BA'
                    : isDark
                      ? `${primary}44`
                      : `${primary}30`,
                },
              ]}
              accessibilityLabel={`日期 ${dateChipLabel}`}>
              <MaterialIcons
                name={dateChipDanger ? 'event-busy' : 'event'}
                size={10}
                color={dateChipDanger ? error : primary}
              />
              <Text
                style={[styles.todoMetaChipText, { color: dateChipDanger ? error : primary }]}
                numberOfLines={1}>
                {dateChipLabel}
              </Text>
            </View>
          ) : null}
          {assignChipLabel ? (
            <View
              style={[
                styles.todoMetaChip,
                {
                  backgroundColor: tf.sage2,
                  borderColor: isDark ? tf.sage : '#C5D4C6',
                },
              ]}
              accessibilityLabel={assignChipLabel}>
              <MaterialIcons name="grid-on" size={10} color="#36594D" />
              <Text style={[styles.todoMetaChipText, { color: '#36594D' }]} numberOfLines={1}>
                {assignChipLabel}
              </Text>
            </View>
          ) : null}
          {pointsChipLabel ? (
            <View
              style={[
                styles.todoMetaChip,
                {
                  backgroundColor: isDark ? tf.sun2 : '#F6E9C8',
                  borderColor: isDark ? tf.sun : '#E5D4A4',
                },
              ]}
              accessibilityLabel={`积分 ${pointsChipLabel}`}>
              <MaterialIcons name="stars" size={10} color={tf.amberInk} />
              <Text style={[styles.todoMetaChipText, { color: tf.amberInk }]} numberOfLines={1}>
                {pointsChipLabel}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {notePreview ? (
        <Text
          style={[styles.todoNotePreview, { color: tf.muted }]}
          numberOfLines={1}
          accessibilityLabel={`备注 ${notePreview}`}>
          {notePreview}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  todoMetaChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  todoMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    maxWidth: '100%',
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  todoMetaChipText: {
    fontSize: 9,
    fontWeight: '700',
    lineHeight: 12,
    flexShrink: 1,
  },
  todoNotePreview: {
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 13,
    fontStyle: 'italic',
    marginTop: 1,
  },
});
