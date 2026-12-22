/**
 * 编辑项目 · 备注/验收卡（1.G.2a）：奖励积分、长期开关、验收清单或备注+附图。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AcceptanceChecklistEditor } from '@/components/tasks/AcceptanceChecklistEditor';
import {
  EDIT_PROJECT_FROW_BORDER,
  editProjectFormStyles as styles,
} from '@/components/tasks/edit-project-form.styles';
import { NoteImageAttach } from '@/components/tasks/note-image-attach';
import { RewardPointsStepper } from '@/components/tasks/RewardPointsStepper';
import { TaskFoldSwitch } from '@/components/tasks/task-fold-switch';
import type { AcceptanceCriterionItem } from '@/lib/acceptance-criteria';
import React from 'react';
import { Text, TextInput, View } from 'react-native';

export type EditProjectNotesPaneProps = {
  animate: boolean;
  formBusy: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  rewardN: number;
  rewardPointsText: string;
  onChangeRewardPointsText: (value: string) => void;
  monoFontFamily?: string;
  isLongTermProject: boolean;
  onChangeLongTerm: (next: boolean) => void;
  acceptanceItems: AcceptanceCriterionItem[];
  onChangeAcceptanceItems: (items: AcceptanceCriterionItem[]) => void;
  notes: string;
  onChangeNotes: (value: string) => void;
  noteImageUris: string[];
  onChangeNoteImageUris: (uris: string[]) => void;
  ink2: string;
  faint: string;
  frog: string;
  onPond: string;
  line2: string;
  noteSurfaceColor: string;
};

export function EditProjectNotesPane({
  animate,
  formBusy,
  foldCardBg,
  foldCardBorder,
  rewardN,
  rewardPointsText,
  onChangeRewardPointsText,
  monoFontFamily,
  isLongTermProject,
  onChangeLongTerm,
  acceptanceItems,
  onChangeAcceptanceItems,
  notes,
  onChangeNotes,
  noteImageUris,
  onChangeNoteImageUris,
  ink2,
  faint,
  frog,
  onPond,
  line2,
  noteSurfaceColor,
}: EditProjectNotesPaneProps) {
  const frowBorder = EDIT_PROJECT_FROW_BORDER;

  return (
    <FoldRiseIn animate={animate} index={1} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          { backgroundColor: foldCardBg, borderColor: foldCardBorder },
        ]}>
        <View style={styles.frow}>
          <Text style={[styles.frowLab, { color: '#8A968C' }]}>奖励积分</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.frowValBold, { color: ink2 }]}>
              {rewardN > 0 ? `+${rewardN}` : String(rewardN)}
            </Text>
            <Text style={{ fontSize: 10, color: faint }}>项目完成时结算</Text>
          </View>
          <RewardPointsStepper
            value={rewardPointsText}
            onChange={onChangeRewardPointsText}
            disabled={formBusy}
            monoFontFamily={monoFontFamily}
          />
        </View>
        <View style={[styles.frow, frowBorder]}>
          <Text style={[styles.frowLab, { color: '#8A968C' }]}>长期</Text>
          <Text style={{ flex: 1, fontSize: 12, color: faint }}>
            开启后写验收标准；无子任务时可指派青蛙
          </Text>
          <TaskFoldSwitch
            value={isLongTermProject}
            onValueChange={onChangeLongTerm}
            disabled={formBusy}
            accessibilityLabel="长期项目"
          />
        </View>
        {isLongTermProject ? (
          <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 8 }]}>
            <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 4 }]}>验收标准</Text>
            <View style={{ flex: 1, minWidth: 0, opacity: formBusy ? 0.65 : 1 }}>
              <AcceptanceChecklistEditor
                items={acceptanceItems}
                onChange={onChangeAcceptanceItems}
                mode="edit"
                disabled={formBusy}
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
            <View style={{ flex: 1, minWidth: 0, gap: 8, opacity: formBusy ? 0.65 : 1 }}>
              <TextInput
                value={notes}
                onChangeText={onChangeNotes}
                placeholder="可选补充说明，下方可贴多图"
                placeholderTextColor={faint}
                editable={!formBusy}
                multiline
                style={[styles.frowInput, { color: ink2, minHeight: 36 }]}
              />
              <NoteImageAttach
                uris={noteImageUris}
                onChangeUris={onChangeNoteImageUris}
                disabled={formBusy}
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
