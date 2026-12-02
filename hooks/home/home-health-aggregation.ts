/**
 * 首页健康聚合 / BMR / 列表行纯计算门面。
 * Screen 经此读取切片与展示计算，不再直连 health repository / 内联 BMR 公式。
 */
import type { HomeIntakeListLine } from '@/components/home/home-intake-list-pane';
import type { HomeWeeklyTrendItem } from '@/components/home/home-weekly-trend-pane';
import type { ManualIntakeType } from '@/components/health/record-intake-sheet';
import { HealthNutrientAccents } from '@/constants/design-tokens';
import { formatStoredDatetimeHm } from '@/lib/api-mysql-datetime';
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import { formatYmd } from '@/lib/date';
import {
  fetchUserHomeHealthSlice,
  peekUserHomeHealthSliceFromLocal,
  type HomeHealthSlice,
} from '@/lib/repositories/health/health';
import type {
  HealthIntakeDayTotals,
  HealthRecordRow,
} from '@/lib/repositories/health/health.types';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { getDefaultUser } from '@/lib/repositories/users/user';
import { mapGenderToNutritionGender, mapLifestyleToActivityLevel } from '@/lib/home/nutrition-heuristic';
import {
  createQuickAddItemMap,
  getQuickAddMetricTypes,
  type QuickAddCardItem,
} from '@/lib/home/quick-add-cards';
import { MaterialIcons } from '@expo/vector-icons';

/** AI 文本一次写入多营时与 createHealthRecord.quick_add_key 对齐 */
export const HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY = 'ai_text_intake';

const INTAKE_DISPLAY_TITLE_MAX = 500;
const INTAKE_AI_COMMENT_MAX = 8000;

/** 与 health_records.record_date 对齐的本地日历 YYYY-MM-DD */
export function formatLocalYmd(d: Date) {
  return formatYmd(d);
}

export async function loadDefaultHomeUser(): Promise<UserRow | null> {
  return getDefaultUser();
}

/** 骨架占位：本地 peek，权威数据仍用 loadHomeHealthSliceForUser */
export async function peekHomeHealthSliceForUser(
  userId: string,
  weekAnchor: Date,
  selected: Date,
): Promise<HomeHealthSlice> {
  return peekUserHomeHealthSliceFromLocal(
    userId,
    formatLocalYmd(weekAnchor),
    formatLocalYmd(selected),
  );
}

export async function loadHomeHealthSliceForUser(
  userId: string,
  weekAnchor: Date,
  selected: Date,
  opts?: { cacheOnly?: boolean },
): Promise<HomeHealthSlice> {
  return fetchUserHomeHealthSlice(
    userId,
    formatLocalYmd(weekAnchor),
    formatLocalYmd(selected),
    opts,
  );
}

export function nutritionActivityFactor(lifestyle?: string | null): number {
  const level = mapLifestyleToActivityLevel(lifestyle);
  if (level === 'Fitness') return 1.55;
  if (level === 'High-Intensity') return 1.725;
  return 1.2;
}

export function estimateBmrKcal(user: UserRow): number {
  const w = Math.max(Number(user.weight) || 0, 40);
  const h = Math.max(Number(user.height) || 0, 140);
  const age = Math.max(Number(user.age) || 0, 18);
  const gender = mapGenderToNutritionGender(user.gender);
  let bmr = 10 * w + 6.25 * h - 5 * age;
  bmr += gender === 'Male' ? 5 : -161;
  return Math.round(bmr);
}

export function sumHealthRecordsDayTotals(rows: HealthRecordRow[]): HealthIntakeDayTotals {
  let hydration = 0;
  let protein = 0;
  let carbohydrate = 0;
  let calories = 0;
  for (const r of rows) {
    hydration += Number(r.hydration ?? 0);
    protein += Number(r.protein ?? 0);
    carbohydrate += Number(r.carbohydrate ?? 0);
    calories += Number(r.calories ?? 0);
  }
  return { hydration, protein, carbohydrate, calories };
}

export function pickHealthRecordsForYmd(
  ymd: string,
  week: HealthRecordRow[],
  prevWeek: HealthRecordRow[],
): HealthRecordRow[] {
  return [...week, ...prevWeek]
    .filter((r) => (typeof r.record_date === 'string' ? r.record_date.slice(0, 10) : r.record_date) === ymd)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
}

export function formatIntakeAmount(value: number, unit: 'ml' | 'g' | 'kcal'): string {
  const formatted = Number(value.toFixed(2)).toString();
  return `${formatted} ${unit}`;
}

export function clampIntakeDisplayTitle(raw: string | undefined | null): string | null {
  const t = (raw ?? '').trim();
  if (!t) return null;
  return t.length <= INTAKE_DISPLAY_TITLE_MAX ? t : t.slice(0, INTAKE_DISPLAY_TITLE_MAX);
}

