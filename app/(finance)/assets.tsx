/**
 * 资产路由薄壳（2.G.4）：状态在 useAssetsScreen，JSX 在 View。
 */
import { useAssetsScreen } from '@/hooks/finance/use-assets-screen';
import { AssetsScreenView } from '@/screens/finance/assets-screen-view';
import React from 'react';

export default function AssetsScreen() {
  const state = useAssetsScreen();
  return <AssetsScreenView {...state} />;
}
