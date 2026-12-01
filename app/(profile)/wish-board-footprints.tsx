/**
 * 心愿足迹路由薄壳（2.G.7）：状态在 useWishBoardFootprintsScreen，JSX 在 WishBoardFootprintsScreenView。
 */
import { useWishBoardFootprintsScreen } from '@/hooks/wish-board/use-wish-board-footprints-screen';
import { WishBoardFootprintsScreenView } from '@/screens/profile/wish-board-footprints-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useWishBoardFootprintsScreen();
  return <WishBoardFootprintsScreenView {...model} />;
}
