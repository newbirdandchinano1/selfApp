/**
 * 备忘详情薄壳（7.C.3）：状态在 useMemoViewScreen，JSX 在 View。
 */
import { useMemoViewScreen } from '@/hooks/memo/use-memo-view-screen';
import { MemoViewScreenView } from '@/screens/profile/memo-view-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useMemoViewScreen();
  return <MemoViewScreenView {...model} />;
}
