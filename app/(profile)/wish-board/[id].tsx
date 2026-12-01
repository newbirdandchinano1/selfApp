/**
 * 心愿详情路由薄壳（2.G.7）：状态在 useWishBoardDetailScreen，JSX 在 WishBoardDetailScreenView。
 */
import { useWishBoardDetailScreen } from '@/hooks/wish-board/use-wish-board-detail-screen';
import { WishBoardDetailScreenView } from '@/screens/profile/wish-board-detail-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useWishBoardDetailScreen();
  return <WishBoardDetailScreenView {...model} />;
}
