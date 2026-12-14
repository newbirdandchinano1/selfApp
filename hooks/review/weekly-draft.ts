/**
 * 周复盘「素材暂存」规则：非复盘日可草稿写入日常 / 缺陷 / 新想法；
 * 健康 / 任务 / 财务保持自动摘要，周日正式解锁定稿。
 */
import {
  BUILTIN_REVIEW_DIMENSION_IDS,
  type ReviewBuiltinModuleKey,
} from '@/lib/repositories/insights/review-template-defaults';

/** 非复盘日允许草稿积累的维度 */
export const WEEKLY_DRAFT_MODULE_KEYS = ['routine', 'defects', 'ideas'] as const satisfies readonly ReviewBuiltinModuleKey[];

const WEEKLY_DRAFT_DIMENSION_IDS = new Set(
  WEEKLY_DRAFT_MODULE_KEYS.map(key => BUILTIN_REVIEW_DIMENSION_IDS.weekly[key]),
);

/** 自动抓取摘要、非复盘日不鼓励手改的维度 */
export const WEEKLY_AUTO_SUMMARY_MODULE_KEYS = [
  'health',
  'tasks',
  'finance',
] as const satisfies readonly ReviewBuiltinModuleKey[];

export function isWeeklyDraftDimension(dimensionId: string | null | undefined): boolean {
  return !!dimensionId && WEEKLY_DRAFT_DIMENSION_IDS.has(dimensionId);
}

export function isWeeklyAutoSummaryDimension(dimensionId: string | null | undefined): boolean {
  if (!dimensionId) return false;
  return WEEKLY_AUTO_SUMMARY_MODULE_KEYS.some(
    key => dimensionId === BUILTIN_REVIEW_DIMENSION_IDS.weekly[key],
  );
}

/** 非复盘日：草稿维度可写；复盘日：全部可写 */
export function canEditWeeklyDimension(opts: {
  canEditWeekly: boolean;
  dimensionId: string | null | undefined;
}): boolean {
  if (opts.canEditWeekly) return true;
  return isWeeklyDraftDimension(opts.dimensionId);
}
