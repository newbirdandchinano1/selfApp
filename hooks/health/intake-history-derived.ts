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
/** 摄入历史时间窗：近 7 / 30 天或全部 */
export type DateRangeKey = '7' | '30' | 'all';

export const HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY = 'ai_text_intake';
export const PAGE_API_KEY = 'intake-history';
export const INITIAL_VISIBLE = 12;
export const LOAD_MORE_STEP = 12;
export const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export const DATE_RANGES: { key: DateRangeKey; label: string; days: number | null }[] = [
  { key: '7', label: '近7天', days: 7 },
  { key: '30', label: '近30天', days: 30 },
  { key: 'all', label: '全部', days: null },
];

export type HistoryTrendPoint = {
  key: string;
  ymd: string;
  label: string;
  calories: number;
  hasRecord: boolean;
};

export type RangeStats = {
  recordCount: number;
  avgKcal: number;
  photoPct: number;
  totalCount: number;
};

/** 「全部」折线视口最多约 3 个月，超出可横向平滑滑动 */
export const ALL_TREND_WINDOW_DAYS = 90;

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

/** 今天起往前 N 天（含今天）的起始 YMD；`all` 返回 null */
export function dateRangeStartYmd(range: DateRangeKey, todayYmd: string): string | null {
  const days = DATE_RANGES.find((item) => item.key === range)?.days ?? null;
  if (days == null) return null;
  const today = parseYmd(todayYmd);
  if (!today) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  return formatYmd(start);
}

export function filterLinesByDateRange(
  lines: IntakeHistoryLine[],
  range: DateRangeKey,
  todayYmd: string,
): IntakeHistoryLine[] {
  const startYmd = dateRangeStartYmd(range, todayYmd);
  if (!startYmd) return lines;
  return lines.filter((line) => line.ymd >= startYmd && line.ymd <= todayYmd);
}

/** 按 recordId 去重后汇总每日热量 */
export function buildDayCaloriesMap(lines: IntakeHistoryLine[]): Map<string, number> {
  const dayKcal = new Map<string, number>();
  const seen = new Set<string>();
  for (const line of lines) {
    if (seen.has(line.recordId)) continue;
    seen.add(line.recordId);
    dayKcal.set(line.ymd, (dayKcal.get(line.ymd) ?? 0) + line.calories);
  }
  return dayKcal;
}

function trendDayLabel(ymd: string, todayYmd: string): string {
  if (ymd === todayYmd) return '今天';
  const d = parseYmd(ymd);
  if (!d) return ymd.slice(5);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function eachYmdInclusive(startYmd: string, endYmd: string): string[] {
  const start = parseYmd(startYmd);
  const end = parseYmd(endYmd);
  if (!start || !end || startYmd > endYmd) return [];
  const out: string[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endTime = end.getTime();
  while (cursor.getTime() <= endTime) {
    out.push(formatYmd(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

export function formatTrendRangeLabel(startYmd: string, endYmd: string): string {
  const start = parseYmd(startYmd);
  const end = parseYmd(endYmd);
  if (!start || !end) return `${startYmd} - ${endYmd}`;
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  if (sameMonth) {
    return `${end.getMonth() + 1}月${start.getDate()}日 - ${end.getDate()}日`;
  }
  if (sameYear) {
    return `${start.getMonth() + 1}月${start.getDate()}日 - ${end.getMonth() + 1}月${end.getDate()}日`;
  }
  return `${start.getFullYear()}/${start.getMonth() + 1}/${start.getDate()} - ${end.getFullYear()}/${end.getMonth() + 1}/${end.getDate()}`;
}

/**
 * 折线图数据：7/30 填满日历窗；全部为最早记录日→今天完整序列（图表视口最多约 3 个月，可横滑）。
 */
export function buildHistoryKcalTrendPoints(
  lines: IntakeHistoryLine[],
  range: DateRangeKey,
  todayYmd: string,
): HistoryTrendPoint[] {
  const dayKcal = buildDayCaloriesMap(lines);
  let startYmd = dateRangeStartYmd(range, todayYmd);
  if (!startYmd) {
    const keys = [...dayKcal.keys()].sort();
    if (keys.length === 0) return [];
    startYmd = keys[0]!;
  }
  return eachYmdInclusive(startYmd, todayYmd).map((ymd) => {
    const calories = dayKcal.get(ymd) ?? 0;
    return {
      key: ymd,
      ymd,
      label: trendDayLabel(ymd, todayYmd),
      calories: Math.max(0, Math.round(calories)),
      hasRecord: dayKcal.has(ymd),
    };
  });
}

export function computeRangeStats(lines: IntakeHistoryLine[], allLines: IntakeHistoryLine[]): RangeStats {
  const recordIds = new Set(lines.map((l) => l.recordId));
  const photoIds = new Set(lines.filter((l) => l.isPhoto).map((l) => l.recordId));
  const dayKcal = buildDayCaloriesMap(lines);
  const daysWithKcal = [...dayKcal.values()].filter((v) => v > 0);
  const avgKcal =
    daysWithKcal.length > 0
      ? Math.round(daysWithKcal.reduce((a, b) => a + b, 0) / daysWithKcal.length)
      : 0;
  const photoPct = recordIds.size > 0 ? Math.round((photoIds.size / recordIds.size) * 100) : 0;
  return {
    recordCount: recordIds.size,
    avgKcal,
    photoPct,
    totalCount: new Set(allLines.map((l) => l.recordId)).size,
  };
}
