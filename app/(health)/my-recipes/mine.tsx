/**
 * 菜谱·我的路由薄壳（2.G.6）：状态在 useRecipeMineScreen，JSX 在 View。
 */
import { useRecipeMineScreen } from '@/hooks/health/use-recipe-mine-screen';
import { RecipeMineScreenView } from '@/screens/health/recipe-mine-screen-view';
import React from 'react';

export default function RecipeMineScreen() {
  const model = useRecipeMineScreen();
  return <RecipeMineScreenView {...model} />;
}
