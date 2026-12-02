/**
 * 月编辑 · 单条周目标：指派来源、本周名、挂载项目/任务。
 */
import { MonthWeekMountedList } from '@/components/life-road/MonthWeekMountedItems';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import {
  findAcceptanceById,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import {
  LIFE_ROAD_WEEK_GOAL_TEXT_MAX,
  type LifeRoadWeekGoalEntry,
} from '@/lib/life-road/life-road-weeks';
import type {
  MonthWeekProjectRef,
  MonthWeekTaskRef,
} from '@/hooks/life-road/use-month-week-projects-editor';
import type { TaskTreeNode } from '@/hooks/bridges/repositories/tasks/task';
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type Props = {
  goal: LifeRoadWeekGoalEntry;
  monthAcceptance: LifeRoadAcceptanceItem[];
  projects: MonthWeekProjectRef[];
  tasks: MonthWeekTaskRef[];
  treeMap: Record<string, TaskTreeNode[]>;
  lr: LifeRoadPalette;
  onChangeText: (text: string) => void;
  onReassign: () => void;
  onClear: () => void;
  onCreate: () => void;
  onImport: () => void;
  onPressProject: (id: string) => void;
  onPressTask: (id: string) => void;
  onDetachProject: (p: MonthWeekProjectRef) => void;
  onDetachTask: (t: MonthWeekTaskRef) => void;
};

export function MonthWeekGoalEntryBlock({
  goal,
  monthAcceptance,
  projects,
  tasks,
  treeMap,
  lr,
  onChangeText,
  onReassign,
  onClear,
  onCreate,
  onImport,
  onPressProject,
  onPressTask,
  onDetachProject,
  onDetachTask,
}: Props) {
  const parent = goal.link_item_id
    ? findAcceptanceById(monthAcceptance, goal.link_item_id)
    : null;
  const parentText = parent?.text?.trim();
  const mountedCount = projects.length + tasks.length;

  return (
    <View
      style={[
        styles.block,
        { borderColor: lr.line, backgroundColor: lr.softPanel },
      ]}>
      <Text style={{ fontSize: 11, color: lr.muted2 }} numberOfLines={1}>
        {parentText
          ? `→ ${parentText}`
          : goal.link_item_id
            ? '→ 已断链'
            : '未绑定月达标（可重新指派）'}
      </Text>
      <TextInput
        value={goal.text}
        onChangeText={onChangeText}
        maxLength={LIFE_ROAD_WEEK_GOAL_TEXT_MAX}
        placeholder="本周目标名称"
        placeholderTextColor={lr.muted2}
        style={[
          styles.weekInput,
          {
            color: lr.ink3,
            borderColor: lr.line,
            backgroundColor: lr.chipSoft,
          },
        ]}
      />
      <View style={styles.goalActions}>
        <Pressable
          onPress={onReassign}
          style={[styles.miniBtn, { borderColor: lr.pine }]}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: lr.pine }}>
            重新指派
          </Text>
        </Pressable>
        <Pressable
          onPress={onClear}
          style={[styles.miniBtn, { borderColor: lr.line }]}>
          <Text style={{ fontSize: 11, fontWeight: '600', color: lr.ink3 }}>
            清除
          </Text>
        </Pressable>
      </View>

      <View style={styles.projHead}>
        <Text style={{ fontSize: 11, fontWeight: '600', color: lr.ink3 }}>
          本目标挂载 · {mountedCount}
        </Text>
        <View style={styles.projActions}>
          <Pressable
            onPress={onCreate}
            style={[styles.miniBtn, { borderColor: lr.pine }]}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: lr.pine }}>
              新建
            </Text>
          </Pressable>
          <Pressable
            onPress={onImport}
            style={[styles.miniBtn, { borderColor: lr.line }]}>
            <Text style={{ fontSize: 11, fontWeight: '600', color: lr.ink3 }}>
              引入
            </Text>
          </Pressable>
        </View>
      </View>
      {mountedCount === 0 ? (
        <Text style={{ fontSize: 11, color: lr.muted, fontStyle: 'italic' }}>
          暂无项目或任务 · 点「引入」可从任务树挂入
        </Text>
      ) : (
        <MonthWeekMountedList
          projects={projects}
          tasks={tasks}
          treeMap={treeMap}
          lr={lr}
          onPressProject={onPressProject}
          onPressTask={onPressTask}
          onDetachProject={onDetachProject}
          onDetachTask={onDetachTask}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  weekInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  goalActions: { flexDirection: 'row', gap: 6 },
  projHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  projActions: { flexDirection: 'row', gap: 6 },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
});

