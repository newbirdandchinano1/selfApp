/**
 * 备忘编辑薄壳（7.C.3）：状态在 useMemoEditScreen，JSX 在 View。
 */
import { useMemoEditScreen } from '@/hooks/memo/use-memo-edit-screen';
import { MemoEditScreenView } from '@/screens/profile/memo-edit-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useMemoEditScreen();
  return <MemoEditScreenView {...model} />;
}
