import { useTasksScreen } from '@/hooks/tasks/use-tasks-screen';
import { TasksScreenView } from '@/screens/tasks/tasks-screen-view';
import React from 'react';

/** 任务 Tab 组装页：状态/副作用在 Hook，JSX 在 View。 */
export default function TasksScreen() {
  const state = useTasksScreen();
  return <TasksScreenView {...state} />;
}
