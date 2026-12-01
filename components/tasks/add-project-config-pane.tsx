/** 新建项目 · 配置卡（1.G.5）：优先级、前置项目、推进进度、日程、长期开关。纯展示。 */
import type { TaskPriorityKey } from '@/components/composer';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { ProjectProgressHabitBinding } from '@/lib/repositories/projects/project-progress-habits';
import type { ProgressCounter } from '@/lib/repositories/progress/progress-counters';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { PrerequisiteProjectPickerField } from '@/components/projects/PrerequisiteProjectPickerField';
import { ProgressHabitBindingsField } from '@/components/projects/ProgressHabitBindingsField';
import { ProgressCountersField } from '@/components/progress/ProgressCountersField';
import { TaskFoldPriorityGrid } from '@/components/tasks/task-fold-priority-grid';
import { TaskFoldSwitch } from '@/components/tasks/task-fold-switch';
import {
  addProjectFormStyles as styles,
  ADD_PROJECT_FROW_BORDER,
} from '@/components/tasks/add-project-form.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

type HabitSection = {
  contextId: string;
  contextName: string;
  habits: HabitRow[];
};

export type AddProjectConfigPaneProps = {
  animate: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  priority: TaskPriorityKey;
  onChangePriority: (value: TaskPriorityKey) => void;
  lockNonUrgentPriority: boolean;
  prerequisiteProjectIds: string[];
  onChangePrerequisiteProjectIds: (ids: string[]) => void;
  allProjects: ProjectRow[];
  projectsLoading: boolean;
  progressHabitBindings: ProjectProgressHabitBinding[];
  onChangeProgressHabitBindings: (bindings: ProjectProgressHabitBinding[]) => void;
  progressHabitSections: HabitSection[];
  habitsLoading: boolean;
  progressCounters: ProgressCounter[];
  onChangeProgressCounters: (counters: ProgressCounter[]) => void;
  logicalTodayYmd: string;
  deadlineText: string;
  reminderText: string;
  repeatText: string;
  openSchedulePicker: () => void;
  isLongTermProject: boolean;
  onToggleLongTerm: (next: boolean) => void;
  ink: string;
  ink2: string;
  faint: string;
  pond: string;
  frog: string;
  line2: string;
  surfaceLow: string;
  surfaceLowest: string;
  isDark: boolean;
  outline: string;
};

export function AddProjectConfigPane({
  animate,
  foldCardBg,
  foldCardBorder,
  priority,
  onChangePriority,
  lockNonUrgentPriority,
  prerequisiteProjectIds,
  onChangePrerequisiteProjectIds,
  allProjects,
  projectsLoading,
  progressHabitBindings,
  onChangeProgressHabitBindings,
  progressHabitSections,
  habitsLoading,
  progressCounters,
  onChangeProgressCounters,
  logicalTodayYmd,
  deadlineText,
  reminderText,
  repeatText,
  openSchedulePicker,
  isLongTermProject,
  onToggleLongTerm,
  ink,
  ink2,
  faint,
  pond,
  frog,
  line2,
  surfaceLow,
  surfaceLowest,
  isDark,
  outline,
}: AddProjectConfigPaneProps) {
  const frowBorder = ADD_PROJECT_FROW_BORDER;

  return (
    <>
      <FoldRiseIn animate={animate} index={1} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
        <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
          <TaskFoldPriorityGrid
            value={priority}
            onChange={onChangePriority}
            subtitle="项目本身不直接进入四象限，任务会"
            lockNonUrgent={lockNonUrgentPriority}
          />
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={2} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
        <View
          style={[
            styles.fcard,
            styles.fcardTight,
            { backgroundColor: foldCardBg, borderColor: foldCardBorder },
          ]}>
          <View style={styles.frow}>
            <Text style={[styles.frowLab, { color: '#8A968C' }]}>前置项目</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <PrerequisiteProjectPickerField
                selectedIds={prerequisiteProjectIds}
                allProjects={allProjects}
                loading={projectsLoading}
                onChange={onChangePrerequisiteProjectIds}
                textColor={ink}
                outline={outline}
                placeholderColor={faint}
                primary={pond}
                surfaceLow={surfaceLow}
                surfaceLowest={surfaceLowest}
                isDark={isDark}
              />
            </View>
          </View>
          <View style={[styles.frow, frowBorder, { alignItems: 'flex-start', paddingVertical: 10 }]}>
            <Text style={[styles.frowLab, { color: '#8A968C', marginTop: 10 }]}>推进进度</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <ProgressHabitBindingsField
                bindings={progressHabitBindings}
                sections={progressHabitSections}
                loading={habitsLoading}
                onChange={onChangeProgressHabitBindings}
                anchorYmd={logicalTodayYmd}
                textColor={ink}
                outline={outline}
                placeholderColor={faint}
                primary={pond}
                surfaceLow={surfaceLow}
                surfaceLowest={surfaceLowest}
                isDark={isDark}
              />
              <View style={{ marginTop: 10 }}>
                <ProgressCountersField
                  counters={progressCounters}
                  onChange={onChangeProgressCounters}
                  anchorYmd={logicalTodayYmd}
                  textColor={ink}
                  outline={faint}
                  placeholderColor={faint}
                  primary={pond}
                  surfaceLow={surfaceLow}
                  surfaceLowest={surfaceLowest}
                />
              </View>
            </View>
          </View>
          <Pressable
            onPress={openSchedulePicker}
            style={({ pressed }) => [styles.frow, frowBorder, { opacity: pressed ? 0.88 : 1 }]}>
            <Text style={[styles.frowLab, { color: '#8A968C' }]}>日程</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.frowValBold, { color: ink2 }]} numberOfLines={1}>
                {deadlineText || '未设置'}
              </Text>
              {reminderText || repeatText ? (
                <Text style={{ fontSize: 10, color: faint, marginTop: 1 }} numberOfLines={1}>
                  {[reminderText, repeatText].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
            </View>
            <Text style={{ fontSize: 11, color: '#6F856B' }}>选择 ›</Text>
          </Pressable>
          <View style={[styles.frow, frowBorder]}>
            <Text style={[styles.frowLab, { color: '#8A968C' }]}>长期</Text>
            <Text style={{ flex: 1, fontSize: 12, color: faint }}>无子任务时可指派青蛙</Text>
            <TaskFoldSwitch
              value={isLongTermProject}
              onValueChange={onToggleLongTerm}
              accessibilityLabel="长期项目"
            />
          </View>
          <View style={styles.hintline}>
            <MaterialIcons name="lightbulb-outline" size={13} color={faint} />
            <Text style={{ flex: 1, fontSize: 11, color: faint, lineHeight: 15 }}>
              项目设日程后，下属任务默认继承；越界会被钳制。
            </Text>
          </View>
        </View>
      </FoldRiseIn>
    </>
  );
}
