/**
 * 快捷卡管理路由薄壳（2.G.8）：状态在 useQuickAddEditScreen，JSX 在 QuickAddEditScreenView。
 */
import { useQuickAddEditScreen } from '@/hooks/tasks/use-quick-add-edit-screen';
import { QuickAddEditScreenView } from '@/screens/tasks/quick-add-edit-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useQuickAddEditScreen();
  return <QuickAddEditScreenView {...model} />;
}
