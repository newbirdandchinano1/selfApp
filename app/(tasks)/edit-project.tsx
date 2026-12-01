/**
 * 编辑项目路由薄壳（2.G.2）：状态在 useEditProjectScreen，JSX 在 View。
 */
import { useEditProjectScreen } from '@/hooks/tasks/use-edit-project-screen';
import { EditProjectScreenView } from '@/screens/tasks/edit-project-screen-view';
import React from 'react';

export default function EditProjectScreen() {
  const state = useEditProjectScreen();
  return <EditProjectScreenView {...state} />;
}
