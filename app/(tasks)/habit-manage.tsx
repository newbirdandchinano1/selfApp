/**
 * 打卡管理路由薄壳（2.G.8）：状态在 useHabitManageScreen，JSX 在 HabitManageScreenView。
 */
import { useHabitManageScreen } from '@/hooks/tasks/use-habit-manage-screen';
import { HabitManageScreenView } from '@/screens/tasks/habit-manage-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useHabitManageScreen();
  return <HabitManageScreenView {...model} />;
}
