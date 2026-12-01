/**
 * 菜谱本路由薄壳（2.G.6）：状态在 useMyRecipesScreen，JSX 在 View。
 */
import { useMyRecipesScreen } from '@/hooks/health/use-my-recipes-screen';
import { MyRecipesScreenView } from '@/screens/health/my-recipes-screen-view';
import React from 'react';

export default function MyRecipesScreen() {
  const model = useMyRecipesScreen();
  return <MyRecipesScreenView {...model} />;
}
