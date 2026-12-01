/**
 * 菜谱·采购路由薄壳（2.G.6）：状态在 useRecipeShopScreen，JSX 在 View。
 */
import { useRecipeShopScreen } from '@/hooks/health/use-recipe-shop-screen';
import { RecipeShopScreenView } from '@/screens/health/recipe-shop-screen-view';
import React from 'react';

export default function RecipeShopScreen() {
  const model = useRecipeShopScreen();
  return <RecipeShopScreenView {...model} />;
}
