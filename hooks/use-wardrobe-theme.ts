/**
 * 衣橱主题 Hook（4.A.1：从 constants 迁出，公共层不再依赖 hooks）。
 */
import {
  WARDROBE_DARK,
  WARDROBE_LIGHT,
  type WardrobePalette,
} from '@/constants/wardrobe-theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export function useWardrobeTheme(): {
  w: WardrobePalette;
  isDark: boolean;
} {
  const { isDark } = useAppTheme();
  return {
    w: isDark ? WARDROBE_DARK : WARDROBE_LIGHT,
    isDark,
  };
}
