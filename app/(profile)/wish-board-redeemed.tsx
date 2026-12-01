/**
 * 已兑现心愿路由薄壳（2.G.7）：状态在 useWishBoardRedeemedScreen，JSX 在 WishBoardRedeemedScreenView。
 */
import { useWishBoardRedeemedScreen } from '@/hooks/wish-board/use-wish-board-redeemed-screen';
import { WishBoardRedeemedScreenView } from '@/screens/profile/wish-board-redeemed-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useWishBoardRedeemedScreen();
  return <WishBoardRedeemedScreenView {...model} />;
}
