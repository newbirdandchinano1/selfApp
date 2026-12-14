/** Home Tab 纯函数/常量（1.C.5）。 */
import { HealthNutrientAccents } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';

export type HomeMetricKey = 'hydration' | 'protein' | 'carbohydrate' | 'calories';
export type HomeDayIntakeMetric = { current: number; target: number; percent: number };
export const HOME_NUTRIENT_METRIC_META = [
  { key: 'hydration' as const, label: '水分', icon: 'water-drop' as keyof typeof MaterialIcons.glyphMap, accent: HealthNutrientAccents.hydration, unit: 'ml' },
  { key: 'protein' as const, label: '蛋白质', icon: 'restaurant' as keyof typeof MaterialIcons.glyphMap, accent: HealthNutrientAccents.protein, unit: 'g' },
  { key: 'carbohydrate' as const, label: '碳水', icon: 'rice-bowl' as keyof typeof MaterialIcons.glyphMap, accent: HealthNutrientAccents.carbohydrate, unit: 'g' },
  { key: 'calories' as const, label: '热量', icon: 'local-fire-department' as keyof typeof MaterialIcons.glyphMap, accent: HealthNutrientAccents.calories, unit: 'kcal' },
];
export function formatHomeIntakeLocale(value: number | null | undefined): string {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return n.toLocaleString();
}
export type HomeWeeklyTrendItem = {
  day: string; date: Date; hydration: number; protein: number; carbohydrate: number; calories: number; active: boolean;
};
export const HOME_TREND_BAR_MAX_HEIGHT = 88;
const BAR_MIN_VISIBLE_HEIGHT = 3;
export const HOME_TREND_METRIC_KEYS = ['hydration', 'protein', 'carbohydrate', 'calories'] as const;
export function homeTrendBarHeight(percent: number) {
  if (percent <= 0) return BAR_MIN_VISIBLE_HEIGHT;
  return (percent / 100) * HOME_TREND_BAR_MAX_HEIGHT;
}
export function homeTrendDayAvgPercent(item: HomeWeeklyTrendItem) {
  return Math.round((item.hydration + item.protein + item.carbohydrate + item.calories) / 4);
}

import { formatStoredDatetimeHm } from '@/lib/api-mysql-datetime';
import { addDays, formatYmd } from '@/lib/date';
import { type DailyAiIntakeTargetsRow } from '@/hooks/bridges/daily-intake-ai-targets';
import {
  getResolvedGlobalIntakeTargets,
} from '@/hooks/bridges/global-intake-targets';
import {
  getIntakeAssistantSelection,
  type IntakeAssistantSuggestKind,
  type IntakeAssistantUiTab,
} from '@/hooks/bridges/intake-assistant-selection';
import { Dimensions } from 'react-native';

export const { width } = Dimensions.get('window');

export const nutrientMetricMeta = HOME_NUTRIENT_METRIC_META;
export const weekLabels = ['日', '一', '二', '三', '四', '五', '六'] as const;

export const formatIntakeLocale = formatHomeIntakeLocale;

export function intakeAmount(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function normalizeDate(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** 拼接日期文案：`3月26日 周四`（趋势 tip / 记录 sheet 等） */
export function formatHeaderDate(d: Date) {
  return `${d.getMonth() + 1}月${d.getDate()}日 周${weekLabels[d.getDay()]}`;
}

export function parseYmdToLocalDate(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 最近手动记录时间：今天 / 昨天 / M月D日 + 时分 */
export function formatRelativeIntakeTimeLabel(recordDate: string, createdAt: string, todayYmd: string): string {
  const ymd = typeof recordDate === 'string' ? recordDate.slice(0, 10) : '';
  const hm = formatStoredDatetimeHm(createdAt) || formatStoredDatetimeHm(recordDate) || '';
  if (!ymd) return hm || '—';
  if (ymd === todayYmd) return hm ? `今天 ${hm}` : '今天';
  const todayDate = parseYmdToLocalDate(todayYmd);
  if (todayDate) {
    const yesterdayYmd = formatYmd(addDays(todayDate, -1));
    if (ymd === yesterdayYmd) return hm ? `昨天 ${hm}` : '昨天';
  }
  const parts = ymd.split('-').map(Number);
  const datePart = `${parts[1]}月${parts[2]}日`;
  return hm ? `${datePart} ${hm}` : datePart;
}

export function parseGoalInput(raw: string): number | null {
  const n = Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

/** 智能建议手动目标：仅数字，最多 4 位 */
export function sanitizeAssistantManualGoalInput(raw: string): string {
  return String(raw).replace(/\D/g, '').slice(0, 4);
}

export function dailyAiTargetForTab(row: DailyAiIntakeTargetsRow, tab: '水分' | '蛋白质' | '碳水' | '热量'): number {
  if (tab === '水分') return row.hydration_ml;
  if (tab === '蛋白质') return row.protein_g;
  if (tab === '碳水') return row.carbohydrate_g;
  return row.calories_kcal;
}

export type AssistantSuggestKind = IntakeAssistantSuggestKind;

export function globalIntakeTargetForTab(tab: IntakeAssistantUiTab): number {
  const targets = getResolvedGlobalIntakeTargets();
  if (tab === '水分') return targets.hydrationMl;
  if (tab === '蛋白质') return targets.proteinG;
  if (tab === '碳水') return targets.carbohydrateG;
  return targets.caloriesKcal;
}

export function resolveManualGoalForSelection(
  tab: IntakeAssistantUiTab,
  selection: ReturnType<typeof getIntakeAssistantSelection>,
  suggestNumeric: { best: number; community: number },
): string {
  if (selection.kind === 'manual') {
    const fallback = selection.manualValue ?? globalIntakeTargetForTab(tab);
    return sanitizeAssistantManualGoalInput(String(fallback));
  }
  return sanitizeAssistantManualGoalInput(String(suggestNumeric[selection.kind]));
}

export function isFutureDate(d: Date, today: Date) {
  return normalizeDate(d).getTime() > normalizeDate(today).getTime();
}

export function getWeekDaysFromAnchor(anchorDate: Date) {
  const start = addDays(anchorDate, -6);
  return Array.from({ length: 7 }).map((_, i) => {
    const date = addDays(start, i);
    return {
      key: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
      date,
      day: date.getDate(),
      label: weekLabels[date.getDay()],
    };
  });
}

/** 周条导航：`4.28 – 5.4 · 本周` */
export function formatWeekNavLabel(days: { date: Date }[], today: Date): string {
  const first = days[0]?.date;
  const last = days[days.length - 1]?.date;
  if (!first || !last) return '';
  const range = `${first.getMonth() + 1}.${first.getDate()} – ${last.getMonth() + 1}.${last.getDate()}`;
  const t = normalizeDate(today).getTime();
  const inWeek = t >= normalizeDate(first).getTime() && t <= normalizeDate(last).getTime();
  return inWeek ? `${range} · 本周` : range;
}

export type WeeklyTrendItem = HomeWeeklyTrendItem;
export const BAR_MAX_HEIGHT = HOME_TREND_BAR_MAX_HEIGHT;
export const TREND_BAR_TOTAL = 28;
export const TREND_METRIC_KEYS = HOME_TREND_METRIC_KEYS;
export const trendBarHeight = homeTrendBarHeight;
export const trendDayAvgPercent = homeTrendDayAvgPercent;

export function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}
