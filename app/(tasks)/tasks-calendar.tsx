/**
 * 任务日历路由薄壳（2.G.8）：状态在 useTasksCalendarScreen，JSX 在 TasksCalendarScreenView。
 */
import { useTasksCalendarScreen } from '@/hooks/tasks/use-tasks-calendar-screen';
import { TasksCalendarScreenView } from '@/screens/tasks/tasks-calendar-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useTasksCalendarScreen();
  return <TasksCalendarScreenView {...model} />;
}
