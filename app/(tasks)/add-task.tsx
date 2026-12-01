/**
 * 添加任务路由薄壳（2.G.4）：状态在 useAddTaskScreen，JSX 在 View。
 */
import { useAddTaskScreen } from '@/hooks/tasks/use-add-task-screen';
import { AddTaskScreenView } from '@/screens/tasks/add-task-screen-view';
import React from 'react';

export default function AddTaskScreen() {
  const state = useAddTaskScreen();
  return <AddTaskScreenView {...state} />;
}
