/**
 * 菜谱新建/编辑路由薄壳：状态在 useRecipeEditScreen，JSX 在 View。
 */
import { useRecipeEditScreen } from '@/hooks/health/use-recipe-edit-screen';
import { RecipeEditScreenView } from '@/screens/health/recipe-edit-screen-view';
import React from 'react';

export default function RecipeEditScreen() {
  const model = useRecipeEditScreen();
  return <RecipeEditScreenView {...model} />;
}