export function clampIntakeAiComment(raw: string | undefined | null): string | null {
  const t = (raw ?? '').trim();
  if (!t) return null;
  return t.length <= INTAKE_AI_COMMENT_MAX ? t : t.slice(0, INTAKE_AI_COMMENT_MAX);
}

function intakeListAiComment(row: HealthRecordRow): string {
  const c = row.intake_ai_comment?.trim();
  return c ? `AI评价：${c}` : '';
}

function singleIntakeLineTitle(row: HealthRecordRow, fallback: string): string {
  const t = row.intake_display_title?.trim();
  return t || fallback;
}

export function positiveNutrientKindsCount(row: HealthRecordRow): number {
  return [row.hydration > 0, row.protein > 0, row.carbohydrate > 0, row.calories > 0].filter(Boolean).length;
}

export function firstPositiveIntakeMetric(
  row: HealthRecordRow,
): 'hydration' | 'protein' | 'carbohydrate' | 'calories' {
  if (row.hydration > 0) return 'hydration';
  if (row.protein > 0) return 'protein';
  if (row.carbohydrate > 0) return 'carbohydrate';
  return 'calories';
}

export function combinedIntakeListTitle(
  row: HealthRecordRow,
  quickAddByKey: ReturnType<typeof createQuickAddItemMap>,
): string {
  const custom = row.intake_display_title?.trim();
  if (custom) return custom;
  if (row.source_image_uri?.trim()) return 'AI 拍照识别';
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return 'AI 记录';
  if (!row.quick_add_key && row.hydration === 0) return 'AI 拍照识别';
  const qa = row.quick_add_key ? quickAddByKey.get(row.quick_add_key) : undefined;
  return qa?.label ?? '合并摄入';
}

/** 设计稿合并行右侧只展示主值（优先热量），单位另起一行，避免挤压中间卡片 */
function formatCombinedListAmountRight(row: HealthRecordRow): string {
  if (row.calories > 0) return formatIntakeAmount(row.calories, 'kcal');
  if (row.hydration > 0) return formatIntakeAmount(row.hydration, 'ml');
  if (row.protein > 0) return `${formatIntakeAmount(row.protein, 'g')} 蛋白`;
  if (row.carbohydrate > 0) return formatIntakeAmount(row.carbohydrate, 'g');
  return '';
}

function formatCombinedListNote(row: HealthRecordRow): string {
  const parts: string[] = [];
  if (row.hydration > 0) parts.push('水');
  if (row.protein > 0) parts.push('蛋白');
  if (row.carbohydrate > 0) parts.push('碳水');
  if (row.calories > 0) parts.push('热量');
  if (parts.length >= 2) return `${parts.join(' / ')} 合并记录`;
  return '合并记录';
}

/** 删除确认预览副文案：时间 · 合并水分 / 蛋白 / … */
export function formatDeleteIntakeMergeDetail(row: HealthRecordRow, timeHm: string): string {
  const labels: string[] = [];
  if (row.hydration > 0) labels.push('水分');
  if (row.protein > 0) labels.push('蛋白');
  if (row.carbohydrate > 0) labels.push('碳水');
  if (row.calories > 0) labels.push('热量');
  const merge =
    labels.length >= 2 ? `合并${labels.join(' / ')}` : labels.length === 1 ? labels[0]! : '摄入';
  return timeHm ? `${timeHm} · ${merge}` : merge;
}

export function clampIntakeLabel(raw: string, max = 28): string {
  const t = raw.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}

function resolveIntakeSourceTag(row: HealthRecordRow): string | null {
  if (row.source_image_uri?.trim()) return '拍照';
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return 'AI 文本';
  if (row.quick_add_key) return '快捷卡';
  if (row.intake_display_title?.trim()) return '手动';
  return null;
}

