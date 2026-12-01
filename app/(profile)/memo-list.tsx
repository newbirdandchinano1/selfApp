/**
 * 备忘录列表路由薄壳（2.G.4）：状态在 useMemoListScreen，JSX 在 View。
 */
import { useMemoListScreen } from '@/hooks/memo/use-memo-list-screen';
import { MemoListScreenView } from '@/screens/profile/memo-list-screen-view';
import React from 'react';

export default function MemoListScreen() {
  const state = useMemoListScreen();
  return <MemoListScreenView {...state} />;
}
