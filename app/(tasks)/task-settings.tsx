/**
 * 任务设置路由薄壳（2.G.8）：状态在 useTaskSettingsScreen，JSX 在 TaskSettingsScreenView。
 */
import { useTaskSettingsScreen } from '@/hooks/tasks/use-task-settings-screen';
import { TaskSettingsScreenView } from '@/screens/tasks/task-settings-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useTaskSettingsScreen();
  return <TaskSettingsScreenView {...model} />;
}