/** 将当日多条库记录展开为列表行（一行可对应水分/蛋白质/热量中一项）。 */
export function buildIntakeListLines(
  rows: HealthRecordRow[],
  quickAddCatalog: QuickAddCardItem[],
): HomeIntakeListLine[] {
  const lines: HomeIntakeListLine[] = [];
  const quickAddByKey = createQuickAddItemMap(quickAddCatalog);
  const orderedRows = [...rows].sort((a, b) => {
    const c = compareDatetimeDesc(a.created_at, b.created_at);
    if (c !== 0) return c;
    return compareDatetimeDesc(a.updated_at, b.updated_at);
  });
  const getMetricQuickAdd = (
    qa: QuickAddCardItem | undefined,
    metric: 'hydration' | 'protein' | 'carbohydrate' | 'calories',
  ) => (qa && getQuickAddMetricTypes(qa).includes(metric) ? qa : undefined);

  for (const row of orderedRows) {
    const timeLine = formatStoredDatetimeHm(row.created_at);
    const sourceTag = resolveIntakeSourceTag(row);
    if (positiveNutrientKindsCount(row) >= 2) {
      lines.push({
        key: `${row.id}-combined`,
        recordId: row.id,
        metric: firstPositiveIntakeMetric(row),
        title: combinedIntakeListTitle(row, quickAddByKey),
        timeLine,
        amountRight: formatCombinedListAmountRight(row),
        note: formatCombinedListNote(row),
        aiComment: intakeListAiComment(row),
        sourceTag,
        icon: row.source_image_uri?.trim() ? 'photo-camera' : 'auto-awesome',
        iconBgLight: 'rgba(79,143,168,0.14)',
        iconBgDark: 'rgba(30,64,80,0.35)',
        iconColor: HealthNutrientAccents.hydration,
      });
      continue;
    }
    const h = row.hydration;
    const p = row.protein;
    const c = row.carbohydrate;
    const s = row.calories;
    if (h > 0) {
      const qa = row.quick_add_key ? quickAddByKey.get(row.quick_add_key) : undefined;
      lines.push({
        key: `${row.id}-h`,
        recordId: row.id,
        metric: 'hydration',
        title: singleIntakeLineTitle(row, qa ? qa.label : '水分'),
        timeLine,
        amountRight: formatIntakeAmount(h, 'ml'),
        note: sourceTag === '快捷卡' && qa ? `快捷卡 · ${qa.label}` : '',
        aiComment: intakeListAiComment(row),
        sourceTag,
        icon: (getMetricQuickAdd(qa, 'hydration')?.icon as keyof typeof MaterialIcons.glyphMap) || 'water-drop',
        iconBgLight: 'rgba(79,143,168,0.14)',
        iconBgDark: 'rgba(30,64,80,0.35)',
        iconColor: HealthNutrientAccents.hydration,
      });
    }
    if (p > 0) {
      const qa = row.quick_add_key ? quickAddByKey.get(row.quick_add_key) : undefined;
      const metricQa = getMetricQuickAdd(qa, 'protein');
      lines.push({
        key: `${row.id}-p`,
        recordId: row.id,
        metric: 'protein',
        title: singleIntakeLineTitle(row, metricQa ? metricQa.label : '蛋白质'),
        timeLine,
        amountRight: `${formatIntakeAmount(p, 'g')} 蛋白`,
        note: sourceTag === '快捷卡' && metricQa ? `快捷卡 · ${metricQa.label}` : '',
        aiComment: intakeListAiComment(row),
        sourceTag,
        icon: metricQa ? (metricQa.icon as keyof typeof MaterialIcons.glyphMap) : 'restaurant',
        iconBgLight: 'rgba(196,120,82,0.14)',
        iconBgDark: 'rgba(120,53,15,0.32)',
        iconColor: HealthNutrientAccents.protein,
      });
    }
    if (c > 0) {
      const qa = row.quick_add_key ? quickAddByKey.get(row.quick_add_key) : undefined;
      const metricQa = getMetricQuickAdd(qa, 'carbohydrate');
      lines.push({
        key: `${row.id}-c`,
        recordId: row.id,
        metric: 'carbohydrate',
        title: singleIntakeLineTitle(row, metricQa ? metricQa.label : '碳水'),
        timeLine,
        amountRight: formatIntakeAmount(c, 'g'),
        note: sourceTag === '快捷卡' && metricQa ? `快捷卡 · ${metricQa.label}` : '',
        aiComment: intakeListAiComment(row),
        sourceTag,
        icon: metricQa ? (metricQa.icon as keyof typeof MaterialIcons.glyphMap) : 'rice-bowl',
        iconBgLight: 'rgba(196,160,74,0.14)',
        iconBgDark: 'rgba(113,63,18,0.32)',
        iconColor: HealthNutrientAccents.carbohydrate,
      });
    }
    if (s > 0) {
      const qa = row.quick_add_key ? quickAddByKey.get(row.quick_add_key) : undefined;
      const metricQa = getMetricQuickAdd(qa, 'calories');
      lines.push({
        key: `${row.id}-s`,
        recordId: row.id,
        metric: 'calories',
        title: singleIntakeLineTitle(row, metricQa ? metricQa.label : '热量'),
        timeLine,
        amountRight: formatIntakeAmount(s, 'kcal'),
        note: sourceTag === '快捷卡' && metricQa ? `快捷卡 · ${metricQa.label}` : '',
        aiComment: intakeListAiComment(row),
        sourceTag,
        icon: metricQa ? (metricQa.icon as keyof typeof MaterialIcons.glyphMap) : 'local-fire-department',
        iconBgLight: 'rgba(95,138,110,0.14)',
        iconBgDark: 'rgba(30,64,48,0.35)',
        iconColor: HealthNutrientAccents.calories,
      });
    }
  }
  return lines;
}

