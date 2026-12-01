import {
  InboxArchiveHeader,
  type InboxInnerFilter,
} from '@/components/tasks/inbox-archive-pane';
import { ProjectListTaskFilterChip } from '@/components/tasks/project-list-task-filter-chip';
import { TaskListFilterBar } from '@/components/tasks/TaskListFilterBar';
import { TasksSegmentTabs } from '@/components/tasks/tasks-segment-tabs';
import { ScalePressable } from '@/components/ui/scale-pressable';
import { INBOX_PROJECT_CATEGORY_ID } from '@/hooks/bridges/repositories/projects/constants';
import type { TaskListFilterState } from '@/lib/tasks/task-list-filter';
import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

export type TasksProjectsPaneChromeProps = {
  tf: TaskFoldPalette;
  isDark: boolean;
  projectAnim: Animated.Value;
  projectTab: string;
  projectTabs: Array<{ key: string; label: string }>;
  onChangeProjectTab: (key: string) => void;
  onLongPressTab: (key: string, label: string) => void;
  primary: string;
  outline: string;
  onPrimary: string;
  shownCount: number;
  activeTabCount: number;
  onPressNewProject: () => void;
  projectListFilter: TaskListFilterState;
  onChangeProjectListFilter: (next: TaskListFilterState) => void;
  hideCompletedProjectTasks: boolean;
  onHideCompletedProjectTasksChange: (hide: boolean) => void;
  inboxStats: {
    fullCount: number;
    doneCount: number;
    abandonedCount: number;
    nearestRetentionDays: number | null;
  };
  inboxInnerFilter: InboxInnerFilter;
  onInboxInnerFilterChange: (next: InboxInnerFilter) => void;
  inboxSearchQuery: string;
  onInboxSearchChange: (next: string) => void;
};

/** 项目窗格顶栏：计数/新建、分类 Tab、筛选条或收集箱头（纯展示）。 */
export function TasksProjectsPaneChrome({
  tf,
  isDark,
  projectAnim,
  projectTab,
  projectTabs,
  onChangeProjectTab,
  onLongPressTab,
  primary,
  outline,
  onPrimary,
  shownCount,
  activeTabCount,
  onPressNewProject,
  projectListFilter,
  onChangeProjectListFilter,
  hideCompletedProjectTasks,
  onHideCompletedProjectTasksChange,
  inboxStats,
  inboxInnerFilter,
  onInboxInnerFilterChange,
  inboxSearchQuery,
  onInboxSearchChange,
}: TasksProjectsPaneChromeProps) {
  const isInbox = projectTab === INBOX_PROJECT_CATEGORY_ID;

  return (
    <Animated.View
      style={[
        styles.secondaryPaneBody,
        {
          opacity: projectAnim,
          transform: [
            {
              translateY: projectAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [6, 0],
              }),
            },
          ],
        },
      ]}>
      {isInbox ? null : (
        <View style={styles.habitHeaderRow}>
          <Text style={{ fontSize: 11, color: tf.faint, flex: 1 }} numberOfLines={1}>
            {shownCount !== activeTabCount
              ? `${shownCount}/${activeTabCount} 个`
              : `${shownCount} 个进行中`}
          </Text>
          <ScalePressable
            onPress={onPressNewProject}
            accessibilityRole="button"
            accessibilityLabel="新建项目"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 1, opacity: pressed ? 0.75 : 1 },
            ]}>
            <MaterialIcons name="add" size={14} color={tf.frog} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: tf.frog }}>新建</Text>
          </ScalePressable>
        </View>
      )}
      <TasksSegmentTabs
        tabs={projectTabs}
        active={projectTab}
        onChange={onChangeProjectTab}
        onLongPressTab={onLongPressTab}
        color={primary}
        muted={outline}
      />
      {isInbox ? (
        <InboxArchiveHeader
          tf={tf}
          isDark={isDark}
          fullCount={inboxStats.fullCount}
          doneCount={inboxStats.doneCount}
          abandonedCount={inboxStats.abandonedCount}
          nearestRetentionDays={inboxStats.nearestRetentionDays}
          innerFilter={inboxInnerFilter}
          onInnerFilterChange={onInboxInnerFilterChange}
          search={inboxSearchQuery}
          onSearchChange={onInboxSearchChange}
        />
      ) : (
        <>
          {activeTabCount > 0 ? (
            <TaskListFilterBar
              value={projectListFilter}
              onChange={onChangeProjectListFilter}
              tags={[]}
              resultCount={shownCount}
              searchPlaceholder="搜索项目名称或备注…"
              longTermSectionLabel="长期项目"
              showEntityScope
            />
          ) : null}
          <View style={styles.projectListFilterRow}>
            <ProjectListTaskFilterChip
              active={hideCompletedProjectTasks}
              onPress={() => onHideCompletedProjectTasksChange(!hideCompletedProjectTasks)}
              primary={primary}
              outline={outline}
              onPrimary={onPrimary}
              isDark={isDark}
            />
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  secondaryPaneBody: { marginTop: 6, gap: 6 },
  habitHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  projectListFilterRow: { paddingTop: 8, paddingBottom: 2 },
});
