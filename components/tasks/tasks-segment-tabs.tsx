import { Layout, Radius, TaskUiColors } from '@/constants/design-tokens';
import type { TasksMainListView } from '@/lib/tasks/tasks-ui-settings';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export type TasksSegmentTab = { key: string; label: string };

export type TasksSegmentTabsProps = {
  tabs: TasksSegmentTab[];
  active: string;
  onChange: (key: string) => void;
  color: string;
  muted: string;
  onLongPressTab?: (key: string, label: string) => void;
};

/** 下划线分段：项目分类等横向 Tab。 */
export function TasksSegmentTabs({
  tabs,
  active,
  onChange,
  color,
  muted,
  onLongPressTab,
}: TasksSegmentTabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.segmentRow}
      keyboardShouldPersistTaps="handled"
      accessibilityRole="tablist">
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            onLongPress={() => onLongPressTab?.(tab.key, tab.label)}
            delayLongPress={260}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
            style={styles.segmentBtn}>
            <Text
              style={[
                styles.segmentText,
                {
                  color: isActive ? color : muted,
                  borderBottomColor: isActive ? color : 'transparent',
                  fontWeight: isActive ? '800' : '600',
                },
              ]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const MAIN_LIST_VIEW_TABS: Array<{ key: TasksMainListView; label: string }> = [
  { key: 'projects', label: '项目列表' },
  { key: 'tasks', label: '本周列表' },
];

export type TasksMainListViewSwitcherProps = {
  value: TasksMainListView;
  onChange: (next: TasksMainListView) => void;
  primary: string;
  muted: string;
  onPrimary: string;
  trackBg: string;
};

/** 任务页主列表：项目列表 / 任务列表二选一展示。 */
export function TasksMainListViewSwitcher({
  value,
  onChange,
  primary,
  muted,
  onPrimary,
  trackBg,
}: TasksMainListViewSwitcherProps) {
  return (
    <View style={[styles.mainListViewTrack, { backgroundColor: trackBg }]} accessibilityRole="tablist">
      {MAIN_LIST_VIEW_TABS.map((tab) => {
        const active = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            style={({ pressed }) => [
              styles.mainListViewBtn,
              active && { backgroundColor: primary },
              pressed && { opacity: 0.9 },
            ]}>
            <Text
              style={[
                styles.mainListViewBtnText,
                { color: active ? onPrimary : muted, fontWeight: active ? '800' : '600' },
              ]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  mainListViewTrack: {
    flexDirection: 'row',
    borderRadius: Radius.lg,
    padding: 4,
    gap: 4,
  },
  mainListViewBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 8,
    minHeight: Layout.minTouchTarget,
  },
  mainListViewBtnText: {
    fontSize: 14,
    letterSpacing: 0.2,
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: TaskUiColors.light.hairline,
    marginBottom: 2,
  },
  segmentBtn: {
    minHeight: Layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  segmentText: {
    fontSize: 14,
    letterSpacing: 0.4,
    borderBottomWidth: 2,
    paddingBottom: 8,
  },
});
