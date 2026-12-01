/**
 * 编辑任务 · 更多设置卡（1.G.4b）：父任务 / 项目 / 奖励积分 / 绑定习惯 / 计数进度。纯展示。
 */
import { ProgressCountersField } from '@/components/progress/ProgressCountersField';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { BoundHabitPickerField } from '@/components/tasks/BoundHabitPickerField';
import {
  EDIT_TASK_FROW_BORDER,
  editTaskFormStyles as styles,
} from '@/components/tasks/edit-task-form.styles';
import { RewardPointsStepper } from '@/components/tasks/RewardPointsStepper';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { ProgressCounter } from '@/lib/repositories/progress/progress-counters';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

type HabitSection = {
  contextId: string;
  contextName: string;
  habits: HabitRow[];
};

type ParentTaskBrief = {
  title: string;
  deadline?: string;
  deadlineText?: string;
};

export type EditTaskMorePaneProps = {
  animate: boolean;
  loading: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  moreOpen: boolean;
  onToggleMore: () => void;
  moreSummary: string;
  parentTask: ParentTaskBrief | null;
  onPickParentTask: () => void;
  projectName: string;
  projectScheduleHint: string;
  rewardN: number;
  rewardPointsText: string;
  onChangeRewardPointsText: (value: string) => void;
  monoFontFamily?: string;
  boundHabitIds: string[];
  onChangeBoundHabitIds: (ids: string[]) => void;
  habitSections: HabitSection[];
  habitsLoading: boolean;
  progressCounters: ProgressCounter[];
  onChangeProgressCounters: (counters: ProgressCounter[]) => void;
  logicalTodayYmd: string;
  ink2: string;
  faint: string;
  frog: string;
  muted: string;
  isDark: boolean;
  surfaceLow: string;
  surfaceLowest: string;
};

export function EditTaskMorePane({
  animate,
  loading,
  foldCardBg,
  foldCardBorder,
  moreOpen,
  onToggleMore,
  moreSummary,
  parentTask,
  onPickParentTask,
  projectName,
  projectScheduleHint,
  rewardN,
  rewardPointsText,
  onChangeRewardPointsText,
  monoFontFamily,
  boundHabitIds,
  onChangeBoundHabitIds,
  habitSections,
  habitsLoading,
  progressCounters,
  onChangeProgressCounters,
  logicalTodayYmd,
  ink2,
  faint,
  frog,
  muted,
  isDark,
  surfaceLow,
  surfaceLowest,
}: EditTaskMorePaneProps) {
  const frowBorder = EDIT_TASK_FROW_BORDER;

  return (
    <FoldRiseIn animate={animate} index={4} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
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
          style={({ pressed }) => [styles.collapseHead, { opacity: pressed ? 0.85 : 1 }]}>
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
          <View style={{ marginTop: 4 }}>
            <Pressable
              onPress={onPickParentTask}
              disabled={loading}
              style={({ pressed }) => [
                styles.frow,
                frowBorder,
                { opacity: loading ? 0.65 : pressed ? 0.88 : 1 },
              ]}>
              <Text style={[styles.frowLab, { color: '#8A968C' }]}>父任务</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                {parentTask ? (
                  <>
                    <Text style={[styles.frowValBold, { color: ink2 }]} numberOfLines={1}>
                      {parentTask.title}
                    </Text>
                    {parentTask.deadline || parentTask.deadlineText ? (
                      <Text style={{ fontSize: 10, color: faint, marginTop: 1 }} numberOfLines={1}>
                        {parentTask.deadline || parentTask.deadlineText}
                      </Text>
                    ) : null}
                  </>
                ) : (
                  <Text style={[styles.frowVal, { color: faint }]}>未关联 · 可选</Text>
                )}
              </View>
              <Text style={{ fontSize: 11, color: '#6F856B' }}>选择 ›</Text>
            </Pressable>
            <View style={[styles.frow, frowBorder]}>
              <Text style={[styles.frowLab, { color: '#8A968C' }]}>项目</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.frowValBold, { color: ink2 }]} numberOfLines={1}>
                  {projectName || '未关联项目'}
                </Text>
                {projectScheduleHint ? (
                  <Text style={{ fontSize: 10, color: faint, marginTop: 1 }} numberOfLines={1}>
                    {projectScheduleHint}
                  </Text>
                ) : null}
              </View>
              <MaterialIcons name="lock-outline" size={14} color="#A4ADA3" />
            </View>

            <View style={[styles.frow, frowBorder]}>
              <Text style={[styles.frowLab, { color: '#8A968C' }]}>奖励积分</Text>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: ink2, fontFamily: monoFontFamily }}>
                  {rewardN > 0 ? `+${rewardN}` : String(rewardN)}
                </Text>
              </View>
              <RewardPointsStepper
                value={rewardPointsText}
                onChange={onChangeRewardPointsText}
                disabled={loading}
                monoFontFamily={monoFontFamily}
              />
            </View>

            <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 6 }]}>
              <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 6 }]}>绑定习惯</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <BoundHabitPickerField
                  selectedHabitIds={boundHabitIds}
                  sections={habitSections}
                  loading={habitsLoading}
                  disabled={loading}
                  onChange={onChangeBoundHabitIds}
                  textColor={ink2}
                  outline={muted}
                  placeholderColor={faint}
                  primary={frog}
                  surfaceLow={surfaceLow}
                  surfaceLowest={surfaceLowest}
                  isDark={isDark}
                />
              </View>
            </View>
            <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 10 }]}>
              <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 10 }]}>计数进度</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <ProgressCountersField
                  counters={progressCounters}
                  disabled={loading}
                  onChange={onChangeProgressCounters}
                  anchorYmd={logicalTodayYmd}
                  textColor={ink2}
                  outline={muted}
                  placeholderColor={faint}
                  primary={frog}
                  surfaceLow={surfaceLow}
                  surfaceLowest={surfaceLowest}
                />
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </FoldRiseIn>
  );
}
