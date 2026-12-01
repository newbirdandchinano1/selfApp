import type { FoodTextIntakeJson } from '@/hooks/bridges/zhipu-image-parse';

export type TabKey = 'ai' | 'photo' | 'manual';
export type PhotoScanMode = 'food' | 'label';
export type ManualIntakeType = 'hydration' | 'protein' | 'carbohydrate' | 'calories';
export type ManualType = ManualIntakeType;
export type ConfirmUnit = 'ml' | 'g' | 'kcal';

export type RecordIntakeTargets = {
  hydration: number;
  protein: number;
  carbohydrate: number;
  calories: number;
};

export type RecordIntakeRecentManual = {
  id: string;
  type: ManualIntakeType;
  label: string;
  amount: number;
  amountLabel: string;
  timeLabel: string;
};

export type AiIntakeFieldTexts = {
  food_summary: string;
  hydration_ml: string;
  protein_g: string;
  carbohydrate_g: string;
  calories_kcal: string;
  ai_evaluation: string;
};

/** 拍照预解析可编辑字段（设计稿 04；水分由用户补录，识图 API 不返回） */
export type PhotoIntakeFieldTexts = {
  food_name: string;
  hydration_ml: string;
  protein_g: string;
  carbohydrate_g: string;
  calories_kcal: string;
  ai_evaluation: string;
};

export type PhotoIntakeParsedPayload = {
  food_name: string;
  hydration_ml: number;
  protein_g: number;
  carbohydrate_g: number;
  calories_kcal: number;
  ai_evaluation: string;
};

export type RecordIntakeDayTotals = {
  hydration: number;
  protein: number;
  carbohydrate: number;
  calories: number;
};

export type RecordIntakeRecentPhoto = {
  id: string;
  title: string;
  timeLabel: string;
  caloriesLabel: string;
  imageUri: string | null;
};

export type RecordIntakeConfirmPayload =
  /** 无 parsed 时由首页后台请求 AI 解析；有 parsed 时直接落库 */
  | { mode: 'ai'; text: string; parsed?: FoodTextIntakeJson }
  | { mode: 'manual'; amount: number; unit: ConfirmUnit; type: ManualType }
  | {
      mode: 'photo';
      imageBase64: string;
      imageMimeType: string;
      sourceImageUri: string | null;
      /** 选填，与图片一并交给识别模型 */
      photoNote?: string;
      /** 有预解析时直接落库，跳过首页后台再识别 */
      parsed?: PhotoIntakeParsedPayload;
      /** 一图拆多条：逐条确认写入；同源图只挂第一条 */
      parsedItems?: PhotoIntakeParsedPayload[];
    };

export type NutrientTileItem = {
  key: string;
  label: string;
  unit: string;
  value: string;
  accent: string;
  soft: string;
};

export type SparkSpec = { id: string; dx: number; dy: number; color: string };
