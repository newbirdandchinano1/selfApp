/**
 * 心愿板路由薄壳（2.G.7）：状态在 useWishBoardScreen，JSX 在 View。
 */
import { useWishBoardScreen } from '@/hooks/wish-board/use-wish-board-screen';
import { WishBoardScreenView } from '@/screens/profile/wish-board-screen-view';
import React from 'react';

export default function WishBoardScreen() {
  const model = useWishBoardScreen();
  return <WishBoardScreenView {...model} />;
}
