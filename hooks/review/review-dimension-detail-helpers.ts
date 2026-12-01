import type { ReviewFieldModel } from '@/lib/review/review-journal-format';
import { parseReviewFieldContent, serializeReviewFieldContent } from '@/lib/review/review-journal-format';

export const AUTO_SAVE_MS = 900;
export const MAX_HISTORY = 50;

export const SCOPE_PAGE_KEY = {
  daily: 'daily-review-dimension-detail',
  weekly: 'weekly-review-dimension-detail',
  monthly: 'monthly-review-dimension-detail',
} as const;

export const SCOPE_FALLBACK_TITLE = {
  daily: '复盘详情',
  weekly: '周复盘详情',
  monthly: '月复盘详情',
} as const;

export type WeeklyJournalMeta = {
  execution_score: number;
  adjust_tasks: boolean;
  adjust_savings: boolean;
  adjust_plans: boolean;
  ai_coaching: string | null;
};

export type ReviewDetailScope = keyof typeof SCOPE_PAGE_KEY;

export const DEFAULT_EDITOR_STATE = {
  blockIndex: 0,
  selection: { start: 0, end: 0 },
} as const;

export function emptyEditorStateByColumn(columnIds: string[]) {
  const out: Record<string, { blockIndex: number; selection: { start: number; end: number } }> = {};
  for (const id of columnIds) out[id] = { ...DEFAULT_EDITOR_STATE };
  return out;
}

export function fieldValuesToModels(fields: Record<string, string>): Record<string, ReviewFieldModel> {
  const out: Record<string, ReviewFieldModel> = {};
  for (const [id, value] of Object.entries(fields)) out[id] = parseReviewFieldContent(value ?? '');
  return out;
}

export function fieldModelsToValues(models: Record<string, ReviewFieldModel>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, model] of Object.entries(models)) out[id] = serializeReviewFieldContent(model);
  return out;
}

export function serializeWeeklyPersistPayload(fields: Record<string, string>, meta: WeeklyJournalMeta): string {
  return JSON.stringify({ fields, meta });
}

export function firstParam(raw: string | string[] | undefined): string {
  return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? '';
}

export function scopePeriodParam(
  scope: ReviewDetailScope,
  params: { ymd?: string | string[]; weekStartYmd?: string | string[]; monthStartYmd?: string | string[] },
): string {
  return scope === 'daily'
    ? firstParam(params.ymd)
    : scope === 'weekly'
      ? firstParam(params.weekStartYmd)
      : firstParam(params.monthStartYmd);
}

export function scopeLabel(scope: ReviewDetailScope): string {
  return scope === 'daily' ? '日复盘' : scope === 'weekly' ? '周复盘' : '月复盘';
}

export function getPeriodCaption(scope: ReviewDetailScope, periodYmd: string, periodLabel: string): string {
  return scope === 'daily' ? periodYmd.replace(/-/g, '.') : periodLabel || periodYmd;
}
