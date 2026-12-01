/**
 * 新建/编辑习惯路由薄壳（2.G.1）：状态在 useAddHabitScreen，JSX 在 View。
 */
import { useAddHabitScreen } from '@/hooks/tasks/use-add-habit-screen';
import { AddHabitScreenView } from '@/screens/tasks/add-habit-screen-view';
import React from 'react';

export default function AddHabitScreen() {
  const state = useAddHabitScreen();
  return <AddHabitScreenView {...state} />;
}
