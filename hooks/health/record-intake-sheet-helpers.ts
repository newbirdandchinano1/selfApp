import {
  isCaloriesPenaltyEligible,
  isIntakeMetricRewardEligible,
  type HealthMetricPointsSettings,
} from '@/hooks/bridges/health-metric-points-settings';
import {
  parseAiIntakeNumericValue,
  type FoodTextIntakeJson,
} from '@/hooks/bridges/zhipu-image-parse';
import type {
  AiIntakeFieldTexts,
  ConfirmUnit,
  ManualType,
  PhotoIntakeFieldTexts,
  PhotoIntakeParsedPayload,
  SparkSpec,
} from '@/components/health/record-intake-sheet/types';

export function foodTextIntakeFromFieldTexts(fields: AiIntakeFieldTexts): FoodTextIntakeJson {
  return {
    food_summary: fields.food_summary.trim(),
    hydration_ml: parseNonNegMetricInput(fields.hydration_ml),
    protein_g: parseNonNegMetricInput(fields.protein_g),
    carbohydrate_g: parseNonNegMetricInput(fields.carbohydrate_g),
    calories_kcal: parseNonNegMetricInput(fields.calories_kcal),
    ai_evaluation: fields.ai_evaluation.trim(),
  };
}

export function aiIntakeFieldTextsFromData(data: FoodTextIntakeJson): AiIntakeFieldTexts {
  return {
    food_summary: data.food_summary ?? '',
    hydration_ml: String(data.hydration_ml ?? 0),
    protein_g: String(data.protein_g ?? 0),
    carbohydrate_g: String(data.carbohydrate_g ?? 0),
    calories_kcal: String(data.calories_kcal ?? 0),
    ai_evaluation: data.ai_evaluation ?? '',
  };
}

export function parseNonNegMetricInput(raw: string): number {
  return parseAiIntakeNumericValue(raw);
}

export function formatMetricNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function editableMetricCount(fields: AiIntakeFieldTexts | PhotoIntakeFieldTexts): number {
  let n = 0;
  if (parseNonNegMetricInput(fields.hydration_ml) > 0) n += 1;
  if (parseNonNegMetricInput(fields.protein_g) > 0) n += 1;
  if (parseNonNegMetricInput(fields.carbohydrate_g) > 0) n += 1;
  if (parseNonNegMetricInput(fields.calories_kcal) > 0) n += 1;
  return n;
}

export function photoIntakeFromFieldTexts(fields: PhotoIntakeFieldTexts): PhotoIntakeParsedPayload {
  return {
    food_name: fields.food_name.trim(),
    hydration_ml: parseNonNegMetricInput(fields.hydration_ml),
    protein_g: parseNonNegMetricInput(fields.protein_g),
    carbohydrate_g: parseNonNegMetricInput(fields.carbohydrate_g),
    calories_kcal: parseNonNegMetricInput(fields.calories_kcal),
    ai_evaluation: fields.ai_evaluation.trim(),
  };
}

export function getUnitByType(type: ManualType): ConfirmUnit {
  if (type === 'hydration') return 'ml';
  if (type === 'protein') return 'g';
  if (type === 'carbohydrate') return 'g';
  return 'kcal';
}

export function getManualMeta(type: ManualType, waterCupMl?: number | null) {
  if (type === 'hydration') {
    const cup = waterCupMl != null && waterCupMl > 0 ? waterCupMl : 250;
    return {
      label: '水分',
      icon: 'water-drop' as const,
      unitText: 'ml',
      unitUpper: 'ML',
      convertHint: (n: number) => {
        const cups = Math.max(1, Math.round(n / cup));
        const base = `约 ${(n / 1000).toFixed(2)} 升 · 约 ${cups} 杯`;
        if (waterCupMl != null && waterCupMl > 0) {
          return `${base} · 与快捷卡「一杯水」同源`;
        }
        return base;
      },
      limit: 5000,
    };
  }
  if (type === 'protein') {
    return {
      label: '蛋白质',
      icon: 'egg' as const,
      unitText: 'g',
      unitUpper: 'G',
      convertHint: (n: number) => (n >= 1000 ? `约 ${(n / 1000).toFixed(2)} kg` : `${n} 克`),
      limit: 500,
    };
  }
  if (type === 'carbohydrate') {
    return {
      label: '碳水',
      icon: 'rice-bowl' as const,
      unitText: 'g',
      unitUpper: 'G',
      convertHint: (n: number) => (n >= 1000 ? `约 ${(n / 1000).toFixed(2)} kg` : `${n} 克`),
      limit: 800,
    };
  }
  return {
    label: '热量',
    icon: 'local-fire-department' as const,
    unitText: 'kcal',
    unitUpper: 'KCAL',
    convertHint: (n: number) => `${n} 千卡`,
    limit: 5000,
  };
}

export function formatPreviewNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('zh-CN');
}

export function previewPointsImpact(params: {
  type: ManualType;
  before: number;
  after: number;
  target: number;
  settings: HealthMetricPointsSettings | null | undefined;
}): string | null {
  const settings = params.settings;
  if (!settings?.enabled || settings.rewardPoints === 0) return null;
  const target = params.target;
  if (!(target > 0)) return null;
  const beforePct = (params.before / target) * 100;
  const afterPct = (params.after / target) * 100;
  const pts = settings.rewardPoints;
  const thr = settings.thresholdPercent;

  if (params.type === 'calories') {
    const beforeHit = isCaloriesPenaltyEligible(beforePct, settings);
    const afterHit = isCaloriesPenaltyEligible(afterPct, settings);
    if (!beforeHit && afterHit) return `将超 ${thr}% 阈值 · −${pts} 分`;
    if (afterHit) return `已超 ${thr}% 阈值 · 本次不另扣`;
    return `未超 ${thr}% 阈值 · 0 分`;
  }

  const beforeHit = isIntakeMetricRewardEligible(beforePct, settings);
  const afterHit = isIntakeMetricRewardEligible(afterPct, settings);
  if (!beforeHit && afterHit) return `已超 ${thr}% 阈值 · +${pts} 分`;
  if (afterHit) return `已超 ${thr}% 阈值 · 本次不加分`;
  return `未达 ${thr}% 阈值 · 0 分`;
}

export function buildRadialSparks(count: number, color: string): SparkSpec[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const R = 26 + (i % 3) * 10;
    return {
      id: `sp-${i}-${Math.round(a * 1000)}`,
      dx: Math.cos(a) * R,
      dy: Math.sin(a) * R,
      color,
    };
  });
}
