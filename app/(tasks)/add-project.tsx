/**
 * 新建项目路由薄壳（2.G.8）：状态在 useAddProjectScreen，JSX 在 AddProjectScreenView。
 */
import { useAddProjectScreen } from '@/hooks/tasks/use-add-project-screen';
import { AddProjectScreenView } from '@/screens/tasks/add-project-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useAddProjectScreen();
  return <AddProjectScreenView {...model} />;
}
