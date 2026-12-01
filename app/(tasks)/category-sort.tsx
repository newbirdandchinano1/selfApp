/**
 * 分类排序路由薄壳（2.G.8）：状态在 useCategorySortScreen，JSX 在 CategorySortScreenView。
 */
import { useCategorySortScreen } from '@/hooks/tasks/use-category-sort-screen';
import { CategorySortScreenView } from '@/screens/tasks/category-sort-screen-view';
import React from 'react';

export default function ScreenShell() {
  const model = useCategorySortScreen();
  return <CategorySortScreenView {...model} />;
}
