/**
 * 饮食 / 健康摄入 AI（3.D.2）。入口 + 域内提示词/后处理(normalize)；禁止业务层深路径直连。
 */
import * as aiApi from '@/lib/ai-api-client';
import { mapApiError } from './shared';
import type {
  AiFinanceDashboardPayload,
  DailyIntakeTargetsEstimateJson,
  FinanceAnomalyHintItem,
  FinanceAnomalyHintsJson,
  FinanceBudgetSuggestJson,
  FinanceCashFlowEntryKind,
  FinanceCashFlowQuadrant,
  FinanceDailyWrapupJson,
  FinanceDailyWrapupPeriod,
  FinanceMultiItemJson,
  FinanceParseCashFlowEntryJson,
  FinanceParseMultiFromImageJson,
  FinanceParseScheduledExpenseJson,
  FinanceParseTransferJson,
  FinanceSavingsGoalAdjustKind,
  FinanceSavingsGoalAdjustOption,
  FinanceSavingsGoalCoachJson,
  FinanceScheduledRepeatHint,
  FinanceSimulateAdviceJson,
  FinanceSimulateRiskLevel,
  FinanceSuggestCategoryJson,
  FoodAdjustIntakeJson,
  FoodDailyWrapupJson,
  FoodIntakeCommentJson,
  FoodNutritionJson,
  FoodNutritionLabelJson,
  FoodNutritionSplitItem,
  FoodNutritionSplitJson,
  FoodSuggestNextMealDraft,
  FoodSuggestNextMealJson,
  FoodTextIntakeJson,
  FoodWeeklyInsightItem,
  FoodWeeklyInsightsJson,
  FoodWeightCommentJson,
  MemoAiSummaryItem,
  MemoCollectionInsightsJson,
  MemoConvertDraftJson,
  MemoConvertTarget,
  MemoDedupeHintsJson,
  MemoDraftFromImageJson,
  MemoDraftFromTextJson,
  MemoDraftStyle,
  MemoLinkSuggestJson,
  MemoReviewJson,
  MemoRewriteJson,
  MemoRewriteMode,
  MemoSuggestTagsJson,
  MemoSuggestedAction,
} from '@/lib/assistant/ai-types';

const FOOD_NUTRITION_FALLBACK: FoodNutritionJson = {
  is_food: 0,
  non_food_code: 2,
  food_name: '',
  ai_evaluation: '',
  protein_g: 0,
  carbohydrate_g: 0,
  fat_g: 0,
  calories_kcal: 0,
  hydration_ml: 0,
  assumed_weight_g: 0,
  portion_note: '',
  confidence: 'low',
};

const ATWATER_PROTEIN = 4;
const ATWATER_CARB = 4;
const ATWATER_FAT = 9;

/** 阿特沃特：kcal ≈ P×4 + C×4 + F×9（确定性，不交给模型做加减乘） */
export function atwaterCaloriesKcal(protein_g: number, carbohydrate_g: number, fat_g: number): number {
  const p = Math.max(0, Number(protein_g) || 0);
  const c = Math.max(0, Number(carbohydrate_g) || 0);
  const f = Math.max(0, Number(fat_g) || 0);
  return Math.round((p * ATWATER_PROTEIN + c * ATWATER_CARB + f * ATWATER_FAT) * 10) / 10;
}

function parseConfidence(raw: unknown): FoodNutritionJson['confidence'] {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (s === 'high' || s === '高' || s === 'h') return 'high';
  if (s === 'low' || s === '低' || s === 'l') return 'low';
  if (s === 'medium' || s === '中' || s === 'm') return 'medium';
  return undefined;
}

function parsePer100g(raw: unknown): FoodNutritionJson['per_100g'] | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  let protein_g = toNonNegativeFiniteNumber(o.protein_g);
  let carbs_g = toNonNegativeFiniteNumber(o.carbs_g ?? o.carbohydrate_g ?? o.carb_g);
  let fat_g = toNonNegativeFiniteNumber(o.fat_g ?? o.fat);
  let water_g = toNonNegativeFiniteNumber(o.water_g ?? o.water ?? o.moisture_g);
  const sum = protein_g + carbs_g + fat_g + water_g;
  if (sum > 100) {
    const scale = 100 / sum;
    protein_g = Math.round(protein_g * scale * 100) / 100;
    carbs_g = Math.round(carbs_g * scale * 100) / 100;
    fat_g = Math.round(fat_g * scale * 100) / 100;
    water_g = Math.round(water_g * scale * 100) / 100;
  }
  return { protein_g, carbs_g, fat_g, water_g };
}

/**
 * 用 per_100g × assumed_weight_g 确定性算出本份营养；热量走阿特沃特。
 * Agent 已算好时仍可再算一遍做校核。
 */
export function scaleFoodNutritionFromPer100g(input: {
  food_name?: string;
  assumed_weight_g: number;
  per_100g: NonNullable<FoodNutritionJson['per_100g']>;
  hydration_ml?: number;
  portion_note?: string;
  confidence?: FoodNutritionJson['confidence'];
  ai_evaluation?: string;
}): {
  protein_g: number;
  carbohydrate_g: number;
  fat_g: number;
  calories_kcal: number;
  hydration_ml: number;
} {
  const weight = Math.max(0, Number(input.assumed_weight_g) || 0);
  const factor = weight / 100;
  const protein_g = Math.round(input.per_100g.protein_g * factor * 100) / 100;
  const carbohydrate_g = Math.round(input.per_100g.carbs_g * factor * 100) / 100;
  const fat_g = Math.round(input.per_100g.fat_g * factor * 100) / 100;
  return {
    protein_g,
    carbohydrate_g,
    fat_g,
    calories_kcal: atwaterCaloriesKcal(protein_g, carbohydrate_g, fat_g),
    hydration_ml: Math.max(0, Number(input.hydration_ml) || 0),
  };
}

// --- 饮食 ---

export type ParseFoodIntakeFromTextOptions = {
  text: string;
  question?: string;
};

