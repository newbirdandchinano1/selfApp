/**
 * 人生道路主题 Hook（4.A.1：从 constants 迁出，公共层不再依赖 hooks）。
 */
import {
  LIFE_ROAD_DARK,
  LIFE_ROAD_LIGHT,
  type LifeRoadPalette,
} from '@/constants/life-road-theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export function useLifeRoadTheme(): { lr: LifeRoadPalette; isDark: boolean } {
  const { isDark } = useAppTheme();
  return {
    lr: isDark ? LIFE_ROAD_DARK : LIFE_ROAD_LIGHT,
    isDark,
  };
}