export function manualTypeMetaFromRow(row: HealthRecordRow): {
  type: ManualIntakeType;
  label: string;
  amount: number;
  amountLabel: string;
} | null {
  if (positiveNutrientKindsCount(row) !== 1) return null;
  if (row.hydration > 0) {
    return {
      type: 'hydration',
      label: '水分',
      amount: row.hydration,
      amountLabel: formatIntakeAmount(row.hydration, 'ml'),
    };
  }
  if (row.protein > 0) {
    return {
      type: 'protein',
      label: '蛋白质',
      amount: row.protein,
      amountLabel: formatIntakeAmount(row.protein, 'g'),
    };
  }
  if (row.carbohydrate > 0) {
    return {
      type: 'carbohydrate',
      label: '碳水',
      amount: row.carbohydrate,
      amountLabel: formatIntakeAmount(row.carbohydrate, 'g'),
    };
  }
  if (row.calories > 0) {
    return {
      type: 'calories',
      label: '热量',
      amount: row.calories,
      amountLabel: formatIntakeAmount(row.calories, 'kcal'),
    };
  }
  return null;
}

export type HomeIntakeTargetsSnapshot = {
  hydrationMl: number;
  proteinG: number;
  carbohydrateG: number;
  caloriesKcal: number;
};

/** 纯构建：周趋势柱状图数据 */
export function buildWeeklyTrendItems(params: {
  healthRecords: HealthRecordRow[];
  weekDays: { date: Date; label: string }[];
  selectedDate: Date;
  targets: HomeIntakeTargetsSnapshot;
}): HomeWeeklyTrendItem[] {
  const { healthRecords, weekDays, selectedDate, targets } = params;
  const totalsByYmd = new Map<
    string,
    { hydration: number; protein: number; carbohydrate: number; calories: number }
  >();
  for (const row of healthRecords) {
    const prev = totalsByYmd.get(row.record_date) ?? {
      hydration: 0,
      protein: 0,
      carbohydrate: 0,
      calories: 0,
    };
    totalsByYmd.set(row.record_date, {
      hydration: prev.hydration + row.hydration,
      protein: prev.protein + row.protein,
      carbohydrate: prev.carbohydrate + row.carbohydrate,
      calories: prev.calories + row.calories,
    });
  }
  const pct = (current: number, target: number) =>
    target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  const activeYmd = formatLocalYmd(selectedDate);
  return weekDays.map((day) => {
    const dayYmd = formatLocalYmd(day.date);
    const totals = totalsByYmd.get(dayYmd) ?? {
      hydration: 0,
      protein: 0,
      carbohydrate: 0,
      calories: 0,
    };
    return {
      day: day.label,
      date: day.date,
      hydration: pct(totals.hydration, targets.hydrationMl),
      protein: pct(totals.protein, targets.proteinG),
      carbohydrate: pct(totals.carbohydrate, targets.carbohydrateG),
      calories: pct(totals.calories, targets.caloriesKcal),
      active: dayYmd === activeYmd,
    };
  });
}

/** 纯构建：相对上周完成度文案 */
export function buildWeeklyTrendDeltaText(params: {
  healthRecords: HealthRecordRow[];
  prevWeekHealthRecords: HealthRecordRow[];
  targets: HomeIntakeTargetsSnapshot;
}): string {
  const { healthRecords, prevWeekHealthRecords, targets } = params;
  const sumWeekProgress = (rows: HealthRecordRow[]) => {
    if (!rows.length) return 0;
    let hydrationTotal = 0;
    let proteinTotal = 0;
    let carbohydrateTotal = 0;
    let caloriesTotal = 0;
    for (const row of rows) {
      hydrationTotal += row.hydration;
      proteinTotal += row.protein;
      carbohydrateTotal += row.carbohydrate;
      caloriesTotal += row.calories;
    }
    const targetSum =
      targets.hydrationMl + targets.proteinG + targets.carbohydrateG + targets.caloriesKcal;
    if (targetSum <= 0) return 0;
    const weekProgress =
      ((hydrationTotal + proteinTotal + carbohydrateTotal + caloriesTotal) / (targetSum * 7)) * 100;
    return Math.max(0, weekProgress);
  };

  const current = sumWeekProgress(healthRecords);
  const previous = sumWeekProgress(prevWeekHealthRecords);
  if (previous <= 0) {
    if (current <= 0) return '完成度 0%';
    return '完成度 +100%';
  }
  const delta = ((current - previous) / previous) * 100;
  const rounded = Math.round(delta);
  const sign = rounded > 0 ? '+' : '';
  return `完成度 ${sign}${rounded}%`;
}
