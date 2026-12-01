/**
 * 天气氛围层叠加色（4.A.2 自 hooks/use-weather-aware-fold-theme 下沉）。
 * 纯值；是否启用氛围由 Hook 决定。
 */

/** 夜间氛围：墨绿玻璃 */
export const WEATHER_NIGHT_GLASS = {
  card: 'rgba(24, 34, 30, 0.60)',
  soft: 'rgba(22, 30, 27, 0.60)',
  line: 'rgba(230, 221, 206, 0.26)',
  line2: 'rgba(230, 221, 206, 0.38)',
} as const;

/** 日间氛围：米白实底，保证天气层上仍有清晰分区 */
export const WEATHER_DAY_CREAM = {
  card: '#FFFCF5',
  nested: '#F7F2E8',
} as const;
