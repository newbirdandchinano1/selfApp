/**
 * 新建任务 · AI 填入弹层（1.G.5）。纯展示。
 */
import { addTaskFormStyles as styles } from '@/components/tasks/add-task-form.styles';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

export type AddTaskAiModalProps = {
  visible: boolean;
  draft: string;
  busy: boolean;
  ink: string;
  faint: string;
  frog: string;
  pond: string;
  onPond: string;
  cardBg: string;
  titleFontFamily?: string;
  onChangeDraft: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

export function AddTaskAiModal({
  visible,
  draft,
  busy,
  ink,
  faint,
  frog,
  pond,
  onPond,
  cardBg,
  titleFontFamily,
  onChangeDraft,
  onClose,
  onSubmit,
}: AddTaskAiModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.aiModalBackdrop}>
        <Pressable style={{ flex: 1 }} onPress={busy ? undefined : onClose} />
        <View style={[styles.aiModalCard, { backgroundColor: cardBg }]}>
          <Text style={[styles.aiModalTitle, { color: ink, fontFamily: titleFontFamily }]}>
            AI 填入待办
          </Text>
          <Text style={[styles.aiModalSub, { color: faint }]}>
            例如：周五前交季度总结，重要紧急，提前一天提醒
          </Text>
          <TextInput
            value={draft}
            onChangeText={onChangeDraft}
            editable={!busy}
            multiline
            autoFocus
            placeholder="一句话描述待办…"
            placeholderTextColor={faint}
            style={[styles.aiModalInput, { color: ink, borderColor: 'rgba(216,205,187,0.8)' }]}
          />
          <View style={styles.aiModalActions}>
            <Pressable onPress={onClose} disabled={busy} style={styles.aiModalGhost}>
              <Text style={{ color: ink, fontWeight: '700' }}>取消</Text>
            </Pressable>
            <Pressable
              onPress={onSubmit}
              disabled={busy}
              style={[
                styles.aiModalPrimary,
                {
                  backgroundColor: pond,
                  opacity: busy ? 0.65 : 1,
                },
              ]}>
              {busy ? (
                <ActivityIndicator color={onPond} />
              ) : (
                <Text style={{ color: onPond, fontWeight: '800' }}>AI 填入</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
