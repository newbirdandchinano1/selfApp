import { buildReviewCoachingExtras } from '@/lib/review/review-ai-context';
import {
  REVIEW_BUILTIN_MODULE_KEYS,
  builtinReviewDimensionId,
  type ReviewBuiltinModuleKey,
} from '@/lib/repositories/insights/review-template-defaults';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import {
  totalFilledLength,
  type ReviewFieldValues,
} from '@/lib/repositories/insights/review-journal-body';
import { generateWeeklyReviewCoachingFromText } from '@/lib/zhipu-image-parse';

const FACT_MODULE_KEYS = new Set<ReviewBuiltinModuleKey>(['health', 'tasks', 'finance', 'life_road']);

function resolveBuiltinKey(scope: ReviewAiScope, dimensionId: string): ReviewBuiltinModuleKey | null {
  for (const key of REVIEW_BUILTIN_MODULE_KEYS) {
    if (dimensionId === builtinReviewDimensionId(scope, key)) return key;
  }
  return null;
}

export type ReviewAiScope = 'daily' | 'weekly' | 'monthly';

export type ReviewAiAnalysisInput = {
  scope: ReviewAiScope;
  periodLabel: string;
  template: ReviewDimensionTemplate[];
  fields: ReviewFieldValues;
  /** 日：当日 ymd；周：周起始；月：月初。用于拼 facts / digest */
  periodYmd?: string;
};

function buildDimensions(input: ReviewAiAnalysisInput) {
  return input.template.map(dim => ({
    title: dim.title,
    columns: dim.columns.map(col => ({
      title: col.title,
      value: input.fields[col.id] ?? '',
    })),
  }));
}

/** 仅走 Agent 云端；失败直接抛错，不做本地模板兜底 */
export async function generateReviewAiAnalysis(input: ReviewAiAnalysisInput): Promise<string> {
  const extras = await buildReviewCoachingExtras({
    scope: input.scope,
    periodYmd: input.periodYmd,
    template: input.template,
  });
  const r = await generateWeeklyReviewCoachingFromText({
    reviewType: input.scope,
    periodLabel: input.periodLabel,
    dimensions: buildDimensions(input),
    metricsText: extras.metricsText,
    relatedDigest: extras.relatedDigest,
    executionScore: extras.executionScore,
  });
  if (r.ok) return r.text;
  throw new Error(r.error || 'AI 分析失败，请检查网络后重试');
}

export function reviewHasEnoughTextForAi(fields: ReviewFieldValues): boolean {
  return totalFilledLength(fields) >= 30;
}

export type ReviewAiGateResult =
  | { ok: true }
  | { ok: false; reason: string };

/** 感想类维度（我的复盘 + 自定义）；事实卡不再挡 AI */
function reflectionDimensions(
  scope: ReviewAiScope,
  template: ReviewDimensionTemplate[],
): ReviewDimensionTemplate[] {
  return template.filter(dim => {
    const key = resolveBuiltinKey(scope, dim.id);
    return !key || !FACT_MODULE_KEYS.has(key);
  });
}

function areReflectionDimensionsFilled(
  scope: ReviewAiScope,
  template: ReviewDimensionTemplate[],
  fields: ReviewFieldValues,
): { ok: boolean; filled: number; total: number } {
  const dims = reflectionDimensions(scope, template);
  const total = dims.length;
  const filled = dims.filter(dim =>
    dim.columns.some(col => (fields[col.id] ?? '').trim().length > 0),
  ).length;
  return { ok: total === 0 || filled >= total, filled, total };
}

/**
 * 日复盘 AI 门禁：感想卡（我的复盘/自定义）写完，且正文约满 30 字。
 * 事实卡（健康/任务/财务/道路）不挡门禁。周/月仍以字数为主。
 */
export function reviewCanRunAiAnalysis(opts: {
  scope: ReviewAiScope;
  template: ReviewDimensionTemplate[];
  fields: ReviewFieldValues;
}): ReviewAiGateResult {
  if (opts.scope === 'daily') {
    const gate = areReflectionDimensionsFilled(opts.scope, opts.template, opts.fields);
    if (!gate.ok) {
      return {
        ok: false,
        reason: `请先写完「我的复盘」等感想栏（${gate.filled}/${gate.total}），再生成 AI 分析`,
      };
    }
  }
  if (!reviewHasEnoughTextForAi(opts.fields)) {
    return { ok: false, reason: '内容偏少，请先写满约 30 字再生成' };
  }
  return { ok: true };
}
