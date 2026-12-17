import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  /** 完整备注；组件内截断预览，超长时旁侧小按钮可弹窗看全文 */
  noteText: string;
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
  noteText,
}: TasksStandaloneTodoMetaChipsProps) {
  const insets = useSafeAreaInsets();
  const [noteModalVisible, setNoteModalVisible] = React.useState(false);

  const noteFull = noteText.trim();
  const notePreview = truncateTodoNotePreview(noteFull);
  const noteTruncated = noteFull.length > TODO_NOTE_PREVIEW_MAX;

  const hasMetaChips = Boolean(dateChipLabel || assignChipLabel || pointsChipLabel);
  if (!hasMetaChips && !notePreview) return null;

  /** 暗色下勿用浅绿底 + 深绿字（#36594D），对比度不够 */
  const assignFg = isDark ? tf.pond : '#36594D';
  const assignBorder = isDark ? tf.sage : '#C5D4C6';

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
                  borderColor: assignBorder,
                },
              ]}
              accessibilityLabel={assignChipLabel}>
              <MaterialIcons name="grid-on" size={10} color={assignFg} />
              <Text style={[styles.todoMetaChipText, { color: assignFg }]} numberOfLines={1}>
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
        <View style={styles.todoNoteRow}>
          <Text
            style={[styles.todoNotePreview, { color: tf.muted, flex: 1 }]}
            numberOfLines={1}
            accessibilityLabel={`备注 ${notePreview}`}>
            {notePreview}
          </Text>
          {noteTruncated ? (
            <Pressable
              hitSlop={8}
              onPress={() => setNoteModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="查看完整备注"
              style={({ pressed }) => [
                styles.todoNoteExpandBtn,
                {
                  backgroundColor: isDark ? tf.paper3 : tf.paper2,
                  borderColor: tf.line,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}>
              <MaterialIcons name="notes" size={12} color={tf.ink2} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Modal
        visible={noteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNoteModalVisible(false)}>
        <View style={styles.noteModalRoot}>
          <Pressable
            style={[
              styles.noteModalScrim,
              { backgroundColor: isDark ? '#141C18' : 'rgba(25,34,28,0.42)' },
            ]}
            onPress={() => setNoteModalVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="关闭备注"
          />
          <View
            style={[
              styles.noteModalCard,
              {
                /** 面板用实色，避免吃到夜间半透明 card token */
                backgroundColor: isDark ? '#1B2621' : '#FFFCF5',
                borderColor: isDark ? '#2E3631' : tf.line,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}>
            <View style={styles.noteModalHeader}>
              <Text style={[styles.noteModalTitle, { color: tf.ink }]}>备注</Text>
              <Pressable
                hitSlop={10}
                onPress={() => setNoteModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="关闭">
                <MaterialIcons name="close" size={20} color={tf.muted} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.noteModalScroll}
              contentContainerStyle={styles.noteModalScrollContent}
              showsVerticalScrollIndicator>
              <Text style={[styles.noteModalBody, { color: tf.ink2 }]} selectable>
                {noteFull}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  todoNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
    minWidth: 0,
  },
  todoNotePreview: {
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 13,
    fontStyle: 'italic',
    minWidth: 0,
  },
  todoNoteExpandBtn: {
    width: 22,
    height: 18,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  noteModalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  noteModalScrim: {
    ...StyleSheet.absoluteFillObject,
  },
  noteModalCard: {
    maxHeight: '70%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  noteModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  noteModalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  noteModalScroll: {
    flexGrow: 0,
  },
  noteModalScrollContent: {
    paddingBottom: 8,
  },
  noteModalBody: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 22,
  },
});
