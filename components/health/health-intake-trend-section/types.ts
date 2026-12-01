import { Colors } from '@/constants/theme';

export type MetricMode = 'overall' | 'hydration' | 'protein' | 'carbohydrate' | 'calories';
export type RangeMode = '7' | '30';

export type DayMetrics = {
  hydration: number;
  hydrationTarget: number;
  protein: number;
  proteinTarget: number;
  carbohydrate: number;
  carbohydrateTarget: number;
  calories: number;
  caloriesTarget: number;
  overallPercent: number;
  metricPercents: Record<Exclude<MetricMode, 'overall'>, number>;
  hasRecord: boolean;
  completion?: 'full' | 'partial';
};

export type TrendPoint = {
  key: string;
  date: Date;
  label: string;
  value: number;
  hasRecord: boolean;
  metrics: DayMetrics | null;
};

export type HealthIntakeTrendSectionProps = {
  logicalToday: Date;
  /** 首页下拉刷新 / 摄入变更后递增，触发重载 */
  refreshNonce?: number;
  /** 外层已有标题（如 Tab）时隐藏本组件标题行 */
  hideSectionHeader?: boolean;
};

export type TrendChartPanelProps = {
  chartKey: string;
  trendPoints: TrendPoint[];
  logicalToday: Date;
  metricAccent: string;
  theme: (typeof Colors)['light'] | (typeof Colors)['dark'];
  isDark: boolean;
  selectedIndex: number | null;
  onSelectIndex: (index: number) => void;
};
