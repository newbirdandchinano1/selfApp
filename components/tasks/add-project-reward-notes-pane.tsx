/** 新建项目 · 奖励积分与备注/验收卡（1.G.5）。纯展示。 */
import type { AcceptanceCriterionItem } from '@/lib/acceptance-criteria';
import { AcceptanceChecklistEditor } from '@/components/tasks/AcceptanceChecklistEditor';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { NoteImageAttach } from '@/components/tasks/note-image-attach';
import { RewardPointsStepper } from '@/components/tasks/RewardPointsStepper';
import {
  addProjectFormStyles as styles,
  ADD_PROJECT_FROW_BORDER,
} from '@/components/tasks/add-project-form.styles';
import React from 'react';
import { Text, TextInput, View } from 'react-native';

export type AddProjectRewardNotesPaneProps = {
  animate: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  isLongTermProject: boolean;
  rewardPointsText: string;
  onChangeRewardPointsText: (value: string) => void;
  rewardN: number;
  monoFontFamily?: string;
  acceptanceItems: AcceptanceCriterionItem[];
  onChangeAcceptanceItems: (items: AcceptanceCriterionItem[]) => void;
  notes: string;
  onChangeNotes: (value: string) => void;
  noteImageUris: string[];
  onChangeNoteImageUris: (uris: string[]) => void;
  creating: boolean;
  ink2: string;
  faint: string;
  frog: string;
  onPond: string;
  line2: string;
  noteSurfaceColor: string;
};

export function AddProjectRewardNotesPane({
  animate,
  foldCardBg,
  foldCardBorder,
  isLongTermProject,
  rewardPointsText,
  onChangeRewardPointsText,
  rewardN,
  monoFontFamily,
  acceptanceItems,
  onChangeAcceptanceItems,
  notes,
  onChangeNotes,
  noteImageUris,
  onChangeNoteImageUris,
  creating,
  ink2,
  faint,
  frog,
  onPond,
  line2,
  noteSurfaceColor,
}: AddProjectRewardNotesPaneProps) {
  const frowBorder = ADD_PROJECT_FROW_BORDER;

  return (
    <FoldRiseIn animate={animate} index={3} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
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
            disabled={creating}
            monoFontFamily={monoFontFamily}
          />
        </View>
        {isLongTermProject ? (
          <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 8 }]}>
            <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 4 }]}>验收标准</Text>
            <View style={{ flex: 1, minWidth: 0, opacity: creating ? 0.65 : 1 }}>
              <AcceptanceChecklistEditor
                items={acceptanceItems}
                onChange={onChangeAcceptanceItems}
                mode="edit"
                disabled={creating}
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
            <View style={{ flex: 1, minWidth: 0, gap: 8, opacity: creating ? 0.65 : 1 }}>
              <TextInput
                value={notes}
                onChangeText={onChangeNotes}
                placeholder="可选补充说明，下方可贴多图"
                placeholderTextColor={faint}
                multiline
                style={[styles.frowInput, { color: ink2, minHeight: 36 }]}
              />
              <NoteImageAttach
                uris={noteImageUris}
                onChangeUris={onChangeNoteImageUris}
                disabled={creating}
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
