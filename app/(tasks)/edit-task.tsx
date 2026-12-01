/**
 * 编辑任务路由薄壳（2.G.3）：状态在 useEditTaskScreen，JSX 在 View。
 */
import { useEditTaskScreen } from '@/hooks/tasks/use-edit-task-screen';
import { EditTaskScreenView } from '@/screens/tasks/edit-task-screen-view';
import React from 'react';

export default function EditTaskScreen() {
  const state = useEditTaskScreen();
  return <EditTaskScreenView {...state} />;
}
