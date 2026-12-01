/**
 * 健康首页主题 Hook（4.A.1：从 constants 迁出，公共层不再依赖 hooks）。
 */
import {
  HEALTH_HOME_DARK,
  HEALTH_HOME_LIGHT,
  HealthHomeNutrientAccents,
  healthHomeFonts,
  type HealthHomePalette,
} from '@/constants/health-home-theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export function useHealthHomeTheme(): {
  hh: HealthHomePalette;
  isDark: boolean;
  fonts: typeof healthHomeFonts;
  nutrients: typeof HealthHomeNutrientAccents;
} {
  const { isDark } = useAppTheme();
  return {
    hh: isDark ? HEALTH_HOME_DARK : HEALTH_HOME_LIGHT,
    isDark,
    fonts: healthHomeFonts,
    nutrients: HealthHomeNutrientAccents,
  };
}
