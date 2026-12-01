/**
 * 编辑项目 · 更多设置卡（1.G.2b）：依赖 / 推进习惯绑定 / 计数器 / 奖励积分。纯展示。
 */
import { PrerequisiteProjectPickerField } from '@/components/projects/PrerequisiteProjectPickerField';
import { ProgressHabitBindingsField } from '@/components/projects/ProgressHabitBindingsField';
import { ProgressCountersField } from '@/components/progress/ProgressCountersField';
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  EDIT_PROJECT_FROW_BORDER,
  editProjectFormStyles as styles,
} from '@/components/tasks/edit-project-form.styles';
import { RewardPointsStepper } from '@/components/tasks/RewardPointsStepper';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { ProjectProgressHabitBinding } from '@/lib/repositories/projects/project-progress-habits';
import type { ProgressCounter } from '@/lib/repositories/progress/progress-counters';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type HabitSection = {
  contextId: string;
  contextName: string;
  habits: HabitRow[];
};

export type EditProjectMorePaneProps = {
  animate: boolean;
  formBusy: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  moreOpen: boolean;
  onToggleMore: () => void;
  moreSummary: string;
  prerequisiteProjectIds: string[];
  onChangePrerequisiteIds: (ids: string[]) => void;
  allProjects: ProjectRow[];
  excludeProjectId: string;
  projectsLoading: boolean;
  progressHabitBindings: ProjectProgressHabitBinding[];
  onChangeProgressHabitBindings: (bindings: ProjectProgressHabitBinding[]) => void;
  progressHabitSections: HabitSection[];
  habitsLoading: boolean;
  progressCounters: ProgressCounter[];
  onChangeProgressCounters: (counters: ProgressCounter[]) => void;
  logicalTodayYmd: string;
  rewardN: number;
  rewardPointsText: string;
  onChangeRewardPointsText: (value: string) => void;
  monoFontFamily?: string;
  ink: string;
  ink2: string;
  faint: string;
  outline: string;
  primary: string;
  surfaceLow: string;
  surfaceLowest: string;
  isDark: boolean;
};

export function EditProjectMorePane({
  animate,
  formBusy,
  foldCardBg,
  foldCardBorder,
  moreOpen,
  onToggleMore,
  moreSummary,
  prerequisiteProjectIds,
  onChangePrerequisiteIds,
  allProjects,
  excludeProjectId,
  projectsLoading,
  progressHabitBindings,
  onChangeProgressHabitBindings,
  progressHabitSections,
  habitsLoading,
  progressCounters,
  onChangeProgressCounters,
  logicalTodayYmd,
  rewardN,
  rewardPointsText,
  onChangeRewardPointsText,
  monoFontFamily,
  ink,
  ink2,
  faint,
  outline,
  primary,
  surfaceLow,
  surfaceLowest,
  isDark,
}: EditProjectMorePaneProps) {
  const frowBorder = EDIT_PROJECT_FROW_BORDER;

  return (
    <FoldRiseIn animate={animate} index={6} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          { backgroundColor: foldCardBg, borderColor: foldCardBorder },
        ]}>
        <Pressable
          onPress={onToggleMore}
          accessibilityRole="button"
          accessibilityState={{ expanded: moreOpen }}
          style={({ pressed }) => [local.collapseHead, { opacity: pressed ? 0.85 : 1 }]}>
          <Text style={{ fontSize: 13, fontWeight: '800', color: ink2 }}>更多设置</Text>
          <Text style={{ fontSize: 10, color: faint, flex: 1 }} numberOfLines={1}>
            {moreSummary}
          </Text>
          <MaterialIcons
            name={moreOpen ? 'expand-less' : 'expand-more'}
            size={20}
            color="#8C998E"
          />
        </Pressable>

        {moreOpen ? (
          <View style={{ gap: 10, marginTop: 6, opacity: formBusy ? 0.65 : 1 }}>
            <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 6 }]}>
              <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 6 }]}>依赖</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <PrerequisiteProjectPickerField
                  selectedIds={prerequisiteProjectIds}
                  allProjects={allProjects}
                  excludeProjectId={excludeProjectId}
                  loading={projectsLoading}
                  disabled={formBusy}
                  compact
                  onChange={onChangePrerequisiteIds}
                  textColor={ink}
                  outline={outline}
                  placeholderColor={faint}
                  primary={primary}
                  surfaceLow={surfaceLow}
                  surfaceLowest={surfaceLowest}
                  isDark={isDark}
                />
              </View>
            </View>
            <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 6 }]}>
              <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 6 }]}>推进</Text>
              <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
                <ProgressHabitBindingsField
                  bindings={progressHabitBindings}
                  sections={progressHabitSections}
                  loading={habitsLoading}
                  disabled={formBusy}
                  onChange={onChangeProgressHabitBindings}
                  anchorYmd={logicalTodayYmd}
                  textColor={ink}
                  outline={outline}
                  placeholderColor={faint}
                  primary={primary}
                  surfaceLow={surfaceLow}
                  surfaceLowest={surfaceLowest}
                  isDark={isDark}
                />
                <ProgressCountersField
                  counters={progressCounters}
                  disabled={formBusy}
                  onChange={onChangeProgressCounters}
                  anchorYmd={logicalTodayYmd}
                  textColor={ink}
                  outline={outline}
                  placeholderColor={faint}
                  primary={primary}
                  surfaceLow={surfaceLow}
                  surfaceLowest={surfaceLowest}
                />
              </View>
            </View>
            <View style={[styles.frow, frowBorder]}>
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
          </View>
        ) : null}
      </View>
    </FoldRiseIn>
  );
}

const local = StyleSheet.create({
  collapseHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
  },
});
