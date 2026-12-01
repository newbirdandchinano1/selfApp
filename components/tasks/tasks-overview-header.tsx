/**
 * tasks-overview · 顶栏（1.G.5.tasks-overview.1）：后退 + AI 洞察入口，纯展示。
 */
import { MaterialIcons } from '@expo/vector-icons';
import { tasksOverviewStyles as styles, type TasksOverviewPalette } from '@/components/tasks/tasks-overview-styles';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type TasksOverviewHeaderProps = {
  palette: TasksOverviewPalette;
  onBack: () => void;
  onOpenInsights: () => void;
};

export function TasksOverviewHeader({ palette, onBack, onOpenInsights }: TasksOverviewHeaderProps) {
  const { isDark, border, primary, text } = palette;

  return (
    <View style={[styles.topBar, { backgroundColor: isDark ? 'rgba(15,23,42,0.75)' : 'rgba(250,248,255,0.86)', borderBottomColor: border }]}>
      <Pressable onPress={onBack} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
        <MaterialIcons name="arrow-back" size={22} color={primary} />
      </Pressable>
      <Text style={[styles.topTitle, { color: text }]}>待办总览</Text>
      <Pressable onPress={onOpenInsights} hitSlop={10} accessibilityLabel="AI 洞察" style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
        <MaterialIcons name="auto-awesome" size={20} color={primary} />
      </Pressable>
    </View>
  );
}
