/**
 * 编辑任务 · 备注/验收卡（1.G.4a）：长期开关、验收清单或备注+附图。纯展示。
 * 长期开关的副作用由父层 onToggleLongTerm 回调处理。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AcceptanceChecklistEditor } from '@/components/tasks/AcceptanceChecklistEditor';
import {
  EDIT_TASK_FROW_BORDER,
  editTaskFormStyles as styles,
} from '@/components/tasks/edit-task-form.styles';
import { NoteImageAttach } from '@/components/tasks/note-image-attach';
import { TaskFoldSwitch } from '@/components/tasks/task-fold-switch';
import type { AcceptanceCriterionItem } from '@/lib/acceptance-criteria';
import React from 'react';
import { Text, TextInput, View } from 'react-native';

export type EditTaskNotesPaneProps = {
  animate: boolean;
  loading: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  isLongTermTask: boolean;
  onToggleLongTerm: (next: boolean) => void;
  acceptanceItems: AcceptanceCriterionItem[];
  onChangeAcceptanceItems: (items: AcceptanceCriterionItem[]) => void;
  note: string;
  onChangeNote: (value: string) => void;
  noteImageUris: string[];
  onChangeNoteImageUris: (uris: string[]) => void;
  ink2: string;
  faint: string;
  frog: string;
  onPond: string;
  line2: string;
  noteSurfaceColor: string;
};

export function EditTaskNotesPane({
  animate,
  loading,
  foldCardBg,
  foldCardBorder,
  isLongTermTask,
  onToggleLongTerm,
  acceptanceItems,
  onChangeAcceptanceItems,
  note,
  onChangeNote,
  noteImageUris,
  onChangeNoteImageUris,
  ink2,
  faint,
  frog,
  onPond,
  line2,
  noteSurfaceColor,
}: EditTaskNotesPaneProps) {
  const frowBorder = EDIT_TASK_FROW_BORDER;

  return (
    <FoldRiseIn animate={animate} index={2} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          { backgroundColor: foldCardBg, borderColor: foldCardBorder },
        ]}>
        <View style={[styles.frow, { opacity: loading ? 0.65 : 1 }]}>
          <Text style={[styles.frowLab, { color: '#8A968C' }]}>长期任务</Text>
          <Text style={{ flex: 1, fontSize: 11, color: faint }}>开启后写验收标准</Text>
          <TaskFoldSwitch
            value={isLongTermTask}
            onValueChange={onToggleLongTerm}
            disabled={loading}
            accessibilityLabel="长期任务"
          />
        </View>

        {isLongTermTask ? (
          <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 8 }]}>
            <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 4 }]}>验收标准</Text>
            <View style={{ flex: 1, minWidth: 0, opacity: loading ? 0.65 : 1 }}>
              <AcceptanceChecklistEditor
                items={acceptanceItems}
                onChange={onChangeAcceptanceItems}
                mode="edit"
                disabled={loading}
                inkColor={ink2}
                faintColor={faint}
                frogColor={frog}
                onPondColor={onPond}
                lineColor={line2}
              />
            </View>
          </View>
        ) : (
          <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 8 }]}>
            <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 4 }]}>备注</Text>
            <View style={{ flex: 1, minWidth: 0, gap: 8, opacity: loading ? 0.65 : 1 }}>
              <TextInput
                value={note}
                onChangeText={onChangeNote}
                placeholder="可选补充说明，下方可贴多图"
                placeholderTextColor={faint}
                editable={!loading}
                multiline
                style={[styles.frowInput, { color: ink2, minHeight: 36 }]}
              />
              <NoteImageAttach
                uris={noteImageUris}
                onChangeUris={onChangeNoteImageUris}
                disabled={loading}
                borderColor={line2}
                mutedColor={faint}
                surfaceColor={noteSurfaceColor}
              />
            </View>
          </View>
        )}
      </View>
    </FoldRiseIn>
  );
}
