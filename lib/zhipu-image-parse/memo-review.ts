/**
 * 备忘录 / 复盘 AI（3.D.2）。入口 + 域内提示词/后处理(normalize)；禁止业务层深路径直连。
 */
import * as aiApi from '@/lib/ai-api-client';
import { extractBillHappenedAtFromAiJson } from '@/lib/finance/finance-bill-happened-at';
import { mapApiError } from './shared';
import type {
  DailyIntakeTargetsEstimateJson,
  FinanceAnomalyHintItem,
  FinanceAnomalyHintsJson,
  FinanceBudgetSuggestJson,
  FinanceDailyWrapupJson,
  FinanceDailyWrapupPeriod,
  FinanceMultiItemJson,
  FinanceParseMultiFromImageJson,
  FinanceParseScheduledExpenseJson,
  FinanceParseTransferJson,
  FinanceSavingsGoalAdjustKind,
  FinanceSavingsGoalAdjustOption,
  FinanceSavingsGoalCoachJson,
  FinanceScheduledRepeatHint,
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

export type AnalyzeMemoReviewFromTextOptions = {
  memoContextText: string;
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type AnalyzeMemoReviewFromTextResult =
  | {
      ok: true;
      evaluation: string;
      suggestions: string;
      bullets?: string[];
      suggested_action?: MemoSuggestedAction;
      draft_title?: string;
      rawContent: string;
      attempts: number;
    }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export type MemoReviewJsonNormalizeMode = 'memo' | 'full';

function pickMemoSuggestedAction(raw: unknown): MemoSuggestedAction | undefined {
  if (typeof raw !== 'string') return undefined;
  const v = raw.trim().toLowerCase();
  if (v === 'todo' || v === 'project' || v === 'keep' || v === 'archive') return v;
  return undefined;
}

function normalizeMemoReviewPayload(data: MemoReviewJson): Omit<
  Extract<AnalyzeMemoReviewFromTextResult, { ok: true }>,
  'ok' | 'rawContent' | 'attempts'
> {
  const bullets = (data.bullets ?? [])
    .filter((t): t is string => typeof t === 'string' && !!t.trim())
    .map(t => t.trim().slice(0, 80))
    .slice(0, 6);
  const draft =
    typeof data.draft_title === 'string' && data.draft_title.trim()
      ? data.draft_title.trim().slice(0, 50)
      : undefined;
  const action = pickMemoSuggestedAction(data.suggested_action);
  return {
    evaluation: data.evaluation,
    suggestions: data.suggestions,
    ...(bullets.length ? { bullets } : {}),
    ...(action ? { suggested_action: action } : {}),
    ...(draft ? { draft_title: draft } : {}),
  };
}

export async function analyzeMemoReviewFromText(
  options: AnalyzeMemoReviewFromTextOptions,
): Promise<AnalyzeMemoReviewFromTextResult> {
  const text = options.memoContextText.trim();
  if (!text) return { ok: false, error: '备忘内容为空', attempts: 0 };
  try {
    const data = await aiApi.aiMemoReview({ memo_context_text: text });
    return {
      ok: true,
      ...normalizeMemoReviewPayload(data),
      rawContent: JSON.stringify(data),
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeMemoConvertDraftOptions = {
  memoContextText: string;
  target?: MemoConvertTarget;
  aiSummary?: string;
};

export type AnalyzeMemoConvertDraftResult =
  | { ok: true; data: MemoConvertDraftJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeMemoConvertDraft(
  options: AnalyzeMemoConvertDraftOptions,
): Promise<AnalyzeMemoConvertDraftResult> {
  const text = options.memoContextText.trim();
  if (!text) return { ok: false, error: '备忘内容为空', attempts: 0 };
  try {
    const data = await aiApi.aiMemoConvertDraft({
      memo_context_text: text,
      target: options.target,
      ai_summary: options.aiSummary?.trim() || undefined,
    });
    return { ok: true, data, rawContent: JSON.stringify(data), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeMemoSuggestTagsOptions = {
  memoContextText: string;
  tags: { id: string; name: string }[];
  tagIds?: string[];
};

export type AnalyzeMemoSuggestTagsResult =
  | { ok: true; data: MemoSuggestTagsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeMemoSuggestTags(
  options: AnalyzeMemoSuggestTagsOptions,
): Promise<AnalyzeMemoSuggestTagsResult> {
  const text = options.memoContextText.trim();
  if (!text) return { ok: false, error: '备忘内容为空', attempts: 0 };
  try {
    const data = await aiApi.aiMemoSuggestTags({
      memo_context_text: text,
      tags: options.tags,
      tag_ids: options.tagIds,
    });
    const allowed = new Set(options.tags.map(t => t.id));
    const tag_ids = (data.tag_ids ?? []).filter(id => typeof id === 'string' && allowed.has(id));
    const new_tag_names = (data.new_tag_names ?? [])
      .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
      .map(n => n.trim().slice(0, 20))
      .slice(0, 5);
    return {
      ok: true,
      data: { tag_ids, new_tag_names },
      rawContent: JSON.stringify(data),
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeMemoDraftFromTextOptions = {
  text: string;
  style?: MemoDraftStyle;
};

export type AnalyzeMemoDraftFromTextResult =
  | { ok: true; data: MemoDraftFromTextJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeMemoDraftFromText(
  options: AnalyzeMemoDraftFromTextOptions,
): Promise<AnalyzeMemoDraftFromTextResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '输入为空', attempts: 0 };
  try {
    const data = await aiApi.aiMemoDraftFromText({
      text,
      style: options.style,
    });
    const title = typeof data.title === 'string' ? data.title.trim().slice(0, 80) : '';
    const body_plain = typeof data.body_plain === 'string' ? data.body_plain.trim().slice(0, 4000) : '';
    if (!title && !body_plain) {
      return { ok: false, error: '未能生成有效备忘草稿', attempts: 1, details: data };
    }
    const tag_name_hints = (data.tag_name_hints ?? [])
      .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
      .map(n => n.trim().slice(0, 20))
      .slice(0, 5);
    return {
      ok: true,
      data: { title: title || '未命名备忘', body_plain, tag_name_hints },
      rawContent: JSON.stringify(data),
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeMemoDraftFromImageOptions = {
  imageBase64: string;
  imageMimeType?: string;
  supplementText?: string;
};

export type AnalyzeMemoDraftFromImageResult =
  | { ok: true; data: MemoDraftFromImageJson; rawContent: string; attempts: number }
  | {
      ok: false;
      error: string;
      attempts: number;
      notMemo?: boolean;
      httpStatus?: number;
      details?: unknown;
    };

export async function analyzeMemoDraftFromImage(
  options: AnalyzeMemoDraftFromImageOptions,
): Promise<AnalyzeMemoDraftFromImageResult> {
  const rawB64 = options.imageBase64?.trim() ?? '';
  if (!rawB64) return { ok: false, error: '图片数据为空', attempts: 0 };
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(
    rawB64,
    (options.imageMimeType ?? 'image/jpeg').trim() || 'image/jpeg',
  );
  if (!image_base64) return { ok: false, error: '无法解析图片数据', attempts: 0 };
  try {
    const data = await aiApi.aiMemoDraftFromImage({
      image_base64,
      image_mime_type,
      supplement_text: options.supplementText?.trim() || undefined,
    });
    const title = typeof data.title === 'string' ? data.title.trim().slice(0, 80) : '';
    const body_plain = typeof data.body_plain === 'string' ? data.body_plain.trim().slice(0, 4000) : '';
    const confidence =
      typeof data.confidence === 'number' && Number.isFinite(data.confidence)
        ? Math.min(1, Math.max(0, data.confidence))
        : 0;
    if (!title && !body_plain) {
      return {
        ok: false,
        error: data.reject_reason?.trim() || '未能识别为备忘内容',
        notMemo: true,
        attempts: 1,
        details: data,
      };
    }
    return {
      ok: true,
      data: {
        title: title || '图片备忘',
        body_plain,
        confidence,
        ...(data.reject_reason ? { reject_reason: data.reject_reason } : {}),
      },
      rawContent: JSON.stringify(data),
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    const notMemo = /不像备忘|不是备忘|未能识别为备忘/.test(err.error);
    return {
      ok: false,
      error: err.error,
      attempts: 1,
      httpStatus: err.httpStatus,
      details: err.details,
      ...(notMemo ? { notMemo: true } : {}),
    };
  }
}

export type AnalyzeMemoRewriteOptions = {
  memoContextText: string;
  mode?: MemoRewriteMode;
};

export type AnalyzeMemoRewriteResult =
  | { ok: true; data: MemoRewriteJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeMemoRewrite(
  options: AnalyzeMemoRewriteOptions,
): Promise<AnalyzeMemoRewriteResult> {
  const text = options.memoContextText.trim();
  if (!text) return { ok: false, error: '备忘内容为空', attempts: 0 };
  try {
    const data = await aiApi.aiMemoRewrite({
      memo_context_text: text,
      mode: options.mode,
    });
    const body_plain = typeof data.body_plain === 'string' ? data.body_plain.trim().slice(0, 4000) : '';
    if (!body_plain) {
      return { ok: false, error: '未能生成有效改写', attempts: 1, details: data };
    }
    const title =
      typeof data.title === 'string' && data.title.trim() ? data.title.trim().slice(0, 80) : undefined;
    const change_summary =
      typeof data.change_summary === 'string' ? data.change_summary.trim().slice(0, 80) : '';
    return {
      ok: true,
      data: { ...(title ? { title } : {}), body_plain, change_summary },
      rawContent: JSON.stringify(data),
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeMemoDedupeHintsOptions = {
  memoContextText: string;
  currentMemoId: string;
  candidates: MemoAiSummaryItem[];
};

export type AnalyzeMemoDedupeHintsResult =
  | { ok: true; data: MemoDedupeHintsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeMemoDedupeHints(
  options: AnalyzeMemoDedupeHintsOptions,
): Promise<AnalyzeMemoDedupeHintsResult> {
  const text = options.memoContextText.trim();
  if (!text) return { ok: false, error: '备忘内容为空', attempts: 0 };
  const allowed = new Set(options.candidates.map(c => c.id).filter(Boolean));
  try {
    const data = await aiApi.aiMemoDedupeHints({
      memo_context_text: text,
      current_memo_id: options.currentMemoId,
      candidates: options.candidates,
    });
    const similar = (data.similar ?? [])
      .filter(
        s =>
          s &&
          typeof s.memo_id === 'string' &&
          allowed.has(s.memo_id) &&
          s.memo_id !== options.currentMemoId,
      )
      .map(s => ({
        memo_id: s.memo_id,
        score: typeof s.score === 'number' && Number.isFinite(s.score) ? Math.min(1, Math.max(0, s.score)) : 0,
        reason: typeof s.reason === 'string' ? s.reason.trim().slice(0, 80) : '',
      }))
      .slice(0, 8);
    return { ok: true, data: { similar }, rawContent: JSON.stringify(data), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeMemoCollectionInsightsOptions = {
  periodLabel?: string;
  memos: MemoAiSummaryItem[];
};

export type AnalyzeMemoCollectionInsightsResult =
  | { ok: true; data: MemoCollectionInsightsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeMemoCollectionInsights(
  options: AnalyzeMemoCollectionInsightsOptions,
): Promise<AnalyzeMemoCollectionInsightsResult> {
  if (!options.memos.length) return { ok: false, error: '备忘列表为空', attempts: 0 };
  const allowed = new Set(options.memos.map(m => m.id).filter(Boolean));
  try {
    const data = await aiApi.aiMemoCollectionInsights({
      period_label: options.periodLabel,
      memos: options.memos,
    });
    const themes = (data.themes ?? []).filter((t): t is string => typeof t === 'string' && !!t.trim()).slice(0, 6);
    const open_loops = (data.open_loops ?? [])
      .filter((t): t is string => typeof t === 'string' && !!t.trim())
      .slice(0, 8);
    const tips = (data.tips ?? []).filter((t): t is string => typeof t === 'string' && !!t.trim()).slice(0, 6);
    const memo_ids = (data.memo_ids ?? []).filter((id): id is string => typeof id === 'string' && allowed.has(id));
    return {
      ok: true,
      data: { themes, open_loops, tips, memo_ids },
      rawContent: JSON.stringify(data),
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeMemoLinkSuggestOptions = {
  memoContextText: string;
  projects: { id: string; name: string }[];
  todos: { id: string; title: string }[];
};

export type AnalyzeMemoLinkSuggestResult =
  | { ok: true; data: MemoLinkSuggestJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function analyzeMemoLinkSuggest(
  options: AnalyzeMemoLinkSuggestOptions,
): Promise<AnalyzeMemoLinkSuggestResult> {
  const text = options.memoContextText.trim();
  if (!text) return { ok: false, error: '备忘内容为空', attempts: 0 };
  if (!options.projects.length && !options.todos.length) {
    return { ok: false, error: '没有可关联的项目或待办', attempts: 0 };
  }
  const allowedProjects = new Set(options.projects.map(p => p.id).filter(Boolean));
  const allowedTodos = new Set(options.todos.map(t => t.id).filter(Boolean));
  try {
    const data = await aiApi.aiMemoLinkSuggest({
      memo_context_text: text,
      projects: options.projects,
      todos: options.todos,
    });
    const project_ids = (data.project_ids ?? []).filter(
      (id): id is string => typeof id === 'string' && allowedProjects.has(id),
    );
    const task_ids = (data.task_ids ?? []).filter(
      (id): id is string => typeof id === 'string' && allowedTodos.has(id),
    );
    const reasons: Record<string, string> = {};
    const rawReasons = data.reasons && typeof data.reasons === 'object' ? data.reasons : {};
    for (const [k, v] of Object.entries(rawReasons)) {
      if ((project_ids.includes(k) || task_ids.includes(k)) && typeof v === 'string' && v.trim()) {
        reasons[k] = v.trim().slice(0, 120);
      }
    }
    let create_todo_draft: MemoLinkSuggestJson['create_todo_draft'] = null;
    const draft = data.create_todo_draft;
    if (draft && typeof draft === 'object' && typeof draft.title === 'string' && draft.title.trim()) {
      create_todo_draft = {
        title: draft.title.trim().slice(0, 50),
        note: typeof draft.note === 'string' ? draft.note.trim().slice(0, 500) : '',
      };
    }
    return {
      ok: true,
      data: { project_ids, task_ids, reasons, create_todo_draft },
      rawContent: JSON.stringify(data),
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type GenerateWeeklyReviewCoachingFromTextOptions = {
  /** @deprecated 仅兼容旧调用；优先传 reviewType + dimensions */
  userPrompt?: string;
  reviewType?: 'daily' | 'weekly' | 'monthly';
  periodLabel?: string;
  dimensions?: aiApi.ReviewCoachingDimension[];
  metricsText?: string | null;
  relatedDigest?: string | null;
  executionScore?: number | null;
  reviewData?: string;
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type GenerateWeeklyReviewCoachingFromTextResult =
  | {
      ok: true;
      text: string;
      title: string;
      overview: string;
      tags: string[];
      suggestions: aiApi.ReviewCoachingSuggestion[];
      attempts: number;
    }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

/** 把结构化复盘拼成整段正文；兼容仍只认 user_prompt 的旧版 Agent */
function assembleReviewUserPrompt(options: GenerateWeeklyReviewCoachingFromTextOptions): string {
  const explicit = (options.userPrompt ?? '').trim();
  if (explicit) return explicit;

  const parts: string[] = [];
  const label = (options.periodLabel ?? '').trim();
  if (label) parts.push(`复盘周期：${label}`);
  if (options.executionScore != null) parts.push(`自评执行分（1-5）：${options.executionScore}`);
  if (parts.length > 0) parts.push('');

  const dims = options.dimensions ?? [];
  dims.forEach((dim, idx) => {
    const title = (dim.title ?? '').trim() || `维度${idx + 1}`;
    parts.push(`${idx + 1}、${title}：`);
    const columns = dim.columns;
    if (!columns || columns.length === 0) {
      parts.push((dim.value ?? '').trim() || '（未填写）');
      parts.push('');
      return;
    }
    for (const col of columns) {
      const colTitle = (col.title ?? '').trim();
      const colValue = (col.value ?? '').trim();
      if (columns.length > 1 && colTitle) parts.push(`【${colTitle}】`);
      parts.push(colValue || '（未填写）');
      parts.push('');
    }
  });

  const metrics = (options.metricsText ?? '').trim();
  if (metrics) {
    parts.push('App 内本周期统计：');
    parts.push(metrics);
    parts.push('');
  }

  const digest = (options.relatedDigest ?? '').trim();
  if (digest) {
    parts.push('相关周期原文：');
    parts.push(digest);
    parts.push('');
  }

  const blob = (options.reviewData ?? '').trim();
  if (blob) {
    if (dims.length > 0 || metrics || digest) parts.push('补充原文：');
    parts.push(blob);
  }

  return parts.join('\n').trim();
}

export async function generateWeeklyReviewCoachingFromText(
  options: GenerateWeeklyReviewCoachingFromTextOptions,
): Promise<GenerateWeeklyReviewCoachingFromTextResult> {
  const userPrompt = assembleReviewUserPrompt(options);
  if (!userPrompt) return { ok: false, error: '复盘内容为空', attempts: 0 };
  try {
    const data = await aiApi.aiWeeklyReviewCoaching({
      review_type: options.reviewType ?? 'weekly',
      period_label: options.periodLabel ?? '',
      dimensions: options.dimensions,
      metrics_text: options.metricsText,
      related_digest: options.relatedDigest,
      execution_score: options.executionScore,
      review_data: options.reviewData,
      // 线上旧 Agent 仍强制校验 user_prompt；新 Agent 会优先用 dimensions
      user_prompt: userPrompt,
    });
    // 调试：控制台查看 Agent 回传的完整复盘 JSON
    console.log('[review-ai] coaching response', JSON.stringify(data, null, 2));
    const title = (data.title ?? '').trim();
    const overview = (data.overview ?? '').trim();
    const tags = Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [];
    const suggestions = Array.isArray(data.suggestions) ? data.suggestions : [];
    // 优先用服务端规范 JSON；缺字段时本地再序列化一份，保证落库可解析
    let text = (data.text ?? '').trim();
    if (!text && (title || overview || suggestions.length > 0)) {
      text = JSON.stringify({
        title,
        overview,
        tags,
        suggestions: suggestions.map(s => ({
          text: s.text,
          action: s.action,
          draft_title: s.draft_title,
          draft_body: s.draft_body ?? '',
        })),
      });
    }
    return {
      ok: true,
      text,
      title,
      overview,
      tags,
      suggestions,
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] coaching failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type DraftReviewDimensionOptions = {
  scope?: 'daily' | 'weekly' | 'monthly';
  periodLabel?: string;
  dimensionTitle: string;
  columnTitle?: string | null;
  factsText?: string;
  existingText?: string | null;
  userHint?: string | null;
};

export type DraftReviewDimensionResult =
  | { ok: true; data: aiApi.ReviewDraftDimensionResult; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function draftReviewDimension(
  options: DraftReviewDimensionOptions,
): Promise<DraftReviewDimensionResult> {
  const facts = (options.factsText ?? '').trim();
  const existing = (options.existingText ?? '').trim();
  const hint = (options.userHint ?? '').trim();
  if (!facts && !existing && !hint) return { ok: false, error: '起草素材为空', attempts: 0 };
  try {
    const data = await aiApi.aiReviewDraftDimension({
      scope: options.scope ?? 'daily',
      period_label: options.periodLabel ?? '',
      dimension_title: options.dimensionTitle,
      column_title: options.columnTitle,
      facts_text: facts,
      existing_text: existing || null,
      user_hint: hint || null,
    });
    const draft_text = (data.draft_text ?? '').trim();
    if (!draft_text) return { ok: false, error: 'AI 未返回草稿', attempts: 1 };
    return {
      ok: true,
      data: {
        draft_text,
        confidence: typeof data.confidence === 'number' ? data.confidence : 0.7,
      },
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] draft-dimension failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type ConvertReviewActionsOptions = {
  scope?: 'daily' | 'weekly' | 'monthly';
  periodLabel?: string;
  dimensionTitle?: string;
  text: string;
  openItems?: { id: string; title: string }[];
};

export type ConvertReviewActionsResult =
  | { ok: true; data: aiApi.ReviewConvertActionsResult; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function convertReviewActions(
  options: ConvertReviewActionsOptions,
): Promise<ConvertReviewActionsResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '复盘正文为空', attempts: 0 };
  try {
    const data = await aiApi.aiReviewConvertActions({
      scope: options.scope ?? 'daily',
      period_label: options.periodLabel ?? '',
      dimension_title: options.dimensionTitle ?? '',
      text,
      open_items: options.openItems,
    });
    const actions = Array.isArray(data.actions) ? data.actions : [];
    if (actions.length === 0) return { ok: false, error: 'AI 未返回行动草稿', attempts: 1 };
    return { ok: true, data: { actions }, attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] convert-actions failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type RewriteReviewDimensionOptions = {
  text: string;
  mode?: aiApi.ReviewRewriteDimensionMode;
  dimensionTitle?: string;
  scope?: 'daily' | 'weekly' | 'monthly';
  periodLabel?: string;
  columnTitle?: string | null;
};

export type RewriteReviewDimensionResult =
  | { ok: true; data: aiApi.ReviewRewriteDimensionResult; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function rewriteReviewDimension(
  options: RewriteReviewDimensionOptions,
): Promise<RewriteReviewDimensionResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '复盘正文为空', attempts: 0 };
  try {
    const data = await aiApi.aiReviewRewriteDimension({
      text,
      mode: options.mode ?? 'tighten',
      dimension_title: options.dimensionTitle ?? '',
      scope: options.scope ?? 'daily',
      period_label: options.periodLabel ?? '',
      column_title: options.columnTitle,
    });
    const rewritten = (data.text ?? '').trim();
    if (!rewritten) return { ok: false, error: 'AI 未返回改写草稿', attempts: 1 };
    return {
      ok: true,
      data: {
        text: rewritten,
        change_summary: (data.change_summary ?? '').trim() || undefined,
      },
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] rewrite-dimension failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type OutlineReviewOptions = {
  scope?: 'daily' | 'weekly';
  periodLabel?: string;
  factsText?: string;
  metricsText?: string | null;
  dimensionTitles?: string[];
  openDefectHint?: string | null;
};

export type OutlineReviewResult =
  | { ok: true; data: aiApi.ReviewOutlineResult; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function outlineReview(options: OutlineReviewOptions): Promise<OutlineReviewResult> {
  const facts = (options.factsText ?? '').trim();
  const metrics = (options.metricsText ?? '').trim();
  const defect = (options.openDefectHint ?? '').trim();
  const titles = (options.dimensionTitles ?? []).map(t => t.trim()).filter(Boolean);
  if (!facts && !metrics && titles.length === 0 && !defect) {
    return { ok: false, error: '提纲素材为空', attempts: 0 };
  }
  try {
    const data = await aiApi.aiReviewOutline({
      scope: options.scope ?? 'daily',
      period_label: options.periodLabel ?? '',
      facts_text: facts,
      metrics_text: metrics || null,
      dimension_titles: titles.length ? titles : undefined,
      open_defect_hint: defect || null,
    });
    const outline = Array.isArray(data.outline) ? data.outline : [];
    if (outline.length === 0) return { ok: false, error: 'AI 未返回提纲', attempts: 1 };
    return {
      ok: true,
      data: {
        headline: (data.headline ?? '').trim() || undefined,
        outline: outline.map(item => ({
          dimension_title: (item.dimension_title ?? '').trim(),
          prompts: Array.isArray(item.prompts)
            ? item.prompts.map(p => String(p ?? '').trim()).filter(Boolean)
            : [],
        })).filter(item => item.dimension_title && item.prompts.length > 0),
      },
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] outline failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type PeriodInsightsReviewOptions = {
  scope?: 'weekly' | 'monthly';
  periods: aiApi.ReviewPeriodSummaryItem[];
  aggregateMetrics?: string | null;
};

export type PeriodInsightsReviewResult =
  | { ok: true; data: aiApi.ReviewPeriodInsightsResult; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function periodInsightsReview(
  options: PeriodInsightsReviewOptions,
): Promise<PeriodInsightsReviewResult> {
  const periods = Array.isArray(options.periods) ? options.periods : [];
  const agg = (options.aggregateMetrics ?? '').trim();
  if (periods.length === 0 && !agg) {
    return { ok: false, error: '跨周期素材为空', attempts: 0 };
  }
  try {
    const data = await aiApi.aiReviewPeriodInsights({
      scope: options.scope ?? 'weekly',
      periods,
      aggregate_metrics: agg || null,
    });
    const themes = Array.isArray(data.themes) ? data.themes.map(t => String(t ?? '').trim()).filter(Boolean) : [];
    const recurring = Array.isArray(data.recurring_defects)
      ? data.recurring_defects.map(t => String(t ?? '').trim()).filter(Boolean)
      : [];
    const tips = Array.isArray(data.tips) ? data.tips.map(t => String(t ?? '').trim()).filter(Boolean) : [];
    const suggested = Array.isArray(data.suggested_actions) ? data.suggested_actions : [];
    if (!themes.length && !recurring.length && !tips.length && suggested.length === 0) {
      return { ok: false, error: 'AI 未返回跨周期洞察', attempts: 1 };
    }
    return {
      ok: true,
      data: {
        themes,
        recurring_defects: recurring,
        tips,
        suggested_actions: suggested,
      },
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] period-insights failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type SuggestReviewTemplateCopyOptions = {
  scope?: 'daily' | 'weekly' | 'monthly';
  dimensionTitles?: string[];
  userGoal?: string;
};

export type SuggestReviewTemplateCopyResult =
  | { ok: true; data: aiApi.ReviewSuggestTemplateCopyResult; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function suggestReviewTemplateCopy(
  options: SuggestReviewTemplateCopyOptions,
): Promise<SuggestReviewTemplateCopyResult> {
  const titles = (options.dimensionTitles ?? []).map(t => t.trim()).filter(Boolean);
  const goal = (options.userGoal ?? '').trim();
  if (!titles.length && !goal) {
    return { ok: false, error: '模板建议素材为空', attempts: 0 };
  }
  try {
    const data = await aiApi.aiReviewSuggestTemplateCopy({
      scope: options.scope ?? 'daily',
      dimension_titles: titles.length ? titles : undefined,
      user_goal: goal,
    });
    const columns = Array.isArray(data.columns) ? data.columns : [];
    const normalized = columns
      .map(c => ({
        dimension_title: (c.dimension_title ?? '').trim(),
        column_title: (c.column_title ?? '记录').trim() || '记录',
        placeholder: (c.placeholder ?? '').trim(),
        hint: (c.hint ?? '').trim() || undefined,
      }))
      .filter(c => c.dimension_title && c.placeholder);
    if (!normalized.length) return { ok: false, error: 'AI 未返回模板文案', attempts: 1 };
    return { ok: true, data: { columns: normalized }, attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] suggest-template-copy failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type ModuleObservationReviewOptions = {
  moduleKey: aiApi.ReviewModuleKey;
  scope?: 'daily' | 'weekly' | 'monthly';
  periodLabel?: string;
  factsText: string;
};

export type ModuleObservationReviewResult =
  | { ok: true; data: aiApi.ReviewModuleObservationResult; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

export async function moduleObservationReview(
  options: ModuleObservationReviewOptions,
): Promise<ModuleObservationReviewResult> {
  const facts = (options.factsText ?? '').trim();
  if (!facts) {
    return { ok: false, error: '观察素材为空', attempts: 0 };
  }
  try {
    const data = await aiApi.aiReviewModuleObservation({
      module_key: options.moduleKey,
      scope: options.scope ?? 'daily',
      period_label: options.periodLabel ?? '',
      facts_text: facts,
    });
    const observation = (data.observation ?? '').trim();
    if (!observation) {
      return { ok: false, error: 'AI 未返回观察文案', attempts: 1 };
    }
    const tips = Array.isArray(data.tips)
      ? data.tips.map(t => String(t ?? '').trim()).filter(Boolean).slice(0, 3)
      : undefined;
    return {
      ok: true,
      data: {
        observation,
        ...(tips && tips.length ? { tips } : {}),
      },
      attempts: 1,
    };
  } catch (e) {
    const err = mapApiError(e);
    console.warn('[review-ai] module-observation failed', err);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type ParseFinanceOneLinerFromImageAccountHint = {
  name: string;
  account_no?: string | null;
};

export type ParseFinanceOneLinerFromTextOptions = {
  text: string;
  maxAttempts?: number;
  retryDelayMs?: number;
  accounts?: ParseFinanceOneLinerFromImageAccountHint[];
};

export type ParseFinanceOneLinerFromTextResult =
  | {
      ok: true;
      transaction_type: 'expense' | 'income';
      amount: number;
      name: string;
      category_label: string | null;
      payment_account_label: string | null;
      account_name: string | null;
      /** 截图记账：账单上的消费时间（ISO8601），无法识别时为 null */
      happened_at?: string | null;
      rawContent: string;
      attempts: number;
    }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function mapFinanceOneLinerOk(
  data: aiApi.FinanceOneLinerJson,
  rawContent: string,
  options?: { extractBillHappenedAt?: boolean },
): ParseFinanceOneLinerFromTextResult {
  if (!Number.isFinite(data.amount) || data.amount <= 0) {
    return { ok: false, error: '未能从话中解析出有效金额与标题', attempts: 1, details: data };
  }
  const happened_at = options?.extractBillHappenedAt ? extractBillHappenedAtFromAiJson(data) : undefined;
  return {
    ok: true,
    transaction_type: data.transaction_type,
    amount: data.amount,
    name: data.name,
    category_label: data.category_label,
    payment_account_label: data.payment_account_label,
    account_name: data.account_name,
    ...(happened_at !== undefined ? { happened_at } : {}),
    rawContent,
    attempts: 1,
  };
}

export async function parseFinanceOneLinerFromText(
  options: ParseFinanceOneLinerFromTextOptions,
): Promise<ParseFinanceOneLinerFromTextResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '输入为空', attempts: 0 };
  try {
    const data = await aiApi.aiFinanceParseOneLiner({
      text,
      accounts: options.accounts?.map(a => ({ name: a.name, account_no: a.account_no })),
    });
    return mapFinanceOneLinerOk(data, JSON.stringify(data));
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type ParseFinanceOneLinerFromImageOptions = {
  imageDataUri: string;
  accounts?: ParseFinanceOneLinerFromImageAccountHint[];
  maxAttempts?: number;
  retryDelayMs?: number;
};

export type ParseFinanceOneLinerFromImageResult =
  | {
      ok: true;
      transaction_type: 'expense' | 'income';
      amount: number;
      name: string;
      category_label: string | null;
      payment_account_label: string | null;
      account_name: string | null;
      happened_at: string | null;
      rawContent: string;
      attempts: number;
    }
  | { ok: false; error: string; attempts: number; notBill?: boolean; httpStatus?: number; details?: unknown };

export async function parseFinanceOneLinerFromImage(
  options: ParseFinanceOneLinerFromImageOptions,
): Promise<ParseFinanceOneLinerFromImageResult> {
  const uri = options.imageDataUri.trim();
  if (!uri) return { ok: false, error: '图片为空', attempts: 0 };
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(uri);
  if (!image_base64) return { ok: false, error: '无法解析图片数据', attempts: 0 };
  try {
    const data = await aiApi.aiFinanceParseOneLinerFromImage({
      image_base64,
      image_mime_type,
      accounts: options.accounts?.map(a => ({ name: a.name, account_no: a.account_no })),
    });
    if (data.is_bill === false) {
      return {
        ok: false,
        error: '这不是账单或支付凭证截图',
        notBill: true,
        attempts: 1,
        details: data,
      };
    }
    const mapped = mapFinanceOneLinerOk(data, JSON.stringify(data), { extractBillHappenedAt: true });
    if (!mapped.ok) return mapped;
    return { ...mapped, happened_at: mapped.happened_at ?? null };
  } catch (e) {
    const err = mapApiError(e);
    const notBill = /不是账单|支付凭证/.test(err.error);
    return {
      ok: false,
      error: err.error,
      attempts: 1,
      httpStatus: err.httpStatus,
      details: err.details,
      ...(notBill ? { notBill: true } : {}),
    };
  }
}

