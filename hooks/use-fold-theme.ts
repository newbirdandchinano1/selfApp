/**
 * 复盘折页主题 Hook（4.A.1：从 constants 迁出，公共层不再依赖 hooks）。
 */
import { useMemo } from 'react';

import {
  adaptFoldPalette,
  foldFonts,
  FOLD_DARK,
  FOLD_LIGHT,
  type FoldPalette,
  type FoldSemanticPalette,
} from '@/constants/review-fold-theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export function useFoldTheme(): {
  fold: FoldPalette;
  palette: FoldSemanticPalette;
  isDark: boolean;
  fonts: typeof foldFonts;
} {
  const { isDark } = useAppTheme();
  const fold = isDark ? FOLD_DARK : FOLD_LIGHT;
  const palette = useMemo(() => adaptFoldPalette(fold, isDark), [fold, isDark]);
  return { fold, palette, isDark, fonts: foldFonts };
}
