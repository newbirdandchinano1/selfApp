/**
 * 习惯详情路由薄壳（2.G.4）：状态在 useHabitDetailScreen，JSX 在 View。
 */
import { useHabitDetailScreen } from '@/hooks/tasks/use-habit-detail-screen';
import { HabitDetailScreenView } from '@/screens/tasks/habit-detail-screen-view';
import React from 'react';

export default function HabitDetailScreen() {
  const state = useHabitDetailScreen();
  return <HabitDetailScreenView {...state} />;
}
