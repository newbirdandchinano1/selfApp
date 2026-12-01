/**
 * 菜谱·计划路由薄壳（2.G.6）：状态在 useRecipePlanScreen，JSX 在 View。
 */
import { useRecipePlanScreen } from '@/hooks/health/use-recipe-plan-screen';
import { RecipePlanScreenView } from '@/screens/health/recipe-plan-screen-view';
import React from 'react';

export default function RecipePlanScreen() {
  const model = useRecipePlanScreen();
  return <RecipePlanScreenView {...model} />;
}
