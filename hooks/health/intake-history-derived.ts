/**
 * intake-history 纯派生（2.G.6）：无 React。
 */
import { formatStoredDatetimeHm } from '@/lib/api-mysql-datetime';
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import { formatYmd, parseYmd } from '@/lib/date';
import {
  createQuickAddItemMap,
  getQuickAddMetricTypes,
  type QuickAddCardItem,
} from '@/lib/home/quick-add-cards';
import type { HealthRecordRow } from '@/lib/repositories/health/health.types';
import { MaterialIcons } from '@expo/vector-icons';

export type FilterKey = 'all' | 'hydration' | 'protein' | 'carbohydrate' | 'calories' | 'photo';
export type NutrientKey = Exclude<FilterKey, 'all' | 'photo'>;

export const HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY = 'ai_text_intake';
export const PAGE_API_KEY = 'intake-history';
export const INITIAL_VISIBLE = 12;
export const LOAD_MORE_STEP = 12;
export const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export type IntakeHistoryLine = {
  key: string;
  recordId: string;
  title: string;
  metric: NutrientKey;
  amount: string;
  meta: string;
  time: string;
  ymd: string;
  searchBlob: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  filterCategories: NutrientKey[];
  isPhoto: boolean;
  calories: number;
  iconColor: string;
  iconBg: string;
};

export type DayGroup = {
  ymd: string;
  label: string;
  summary: string;
  lines: IntakeHistoryLine[];
};

export function recordYmd(row: HealthRecordRow): string {
  const raw = typeof row.record_date === 'string' ? row.record_date.trim() : '';
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : raw;
}

export function formatIntakeAmount(value: number, unit: 'ml' | 'g' | 'kcal'): string {
  const formatted = Number(value.toFixed(2)).toString();
  return `${formatted}${unit}`;
}

export function formatLocaleNum(n: number): string {
  return Math.round(n).toLocaleString('zh-CN');
}

export function positiveNutrientKindsCount(row: HealthRecordRow): number {
  return [row.hydration > 0, row.protein > 0, row.carbohydrate > 0, row.calories > 0].filter(Boolean).length;
}

export function firstPositiveIntakeMetric(row: HealthRecordRow): NutrientKey {
  if (row.hydration > 0) return 'hydration';
  if (row.protein > 0) return 'protein';
  if (row.carbohydrate > 0) return 'carbohydrate';
  return 'calories';
}

export function filterCategoriesForRow(row: HealthRecordRow): NutrientKey[] {
  const out: NutrientKey[] = [];
  if (row.hydration > 0) out.push('hydration');
  if (row.protein > 0) out.push('protein');
  if (row.carbohydrate > 0) out.push('carbohydrate');
  if (row.calories > 0) out.push('calories');
  return out;
}

export function resolveSourceTag(row: HealthRecordRow): string {
  if (row.source_image_uri?.trim()) return '拍照';
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return 'AI 文本';
  if (row.quick_add_key) return '快捷卡';
  return '手动';
}

export function combinedHistoryTitle(row: HealthRecordRow, quickAddByKey: ReturnType<typeof createQuickAddItemMap>): string {
  const custom = row.intake_display_title?.trim();
  if (custom) return custom;
  if (row.source_image_uri?.trim()) return 'AI 拍照识别';
  if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return 'AI 记录';
  if (!row.quick_add_key && row.hydration === 0) return 'AI 拍照识别';
  const qa = row.quick_add_key ? quickAddByKey.get(row.quick_add_key) : undefined;
  return qa?.label ?? '合并摄入';
}

export function singleHistoryLineTitle(row: HealthRecordRow, fallback: string): string {
  return row.intake_display_title?.trim() || fallback;
}

export function formatCombinedMeta(row: HealthRecordRow, source: string): string {
  const parts: string[] = [source];
  if (positiveNutrientKindsCount(row) >= 2) {
    parts.push(`合并 ${positiveNutrientKindsCount(row)} 项`);
  }
  if (row.protein > 0) parts.push(`蛋白 ${formatIntakeAmount(row.protein, 'g')}`);
  if (row.calories > 0 && positiveNutrientKindsCount(row) === 1) {
    /* single handled elsewhere */
  } else if (row.calories > 0 && row.protein > 0) {
    parts.push(`热量 ${Math.round(row.calories)}`);
  }
  return parts.join(' · ');
}

export function nutrientPrimaryAmount(row: HealthRecordRow, metric: NutrientKey): string {
  if (metric === 'hydration') return formatIntakeAmount(row.hydration, 'ml');
  if (metric === 'protein') return formatIntakeAmount(row.protein, 'g');
  if (metric === 'carbohydrate') return `${formatIntakeAmount(row.carbohydrate, 'g')} 碳水`;
  return `${formatIntakeAmount(row.calories, 'kcal')}`;
}

export function primaryDisplayAmount(row: HealthRecordRow): string {
  if (positiveNutrientKindsCount(row) >= 2) {
    if (row.calories > 0) return `${Math.round(row.calories)} kcal`;
    if (row.protein > 0) return formatIntakeAmount(row.protein, 'g');
    if (row.hydration > 0) return formatIntakeAmount(row.hydration, 'ml');
    return formatIntakeAmount(row.carbohydrate, 'g');
  }
  return nutrientPrimaryAmount(row, firstPositiveIntakeMetric(row));
}

