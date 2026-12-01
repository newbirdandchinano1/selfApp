/**
 * 心愿板管理路由薄壳（2.G.7）：状态在 useWishBoardManageScreen，JSX 在 WishBoardManageScreenView。
 */
import { useWishBoardManageScreen } from '@/hooks/wish-board/use-wish-board-manage-screen';
import { WishBoardManageScreenView } from '@/screens/profile/wish-board-manage-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useWishBoardManageScreen();
  return <WishBoardManageScreenView {...model} />;
}
