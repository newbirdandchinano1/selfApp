/**
 * 任务总览路由薄壳（2.G.8）：状态在 useTasksOverviewScreen，JSX 在 TasksOverviewScreenView。
 */
import { useTasksOverviewScreen } from '@/hooks/tasks/use-tasks-overview-screen';
import { TasksOverviewScreenView } from '@/screens/tasks/tasks-overview-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useTasksOverviewScreen();
  return <TasksOverviewScreenView {...model} />;
}