export function buildHistoryLines(
  rows: HealthRecordRow[],
  quickAddCatalog: QuickAddCardItem[],
  nutrients: { hydration: string; protein: string; carbohydrate: string; calories: string },
): IntakeHistoryLine[] {
  const lines: IntakeHistoryLine[] = [];
  const quickAddByKey = createQuickAddItemMap(quickAddCatalog);
  const includesMetric = (qa: QuickAddCardItem | undefined, metric: NutrientKey) =>
    Boolean(qa && getQuickAddMetricTypes(qa).includes(metric));

  const ordered = [...rows].sort((a, b) => {
    const yd = recordYmd(b).localeCompare(recordYmd(a));
    if (yd !== 0) return yd;
    return compareDatetimeDesc(a.created_at, b.created_at);
  });

  for (const row of ordered) {
    const time = formatStoredDatetimeHm(row.created_at);
    const ymd = recordYmd(row);
    const source = resolveSourceTag(row);
    const ai = row.intake_ai_comment?.trim() ?? '';
    const isPhoto = Boolean(row.source_image_uri?.trim());
    const searchBlob = [row.intake_display_title, ai, source, row.quick_add_key]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (positiveNutrientKindsCount(row) >= 2) {
      const primary = firstPositiveIntakeMetric(row);
      const title = combinedHistoryTitle(row, quickAddByKey);
      lines.push({
        key: `${row.id}-combined`,
        recordId: row.id,
        title,
        metric: primary,
        amount: primaryDisplayAmount(row),
        meta: formatCombinedMeta(row, source),
        time,
        ymd,
        searchBlob: `${searchBlob} ${title}`.toLowerCase(),
        icon: isPhoto ? 'photo-camera' : 'auto-awesome',
        filterCategories: filterCategoriesForRow(row),
        isPhoto,
        calories: Number(row.calories) || 0,
        iconColor: nutrients[primary],
        iconBg: `${nutrients[primary]}22`,
      });
      continue;
    }

    const pushOne = (
      metric: NutrientKey,
      titleFallback: string,
      icon: keyof typeof MaterialIcons.glyphMap,
      amount: string,
      metaExtra: string,
    ) => {
      const qa = row.quick_add_key ? quickAddByKey.get(row.quick_add_key) : undefined;
      const title = singleHistoryLineTitle(
        row,
        includesMetric(qa, metric) && qa ? qa.label : titleFallback,
      );
      lines.push({
        key: `${row.id}-${metric[0]}`,
        recordId: row.id,
        title,
        metric,
        amount,
        meta: `${source}${metaExtra ? ` · ${metaExtra}` : ''}`,
        time,
        ymd,
        searchBlob: `${searchBlob} ${title}`.toLowerCase(),
        icon: includesMetric(qa, metric) && qa ? (qa.icon as keyof typeof MaterialIcons.glyphMap) : icon,
        filterCategories: [metric],
        isPhoto,
        calories: Number(row.calories) || 0,
        iconColor: nutrients[metric],
        iconBg: `${nutrients[metric]}22`,
      });
    };

    if (row.hydration > 0) {
      pushOne('hydration', '水分', 'water-drop', formatIntakeAmount(row.hydration, 'ml'), '');
    }
    if (row.protein > 0) {
      pushOne('protein', '蛋白', 'egg', formatIntakeAmount(row.protein, 'g'), `蛋白 ${Math.round(row.protein)}g`);
    }
    if (row.carbohydrate > 0) {
      pushOne(
        'carbohydrate',
        '碳水',
        'grain',
        `${formatIntakeAmount(row.carbohydrate, 'g')} 碳水`,
        `碳水 ${Math.round(row.carbohydrate)}g`,
      );
    }
    if (row.calories > 0) {
      pushOne(
        'calories',
        '热量',
        'local-fire-department',
        `${Math.round(row.calories)} kcal`,
        `热量 ${Math.round(row.calories)}`,
      );
    }
  }
  return lines;
}

export function formatDayGroupLabel(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return ymd;
  const today = new Date();
  const todayYmd = formatYmd(today);
  const wd = WEEKDAY_CN[d.getDay()];
  if (ymd === todayYmd) return `今天 · ${d.getMonth() + 1}月${d.getDate()}日`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${wd}`;
}

export function groupLinesByDay(lines: IntakeHistoryLine[]): DayGroup[] {
  const map = new Map<string, IntakeHistoryLine[]>();
  for (const line of lines) {
    const bucket = map.get(line.ymd);
    if (bucket) bucket.push(line);
    else map.set(line.ymd, [line]);
  }
  const ymds = [...map.keys()].sort((a, b) => b.localeCompare(a));
  return ymds.map((ymd) => {
    const dayLines = map.get(ymd) ?? [];
    const kcal = dayLines.reduce((s, l) => s + (l.key.includes('-combined') || l.metric === 'calories' ? l.calories : 0), 0);
    /** 同日多行可能重复计热量：按 recordId 去重累加 */
    const seen = new Set<string>();
    let dayKcal = 0;
    for (const l of dayLines) {
      if (seen.has(l.recordId)) continue;
      seen.add(l.recordId);
      dayKcal += l.calories;
    }
    void kcal;
    const uniqueCount = seen.size;
    return {
      ymd,
      label: formatDayGroupLabel(ymd),
      summary: `${uniqueCount} 条 · ${formatLocaleNum(dayKcal)} kcal`,
      lines: dayLines,
    };
  });
}

export const FILTERS: {
  key: FilterKey;
  label: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
}[] = [
  { key: 'all', label: '全部' },
  { key: 'hydration', label: '水分', icon: 'water-drop' },
  { key: 'protein', label: '蛋白', icon: 'egg' },
  { key: 'carbohydrate', label: '碳水', icon: 'grain' },
  { key: 'calories', label: '热量', icon: 'local-fire-department' },
  { key: 'photo', label: '拍照', icon: 'photo-camera' },
];
