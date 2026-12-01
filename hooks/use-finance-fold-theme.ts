/**
 * 财务折页主题 Hook（4.A.1：从 constants 迁出，公共层不再依赖 hooks）。
 */
import {
  FINANCE_FOLD_DARK,
  FINANCE_FOLD_LIGHT,
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export function useFinanceFoldTheme(): {
  ff: FinanceFoldPalette;
  isDark: boolean;
  fonts: typeof financeFoldFonts;
} {
  const { isDark } = useAppTheme();
  return {
    ff: isDark ? FINANCE_FOLD_DARK : FINANCE_FOLD_LIGHT,
    isDark,
    fonts: financeFoldFonts,
  };
}