export type ParseFoodIntakeFromTextResult =
  | { ok: true; data: FoodTextIntakeJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function resolveCaloriesKcal(
  raw: Record<string, unknown>,
  protein_g: number,
  carbohydrate_g: number,
  fat_g = 0,
): number {
  // 有脂肪或科学底稿时，优先阿特沃特（不信任模型直接报的热量）
  if (fat_g > 0 || raw.per_100g != null) {
    return atwaterCaloriesKcal(protein_g, carbohydrate_g, fat_g);
  }
  let calories_kcal = toNonNegativeFiniteNumber(raw.calories_kcal ?? raw.calories ?? raw.sodium_mg ?? raw.sodium);
  if (!calories_kcal && (protein_g > 0 || carbohydrate_g > 0)) {
    calories_kcal = atwaterCaloriesKcal(protein_g, carbohydrate_g, 0);
  }
  return calories_kcal;
}

export function normalizeFoodTextIntakePayload(raw: unknown): FoodTextIntakeJson {
  if (typeof raw !== 'object' || raw === null) {
    return {
      food_summary: '',
      hydration_ml: 0,
      protein_g: 0,
      carbohydrate_g: 0,
      calories_kcal: 0,
      ai_evaluation: '',
    };
  }
  const o = raw as Record<string, unknown>;
  const per_100g = parsePer100g(o.per_100g);
  const assumed_weight_g = toNonNegativeFiniteNumber(o.assumed_weight_g ?? o.weight_g);
  if (per_100g && assumed_weight_g > 0) {
    const scaled = scaleFoodNutritionFromPer100g({
      assumed_weight_g,
      per_100g,
      hydration_ml: toNonNegativeFiniteNumber(o.hydration_ml),
    });
    return {
      food_summary:
        typeof o.food_summary === 'string'
          ? o.food_summary.trim()
          : String(o.food_summary ?? o.food_name ?? '').trim(),
      hydration_ml: scaled.hydration_ml,
      protein_g: scaled.protein_g,
      carbohydrate_g: scaled.carbohydrate_g,
      fat_g: scaled.fat_g,
      calories_kcal: scaled.calories_kcal,
      ai_evaluation:
        typeof o.ai_evaluation === 'string' ? o.ai_evaluation.trim() : String(o.ai_evaluation ?? '').trim(),
      assumed_weight_g,
      portion_note: typeof o.portion_note === 'string' ? o.portion_note.trim() : undefined,
      per_100g,
      confidence: parseConfidence(o.confidence),
    };
  }
  const protein_g = toNonNegativeFiniteNumber(o.protein_g);
  const carbohydrate_g = toNonNegativeFiniteNumber(o.carbohydrate_g ?? o.carb_g ?? o.carbs_g);
  const fat_g = toNonNegativeFiniteNumber(o.fat_g);
  return {
    food_summary: typeof o.food_summary === 'string' ? o.food_summary.trim() : String(o.food_summary ?? '').trim(),
    hydration_ml: toNonNegativeFiniteNumber(o.hydration_ml),
    protein_g,
    carbohydrate_g,
    fat_g: fat_g > 0 ? fat_g : undefined,
    calories_kcal: resolveCaloriesKcal(o, protein_g, carbohydrate_g, fat_g),
    ai_evaluation:
      typeof o.ai_evaluation === 'string' ? o.ai_evaluation.trim() : String(o.ai_evaluation ?? '').trim(),
    assumed_weight_g: assumed_weight_g > 0 ? assumed_weight_g : undefined,
    portion_note: typeof o.portion_note === 'string' ? o.portion_note.trim() : undefined,
    per_100g,
    confidence: parseConfidence(o.confidence),
  };
}

/**
 * 科学估算口径：固定假设份量 + 每100g 底稿；热量由服务端阿特沃特算定。
 * （不再强制「一律偏大」，避免与质量守恒/阿特沃特自洽冲突。）
 */
const FOOD_INTAKE_SCIENCE_DIRECTIVE =
  '估算规则：先给出 assumed_weight_g（常规一人份默认克重）与 per_100g（蛋白/碳水/脂肪/水分），遵守质量守恒；炒菜须计入烹调油脂肪；不确定时降低 confidence，勿盲目抬高热量。';

const FOOD_TEXT_INTAKE_DEFAULT_QUESTION =
  `${FOOD_INTAKE_SCIENCE_DIRECTIVE} 请完整分析这段饮食描述并输出科学营养底稿。`;

const FOOD_TEXT_INTAKE_RETRY_QUESTION =
  `${FOOD_INTAKE_SCIENCE_DIRECTIVE} 用户输入的是饮食记录。只要描述的是食物或饮品（含简写如「一碗饭」「一碗冒菜」），必须给出有效 per_100g 与 assumed_weight_g；仅当完全不是食物时才将全部数值设为 0，并在 food_summary 中明确写「非食物」。`;

/**
 * 拼接文字饮食解析的 question：附带科学估算指令。
 */
function buildFoodIntakeQuestion(custom?: string): string {
  const extra = custom?.trim();
  return extra ? `${FOOD_INTAKE_SCIENCE_DIRECTIVE}\n${extra}` : FOOD_TEXT_INTAKE_DEFAULT_QUESTION;
}

/**
 * 拼接识图补充说明：附带科学估算指令。
 */
function buildFoodNutritionSupplementText(userNote?: string): string {
  const note = userNote?.trim();
  return note ? `${FOOD_INTAKE_SCIENCE_DIRECTIVE}\n${note}` : FOOD_INTAKE_SCIENCE_DIRECTIVE;
}

export function foodTextIntakeNutrientSum(data: FoodTextIntakeJson): number {
  return data.hydration_ml + data.protein_g + data.carbohydrate_g + data.calories_kcal;
}

const NON_FOOD_TEXT_INTAKE_MARKERS =
  /非食物|不是食物|并非食物|无法按食物|无法识别为食物|不属于食物|非餐饮|非饮食/i;

const OBVIOUS_NON_FOOD_INPUT =
  /^(跑步|走路|健身|游泳|骑车|骑行|瑜伽|拉伸|开会|上班|加班|睡觉|洗澡|刷牙|洗脸|通勤|地铁|公交|打车|开车|学习|看书|写代码|编程|开会)/;

function isClearlyNonFoodTextIntake(text: string, data: FoodTextIntakeJson): boolean {
  const summaryBlock = `${data.food_summary} ${data.ai_evaluation}`.trim();
  if (NON_FOOD_TEXT_INTAKE_MARKERS.test(summaryBlock)) return true;
  const t = text.trim();
  if (!t) return true;
  return OBVIOUS_NON_FOOD_INPUT.test(t);
}

function fallbackFoodTextIntakeEstimate(text: string, base: FoodTextIntakeJson): FoodTextIntakeJson {
  const t = text.trim();
  const isDrink = /杯|瓶|罐|毫升|ml|水|茶|咖啡|奶|汁|汤|啤酒|可乐|雪碧|饮料|豆浆/.test(t);
  let hydration_ml = 0;
  let protein_g = 0;
  let carbohydrate_g = 0;
  let calories_kcal = 0;

  if (isDrink) {
    hydration_ml = /大杯|特大|500/.test(t) ? 500 : /小杯|迷你|250/.test(t) ? 300 : 400;
    calories_kcal = /牛奶|拿铁|奶茶|果汁|可乐|雪碧|啤酒|酒| latte/i.test(t) ? 250 : /水|清茶|无糖/.test(t) ? 0 : 120;
    protein_g = /牛奶|奶|豆浆|拿铁/.test(t) ? 8 : 0;
    carbohydrate_g = /奶茶|果汁|可乐|雪碧|啤酒|豆浆/.test(t) ? 35 : /牛奶|拿铁/.test(t) ? 14 : 0;
    if (!calories_kcal && (protein_g > 0 || carbohydrate_g > 0)) {
      calories_kcal = Math.round(protein_g * 4 + carbohydrate_g * 4);
    }
  } else if (/饭|米饭|白饭|盖饭|炒饭/.test(t) && !/大碗|两份|双份|火锅|烧烤|冒菜|麻辣烫|汉堡|披萨/.test(t)) {
    protein_g = 8;
    carbohydrate_g = 75;
    calories_kcal = 500;
  } else if (/小菜|水果|苹果|香蕉|一个/.test(t)) {
    protein_g = 3;
    carbohydrate_g = 28;
    calories_kcal = 180;
  } else if (/大碗|两份|双份|汉堡|披萨|火锅|烧烤|冒菜|麻辣烫/.test(t)) {
    protein_g = 35;
    carbohydrate_g = 75;
    calories_kcal = 750;
  } else {
    protein_g = 25;
    carbohydrate_g = 65;
    calories_kcal = 550;
  }

  if (!calories_kcal && (protein_g > 0 || carbohydrate_g > 0)) {
    calories_kcal = Math.round(protein_g * 4 + carbohydrate_g * 4);
  }

  const fallbackNote = '模型未给出可靠数值，已按常见份量作偏大估算；如需更精确可补充做法与份量后重新解析。';
  const ai_evaluation = base.ai_evaluation?.trim()
    ? `${base.ai_evaluation.trim()}（${fallbackNote}）`
    : `根据「${t}」${fallbackNote}`;

  return {
    food_summary: base.food_summary || t,
    hydration_ml: base.hydration_ml > 0 ? base.hydration_ml : hydration_ml,
    protein_g,
    carbohydrate_g,
    calories_kcal,
    ai_evaluation,
  };
}

export type FinalizeFoodTextIntakeResult =
  | { ok: true; data: FoodTextIntakeJson }
  | { ok: false; error: string };

/** 确保文字饮食记录有可落库的摄入量；仅明确非食物时拒绝。 */
export function finalizeFoodTextIntakeForRecord(
  text: string,
  data: FoodTextIntakeJson,
): FinalizeFoodTextIntakeResult {
  if (foodTextIntakeNutrientSum(data) > 0) {
    return { ok: true, data };
  }
  if (isClearlyNonFoodTextIntake(text, data)) {
    return { ok: false, error: '描述似乎不是食物，无法记录摄入。' };
  }
  return { ok: true, data: fallbackFoodTextIntakeEstimate(text, data) };
}

export function normalizeDailyIntakeTargetsPayload(raw: unknown): DailyIntakeTargetsEstimateJson {
  if (typeof raw !== 'object' || raw === null) {
    return { hydration_ml: 0, protein_g: 0, carbohydrate_g: 0, calories_kcal: 0 };
  }
  const o = raw as Record<string, unknown>;
  const protein_g = toNonNegativeFiniteNumber(o.protein_g);
  const carbohydrate_g = toNonNegativeFiniteNumber(o.carbohydrate_g ?? o.carb_g ?? o.carbs_g);
  const rationale =
    typeof o.rationale_zh === 'string' && o.rationale_zh.trim() ? o.rationale_zh.trim() : undefined;
  return {
    hydration_ml: Math.round(toNonNegativeFiniteNumber(o.hydration_ml)),
    protein_g: Math.round(protein_g),
    carbohydrate_g: Math.round(carbohydrate_g),
    calories_kcal: Math.round(resolveCaloriesKcal(o, protein_g, carbohydrate_g)),
    rationale_zh: rationale,
  };
}

export async function parseFoodIntakeFromText(
  options: ParseFoodIntakeFromTextOptions,
): Promise<ParseFoodIntakeFromTextResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '描述为空', attempts: 0 };
  try {
    let attempts = 1;
    const raw = await aiApi.aiFoodIntakeFromText({ text, question: buildFoodIntakeQuestion(options.question) });
    let data = normalizeFoodTextIntakePayload(raw);
    if (foodTextIntakeNutrientSum(data) <= 0) {
      attempts += 1;
      try {
        const retryRaw = await aiApi.aiFoodIntakeFromText({ text, question: FOOD_TEXT_INTAKE_RETRY_QUESTION });
        data = normalizeFoodTextIntakePayload(retryRaw);
      } catch {
        /* 保留首次解析结果，由 finalize 兜底 */
      }
    }
    const finalized = finalizeFoodTextIntakeForRecord(text, data);
    if (!finalized.ok) {
      return { ok: false, error: finalized.error, attempts };
    }
    return { ok: true, data: finalized.data, rawContent: JSON.stringify(finalized.data), attempts };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type EstimateDailyIntakeTargetsFromContextOptions = {
  contextBlock: string;
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type EstimateDailyIntakeTargetsFromContextResult =
  | { ok: true; data: DailyIntakeTargetsEstimateJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function estimateDailyIntakeTargetsFromContext(
  options: EstimateDailyIntakeTargetsFromContextOptions,
): Promise<EstimateDailyIntakeTargetsFromContextResult> {
  const context = options.contextBlock.trim();
  if (!context) return { ok: false, error: '上下文为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFoodDailyTargets({ context_block: context });
    const data = normalizeDailyIntakeTargetsPayload(raw);
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeFoodNutritionOptions = {
  imageBase64: string;
  imageMimeType?: string;
  supplementText?: string;
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type AnalyzeFoodNutritionResult =
  | { ok: true; data: FoodNutritionJson; attempts: number; rawContent: string; repaired: boolean }
  | {
      ok: false;
      error: string;
      attempts: number;
      httpStatus?: number;
      data: FoodNutritionJson;
    };

/** AI 摄入区间字符串分隔符（如 300-500、300~500、300至500） */
const INTAKE_NUMERIC_RANGE_RE = /(\d+(?:\.\d+)?)\s*[-~～—–－至到]\s*(\d+(?:\.\d+)?)/;

/**
 * 解析 AI 返回的摄入量：单值或区间字符串统一按较大端计算（如 `300-500` → `500`）。
 */
export function parseAiIntakeNumericValue(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, v);
  if (typeof v === 'string' && v.trim() !== '') {
    const s = v.trim().replace(/,/g, '');
    const rangeMatch = s.match(INTAKE_NUMERIC_RANGE_RE);
    if (rangeMatch) {
      const low = Number(rangeMatch[1]);
      const high = Number(rangeMatch[2]);
      if (Number.isFinite(low) && Number.isFinite(high)) {
        return Math.max(0, Math.max(low, high));
      }
    }
    const n = Number(s);
    if (Number.isFinite(n)) return Math.max(0, n);
  }
  return 0;
}

function toNonNegativeFiniteNumber(v: unknown): number {
  return parseAiIntakeNumericValue(v);
}

function toIsFoodFlag(v: unknown): 0 | 1 {
  if (v === 1 || v === true) return 1;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (s === '1' || s === 'true' || s === 'yes') return 1;
  }
  return 0;
}

function toNonFoodCode(v: unknown): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : Number(String(v).trim());
  if (!Number.isFinite(n)) return 1;
  return Math.min(99, Math.max(0, Math.round(n)));
}

export function normalizeFoodNutritionPayload(raw: unknown): { data: FoodNutritionJson; repaired: boolean } {
  let repaired = false;
  if (typeof raw !== 'object' || raw === null) {
    return { data: { ...FOOD_NUTRITION_FALLBACK }, repaired: true };
  }
  const o = raw as Record<string, unknown>;
  const is_food = toIsFoodFlag(o.is_food);
  let non_food_code = toNonFoodCode(o.non_food_code);
  let food_name =
    typeof o.food_name === 'string'
      ? o.food_name.trim()
      : o.food_name != null
        ? String(o.food_name).trim()
        : '';
  let ai_evaluation =
    typeof o.ai_evaluation === 'string'
      ? o.ai_evaluation.trim()
      : o.ai_evaluation != null
        ? String(o.ai_evaluation).trim()
        : '';
  const per_100g = parsePer100g(o.per_100g);
  let assumed_weight_g = toNonNegativeFiniteNumber(o.assumed_weight_g ?? o.weight_g);
  const portion_note = typeof o.portion_note === 'string' ? o.portion_note.trim() : '';
  const confidence = parseConfidence(o.confidence);

  let protein_g = toNonNegativeFiniteNumber(o.protein_g);
  let carbohydrate_g = toNonNegativeFiniteNumber(o.carbohydrate_g ?? o.carb_g ?? o.carbs_g);
  let fat_g = toNonNegativeFiniteNumber(o.fat_g);
  if (o.carbohydrate_g === undefined && (o.carb_g !== undefined || o.carbs_g !== undefined)) repaired = true;

  // 有科学底稿时：App 端再算一遍，热量/三大营养素确定性锁定
  if (is_food === 1 && per_100g && assumed_weight_g > 0) {
    const scaled = scaleFoodNutritionFromPer100g({
      assumed_weight_g,
      per_100g,
      hydration_ml: toNonNegativeFiniteNumber(o.hydration_ml ?? o.water_ml),
    });
    protein_g = scaled.protein_g;
    carbohydrate_g = scaled.carbohydrate_g;
    fat_g = scaled.fat_g;
    const calories_kcal = scaled.calories_kcal;
    const hydration_ml = scaled.hydration_ml;
    return {
      data: {
        is_food: 1,
        non_food_code: 0,
        food_name,
        ai_evaluation,
        protein_g,
        carbohydrate_g,
        fat_g,
        calories_kcal,
        hydration_ml,
        assumed_weight_g,
        portion_note: portion_note || undefined,
        per_100g,
        confidence: confidence ?? 'medium',
        portion_source: o.portion_source === 'table' || o.portion_source === 'model' ? o.portion_source : undefined,
        portion_table_id: typeof o.portion_table_id === 'string' ? o.portion_table_id : undefined,
        portion_matched_alias:
          typeof o.portion_matched_alias === 'string' ? o.portion_matched_alias : undefined,
      },
      repaired,
    };
  }

  let calories_kcal = resolveCaloriesKcal(o, protein_g, carbohydrate_g, fat_g);
  if (o.calories_kcal === undefined && (o.sodium_mg !== undefined || o.sodium !== undefined)) repaired = true;
  let hydration_ml = toNonNegativeFiniteNumber(o.hydration_ml ?? o.water_ml);

  if (is_food === 1) {
    if (non_food_code !== 0) repaired = true;
    non_food_code = 0;
  } else {
    if (non_food_code < 1 || non_food_code > 3) {
      non_food_code = non_food_code < 1 ? 1 : 3;
      repaired = true;
    }
    protein_g = 0;
    carbohydrate_g = 0;
    fat_g = 0;
    calories_kcal = 0;
    hydration_ml = 0;
    food_name = '';
    ai_evaluation = '';
    assumed_weight_g = 0;
  }

  return {
    data: {
      is_food,
      non_food_code,
      food_name,
      ai_evaluation,
      protein_g,
      carbohydrate_g,
      fat_g: fat_g > 0 ? fat_g : undefined,
      calories_kcal,
      hydration_ml,
      assumed_weight_g: assumed_weight_g > 0 ? assumed_weight_g : undefined,
      portion_note: portion_note || undefined,
      per_100g,
      confidence,
    },
    repaired,
  };
}

export async function analyzeFoodNutritionFromImage(
  options: AnalyzeFoodNutritionOptions,
): Promise<AnalyzeFoodNutritionResult> {
  const rawB64 = options.imageBase64?.trim() ?? '';
  if (!rawB64) {
    return { ok: false, error: '图片数据为空', attempts: 0, data: { ...FOOD_NUTRITION_FALLBACK } };
  }
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(
    rawB64,
    (options.imageMimeType ?? 'image/jpeg').trim() || 'image/jpeg',
  );
  try {
    const raw = await aiApi.aiFoodNutritionFromImage({
      image_base64,
      image_mime_type,
      supplement_text: buildFoodNutritionSupplementText(options.supplementText),
    });
    const { data, repaired } = normalizeFoodNutritionPayload(raw);
    return {
      ok: true,
      data,
      attempts: 1,
      rawContent: JSON.stringify(raw),
      repaired,
    };
  } catch (e) {
    const err = mapApiError(e);
    return {
      ok: false,
      error: err.error,
      attempts: 1,
      httpStatus: err.httpStatus,
      data: { ...FOOD_NUTRITION_FALLBACK, non_food_code: 2 },
    };
  }
}

// --- 健康 P0：周洞察 / 下一餐 ---

export type AnalyzeFoodWeeklyInsightsOptions = {
  contextBlock: string;
  ruleInsights?: FoodWeeklyInsightItem[];
};

export type AnalyzeFoodWeeklyInsightsResult =
  | { ok: true; data: FoodWeeklyInsightsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodWeeklyInsightsPayload(raw: unknown): FoodWeeklyInsightsJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const insights: FoodWeeklyInsightItem[] = [];
  if (Array.isArray(o.insights)) {
    for (const row of o.insights) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const title = typeof r.title === 'string' ? r.title.trim().slice(0, 40) : '';
      const body = typeof r.body === 'string' ? r.body.trim().slice(0, 160) : '';
      if (!title && !body) continue;
      const metric_hint =
        typeof r.metric_hint === 'string' ? r.metric_hint.trim().toLowerCase().slice(0, 20) : '';
      insights.push({
        title: title || '本周观察',
        body: body || title,
        ...(metric_hint ? { metric_hint } : {}),
      });
      if (insights.length >= 3) break;
    }
  }
  let suggestion = typeof o.suggestion === 'string' ? o.suggestion.trim().slice(0, 160) : '';
  if (!suggestion && Array.isArray(o.suggestions)) {
    suggestion = o.suggestions
      .filter((x): x is string => typeof x === 'string' && !!x.trim())
      .map(x => x.trim())
      .slice(0, 3)
      .join('；')
      .slice(0, 160);
  }
  const tags = Array.isArray(o.tags)
    ? o.tags
        .filter((t): t is string => typeof t === 'string' && !!t.trim())
        .map(t => t.trim().slice(0, 12))
        .slice(0, 6)
    : [];
  let score: number | undefined;
  if (typeof o.score === 'number' && Number.isFinite(o.score)) {
    score = Math.max(0, Math.min(100, Math.round(o.score)));
  }
  if (!insights.length && !suggestion) return null;
  return {
    ...(score != null ? { score } : {}),
    insights,
    suggestion,
    ...(tags.length ? { tags } : {}),
  };
}

export async function analyzeFoodWeeklyInsights(
  options: AnalyzeFoodWeeklyInsightsOptions,
): Promise<AnalyzeFoodWeeklyInsightsResult> {
  const context = options.contextBlock.trim();
  if (!context) return { ok: false, error: '上下文为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFoodWeeklyInsights({
      context_block: context,
      rule_insights: options.ruleInsights?.map(i => ({
        title: i.title,
        body: i.body,
        ...(i.metric_hint ? { metric_hint: i.metric_hint } : {}),
      })),
    });
    const data = normalizeFoodWeeklyInsightsPayload(raw);
    if (!data) return { ok: false, error: '未能生成有效周洞察', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type SuggestFoodNextMealOptions = {
  contextBlock: string;
  quickAdds?: aiApi.FoodQuickAddHint[];
  recipes?: aiApi.FoodRecipeHint[];
};

export type SuggestFoodNextMealResult =
  | { ok: true; data: FoodSuggestNextMealJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodSuggestNextMealPayload(
  raw: unknown,
  allowedQuick: Set<string>,
  allowedRecipes: Set<string>,
): FoodSuggestNextMealJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const tips: string[] = [];
  if (Array.isArray(o.tips)) {
    for (const t of o.tips) {
      if (typeof t !== 'string' || !t.trim()) continue;
      tips.push(t.trim().slice(0, 80));
      if (tips.length >= 5) break;
    }
  }
  const quick_add_keys: string[] = [];
  if (Array.isArray(o.quick_add_keys)) {
    for (const k of o.quick_add_keys) {
      if (typeof k !== 'string') continue;
      const key = k.trim();
      if (!key || !allowedQuick.has(key) || quick_add_keys.includes(key)) continue;
      quick_add_keys.push(key);
      if (quick_add_keys.length >= 5) break;
    }
  }
  const recipe_ids: string[] = [];
  if (Array.isArray(o.recipe_ids)) {
    for (const id of o.recipe_ids) {
      if (typeof id !== 'string') continue;
      const rid = id.trim();
      if (!rid || !allowedRecipes.has(rid) || recipe_ids.includes(rid)) continue;
      recipe_ids.push(rid);
      if (recipe_ids.length >= 5) break;
    }
  }
  let draft_intake: FoodSuggestNextMealDraft | null = null;
  const draftRaw = o.draft_intake;
  if (draftRaw && typeof draftRaw === 'object' && !Array.isArray(draftRaw)) {
    const d = draftRaw as Record<string, unknown>;
    const food_summary =
      typeof d.food_summary === 'string'
        ? d.food_summary.trim().slice(0, 80)
        : typeof d.food_name === 'string'
          ? d.food_name.trim().slice(0, 80)
          : '';
    const protein_g = toNonNegativeFiniteNumber(d.protein_g);
    const carbohydrate_g = toNonNegativeFiniteNumber(d.carbohydrate_g ?? d.carb_g ?? d.carbs_g);
    const calories_kcal = resolveCaloriesKcal(d, protein_g, carbohydrate_g);
    const hydration_ml = toNonNegativeFiniteNumber(d.hydration_ml);
    const ai_evaluation =
      typeof d.ai_evaluation === 'string' ? d.ai_evaluation.trim().slice(0, 400) : '';
    if (food_summary || protein_g || carbohydrate_g || calories_kcal || hydration_ml) {
      draft_intake = {
        food_summary: food_summary || '建议加餐',
        hydration_ml,
        protein_g,
        carbohydrate_g,
        calories_kcal,
        ai_evaluation,
      };
    }
  }
  if (!tips.length && !quick_add_keys.length && !recipe_ids.length && !draft_intake) return null;
  return { tips, quick_add_keys, recipe_ids, draft_intake };
}

export async function suggestFoodNextMeal(
  options: SuggestFoodNextMealOptions,
): Promise<SuggestFoodNextMealResult> {
  const context = options.contextBlock.trim();
  if (!context) return { ok: false, error: '上下文为空', attempts: 0 };
  const quickAdds = options.quickAdds ?? [];
  const recipes = options.recipes ?? [];
  try {
    const raw = await aiApi.aiFoodSuggestNextMeal({
      context_block: context,
      quick_adds: quickAdds.length ? quickAdds : undefined,
      recipes: recipes.length ? recipes : undefined,
    });
    const data = normalizeFoodSuggestNextMealPayload(
      raw,
      new Set(quickAdds.map(q => q.key).filter(Boolean)),
      new Set(recipes.map(r => r.id).filter(Boolean)),
    );
    if (!data) return { ok: false, error: '未能生成有效下一餐建议', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeFoodNutritionSplitOptions = {
  imageBase64: string;
  imageMimeType?: string;
  supplementText?: string;
  dishCountHint?: number;
};

export type AnalyzeFoodNutritionSplitResult =
  | { ok: true; data: FoodNutritionSplitJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodNutritionSplitPayload(raw: unknown): FoodNutritionSplitJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const is_food = toIsFoodFlag(o.is_food) as 0 | 1;
  let non_food_code = toNonFoodCode(o.non_food_code);
  const items: FoodNutritionSplitItem[] = [];
  if (is_food === 1) {
    non_food_code = 0;
    const list = Array.isArray(o.items) ? o.items : [];
    for (const row of list) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      const r = row as Record<string, unknown>;
      const food_name =
        typeof r.food_name === 'string'
          ? r.food_name.trim().slice(0, 40)
          : typeof r.food_summary === 'string'
            ? r.food_summary.trim().slice(0, 40)
            : '';
      const per_100g = parsePer100g(r.per_100g);
      const assumed_weight_g = toNonNegativeFiniteNumber(r.assumed_weight_g ?? r.weight_g);
      let protein_g = toNonNegativeFiniteNumber(r.protein_g);
      let carbohydrate_g = toNonNegativeFiniteNumber(r.carbohydrate_g ?? r.carb_g ?? r.carbs_g);
      let fat_g = toNonNegativeFiniteNumber(r.fat_g);
      let calories_kcal = resolveCaloriesKcal(r, protein_g, carbohydrate_g, fat_g);
      let hydration_ml = toNonNegativeFiniteNumber(r.hydration_ml ?? r.water_ml);
      if (per_100g && assumed_weight_g > 0) {
        const scaled = scaleFoodNutritionFromPer100g({
          assumed_weight_g,
          per_100g,
          hydration_ml,
        });
        protein_g = scaled.protein_g;
        carbohydrate_g = scaled.carbohydrate_g;
        fat_g = scaled.fat_g;
        calories_kcal = scaled.calories_kcal;
        hydration_ml = scaled.hydration_ml;
      }
      const ai_evaluation =
        typeof r.ai_evaluation === 'string' ? r.ai_evaluation.trim().slice(0, 400) : '';
      if (!food_name && protein_g + carbohydrate_g + calories_kcal + hydration_ml <= 0) continue;
      items.push({
        food_name: food_name || '食物',
        protein_g,
        carbohydrate_g,
        calories_kcal,
        hydration_ml,
        ai_evaluation,
        fat_g: fat_g > 0 ? fat_g : undefined,
        assumed_weight_g: assumed_weight_g > 0 ? assumed_weight_g : undefined,
        portion_note: typeof r.portion_note === 'string' ? r.portion_note.trim() : undefined,
        per_100g,
        confidence: parseConfidence(r.confidence),
      });
      if (items.length >= 8) break;
    }
    if (!items.length) return null;
  } else if (non_food_code < 1 || non_food_code > 3) {
    non_food_code = non_food_code < 1 ? 1 : 3;
  }
  return { is_food, non_food_code, items };
}

export async function analyzeFoodNutritionFromImageSplit(
  options: AnalyzeFoodNutritionSplitOptions,
): Promise<AnalyzeFoodNutritionSplitResult> {
  const rawB64 = options.imageBase64?.trim() ?? '';
  if (!rawB64) return { ok: false, error: '图片数据为空', attempts: 0 };
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(
    rawB64,
    (options.imageMimeType ?? 'image/jpeg').trim() || 'image/jpeg',
  );
  try {
    const raw = await aiApi.aiFoodNutritionFromImageSplit({
      image_base64,
      image_mime_type,
      supplement_text: buildFoodNutritionSupplementText(options.supplementText),
      ...(options.dishCountHint != null && options.dishCountHint >= 1 && options.dishCountHint <= 8
        ? { dish_count_hint: Math.round(options.dishCountHint) }
        : {}),
    });
    const data = normalizeFoodNutritionSplitPayload(raw);
    if (!data) return { ok: false, error: '未能拆出有效菜品', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AdjustFoodIntakeOptions = {
  title?: string;
  hydrationMl: number;
  proteinG: number;
  carbohydrateG: number;
  caloriesKcal: number;
  aiComment?: string;
  adjustmentText: string;
};

export type AdjustFoodIntakeResult =
  | { ok: true; data: FoodAdjustIntakeJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodAdjustIntakePayload(raw: unknown): FoodAdjustIntakeJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const food_summary =
    typeof o.food_summary === 'string'
      ? o.food_summary.trim().slice(0, 80)
      : typeof o.food_name === 'string'
        ? o.food_name.trim().slice(0, 80)
        : '';
  const protein_g = toNonNegativeFiniteNumber(o.protein_g);
  const carbohydrate_g = toNonNegativeFiniteNumber(o.carbohydrate_g ?? o.carb_g ?? o.carbs_g);
  const calories_kcal = resolveCaloriesKcal(o, protein_g, carbohydrate_g);
  const hydration_ml = toNonNegativeFiniteNumber(o.hydration_ml);
  const ai_evaluation =
    typeof o.ai_evaluation === 'string'
      ? o.ai_evaluation.trim().slice(0, 400)
      : typeof o.ai_comment === 'string'
        ? o.ai_comment.trim().slice(0, 400)
        : '';
  if (!food_summary && protein_g + carbohydrate_g + calories_kcal + hydration_ml <= 0) return null;
  return {
    food_summary: food_summary || '修正后的摄入',
    hydration_ml,
    protein_g,
    carbohydrate_g,
    calories_kcal,
    ai_evaluation,
  };
}

export async function adjustFoodIntake(
  options: AdjustFoodIntakeOptions,
): Promise<AdjustFoodIntakeResult> {
  const adjustment = options.adjustmentText.trim();
  if (!adjustment) return { ok: false, error: '请填写修正说明', attempts: 0 };
  try {
    const raw = await aiApi.aiFoodAdjustIntake({
      title: options.title?.trim() || undefined,
      hydration_ml: Math.max(0, Number(options.hydrationMl) || 0),
      protein_g: Math.max(0, Number(options.proteinG) || 0),
      carbohydrate_g: Math.max(0, Number(options.carbohydrateG) || 0),
      calories_kcal: Math.max(0, Number(options.caloriesKcal) || 0),
      ai_comment: options.aiComment?.trim() || undefined,
      adjustment_text: adjustment,
    });
    const data = normalizeFoodAdjustIntakePayload(raw);
    if (!data) return { ok: false, error: '未能生成有效修正结果', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeFoodDailyWrapupOptions = {
  contextBlock: string;
};

export type AnalyzeFoodDailyWrapupResult =
  | { ok: true; data: FoodDailyWrapupJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodDailyWrapupPayload(raw: unknown): FoodDailyWrapupJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const title =
    typeof o.title === 'string' && o.title.trim()
      ? o.title.trim().slice(0, 28)
      : '今日小结';
  const body =
    typeof o.body === 'string'
      ? o.body.trim().slice(0, 120)
      : typeof o.text === 'string'
        ? o.text.trim().slice(0, 120)
        : '';
  if (!body) return null;
  return { title, body };
}

export async function analyzeFoodDailyWrapup(
  options: AnalyzeFoodDailyWrapupOptions,
): Promise<AnalyzeFoodDailyWrapupResult> {
  const context = options.contextBlock.trim();
  if (!context) return { ok: false, error: '上下文为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFoodDailyWrapup({ context_block: context });
    const data = normalizeFoodDailyWrapupPayload(raw);
    if (!data) return { ok: false, error: '未能生成有效收口文案', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeFoodWeightCommentOptions = {
  contextBlock: string;
};

export type AnalyzeFoodWeightCommentResult =
  | { ok: true; data: FoodWeightCommentJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodWeightCommentPayload(raw: unknown): FoodWeightCommentJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const comment =
    typeof o.comment === 'string'
      ? o.comment.trim().slice(0, 160)
      : typeof o.body === 'string'
        ? o.body.trim().slice(0, 160)
        : '';
  if (!comment) return null;
  const caution =
    typeof o.caution === 'string' && o.caution.trim()
      ? o.caution.trim().slice(0, 80)
      : typeof o.note === 'string' && o.note.trim()
        ? o.note.trim().slice(0, 80)
        : undefined;
  return caution ? { comment, caution } : { comment };
}

export async function analyzeFoodWeightComment(
  options: AnalyzeFoodWeightCommentOptions,
): Promise<AnalyzeFoodWeightCommentResult> {
  const context = options.contextBlock.trim();
  if (!context) return { ok: false, error: '上下文为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFoodWeightComment({ context_block: context });
    const data = normalizeFoodWeightCommentPayload(raw);
    if (!data) return { ok: false, error: '未能生成有效体重短评', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeFoodNutritionFromLabelImageOptions = {
  imageBase64: string;
  imageMimeType?: string;
  supplementText?: string;
};

export type AnalyzeFoodNutritionFromLabelImageResult =
  | { ok: true; data: FoodNutritionLabelJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodNutritionLabelPayload(raw: unknown): FoodNutritionLabelJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const isLabelRaw = o.is_label ?? o.is_food;
  const is_label: 0 | 1 =
    isLabelRaw === 1 || isLabelRaw === true || isLabelRaw === '1' ? 1 : 0;
  const non_label_code = Math.max(
    0,
    Math.min(3, Math.round(toNonNegativeFiniteNumber(o.non_label_code ?? o.non_food_code))),
  );
  const product_name =
    typeof o.product_name === 'string'
      ? o.product_name.trim().slice(0, 60)
      : typeof o.food_name === 'string'
        ? o.food_name.trim().slice(0, 60)
        : '';
  const basisRaw = typeof o.basis === 'string' ? o.basis.trim().toLowerCase() : '';
  const basis: 'per_100g' | 'per_serving' =
    basisRaw.includes('serving') || basisRaw.includes('份') ? 'per_serving' : 'per_100g';
  const serving_size_g = toNonNegativeFiniteNumber(o.serving_size_g ?? o.serving_g);
  const protein_g = toNonNegativeFiniteNumber(o.protein_g);
  const carbohydrate_g = toNonNegativeFiniteNumber(o.carbohydrate_g ?? o.carb_g ?? o.carbs_g);
  const calories_kcal = toNonNegativeFiniteNumber(o.calories_kcal ?? o.calories);
  const hydration_ml = toNonNegativeFiniteNumber(o.hydration_ml ?? o.water_ml);
  const ai_evaluation =
    typeof o.ai_evaluation === 'string' ? o.ai_evaluation.trim().slice(0, 400) : '';
  if (is_label === 1 && protein_g + carbohydrate_g + calories_kcal <= 0 && !product_name) {
    return null;
  }
  return {
    is_label,
    non_label_code: is_label === 1 ? 0 : non_label_code || 1,
    product_name: is_label === 1 ? product_name : '',
    basis,
    serving_size_g: is_label === 1 ? serving_size_g : 0,
    protein_g: is_label === 1 ? protein_g : 0,
    carbohydrate_g: is_label === 1 ? carbohydrate_g : 0,
    calories_kcal: is_label === 1 ? calories_kcal : 0,
    hydration_ml: is_label === 1 ? hydration_ml : 0,
    ai_evaluation: is_label === 1 ? ai_evaluation : '',
  };
}

/** 按份数 / 克数把标签基准值换算成实际摄入四项 */
export function scaleFoodNutritionLabel(
  label: FoodNutritionLabelJson,
  opts: { servings?: number; grams?: number },
): {
  food_name: string;
  hydration_ml: number;
  protein_g: number;
  carbohydrate_g: number;
  calories_kcal: number;
  ai_evaluation: string;
} {
  const servings = Math.max(0, Number(opts.servings) || 0);
  const grams = Math.max(0, Number(opts.grams) || 0);
  let factor = 1;
  if (label.basis === 'per_serving') {
    factor = servings > 0 ? servings : 1;
  } else if (grams > 0) {
    factor = grams / 100;
  } else if (label.serving_size_g > 0 && servings > 0) {
    factor = (servings * label.serving_size_g) / 100;
  } else {
    factor = servings > 0 ? servings : 1;
  }
  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    food_name: label.product_name.trim() || '包装食品',
    hydration_ml: Math.round(label.hydration_ml * factor),
    protein_g: round1(label.protein_g * factor),
    carbohydrate_g: round1(label.carbohydrate_g * factor),
    calories_kcal: Math.round(label.calories_kcal * factor),
    ai_evaluation: label.ai_evaluation,
  };
}

export async function analyzeFoodNutritionFromLabelImage(
  options: AnalyzeFoodNutritionFromLabelImageOptions,
): Promise<AnalyzeFoodNutritionFromLabelImageResult> {
  const imageBase64 = options.imageBase64.trim();
  if (!imageBase64) return { ok: false, error: '图片为空', attempts: 0 };
  try {
    const raw = await aiApi.aiFoodNutritionFromLabelImage({
      image_base64: imageBase64,
      image_mime_type: options.imageMimeType,
      ...(options.supplementText?.trim()
        ? { supplement_text: options.supplementText.trim() }
        : {}),
    });
    const data = normalizeFoodNutritionLabelPayload(raw);
    if (!data) return { ok: false, error: '未能识别营养标签', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeFoodIntakeCommentOptions = {
  title?: string;
  hydrationMl: number;
  proteinG: number;
  carbohydrateG: number;
  caloriesKcal: number;
  gapHint?: string;
};

export type AnalyzeFoodIntakeCommentResult =
  | { ok: true; data: FoodIntakeCommentJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeFoodIntakeCommentPayload(raw: unknown): FoodIntakeCommentJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const ai_evaluation =
    typeof o.ai_evaluation === 'string'
      ? o.ai_evaluation.trim().slice(0, 400)
      : typeof o.comment === 'string'
        ? o.comment.trim().slice(0, 400)
        : '';
  if (!ai_evaluation) return null;
  return { ai_evaluation };
}

export async function analyzeFoodIntakeComment(
  options: AnalyzeFoodIntakeCommentOptions,
): Promise<AnalyzeFoodIntakeCommentResult> {
  try {
    const raw = await aiApi.aiFoodIntakeComment({
      title: options.title?.trim() || undefined,
      hydration_ml: Math.max(0, Number(options.hydrationMl) || 0),
      protein_g: Math.max(0, Number(options.proteinG) || 0),
      carbohydrate_g: Math.max(0, Number(options.carbohydrateG) || 0),
      calories_kcal: Math.max(0, Number(options.caloriesKcal) || 0),
      gap_hint: options.gapHint?.trim() || undefined,
    });
    const data = normalizeFoodIntakeCommentPayload(raw);
    if (!data) return { ok: false, error: '未能生成点评', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

/** 快捷卡 AI 填入：复用文字记饮食，映射为 name + 四项 */
export type ParseQuickAddFromTextResult =
  | {
      ok: true;
      data: {
        name: string;
        hydration_ml: number;
        protein_g: number;
        carbohydrate_g: number;
        calories_kcal: number;
      };
      rawContent: string;
      attempts: number;
    }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function parseQuickAddFromText(text: string): Promise<ParseQuickAddFromTextResult> {
  const r = await parseFoodIntakeFromText({ text });
  if (!r.ok) {
    return {
      ok: false,
      error: r.error,
      attempts: r.attempts,
      httpStatus: r.httpStatus,
      details: r.details,
    };
  }
  const name = (r.data.food_summary || text).trim().slice(0, 24) || '快捷卡';
  return {
    ok: true,
    data: {
      name,
      hydration_ml: r.data.hydration_ml,
      protein_g: r.data.protein_g,
      carbohydrate_g: r.data.carbohydrate_g,
      calories_kcal: r.data.calories_kcal,
    },
    rawContent: r.rawContent,
    attempts: r.attempts,
  };
}
