/**
 * 复盘模板设置：加载 / 保存 / AI 文案（无 React）。
 * 草稿差异经 review-template-settings-draft；UI 态在 form / 主 Hook。
 */
import type { ReviewSuggestTemplateCopyResult } from '@/lib/ai-api-client';
import { fetchReviewCatalog, shouldFetchReviewFromApi } from '@/lib/review-page-api';
import { suggestReviewTemplateCopy } from '@/lib/zhipu-image-parse';
import {
  createReviewColumn,
  createReviewDimension,
  deleteReviewColumn,
  deleteReviewDimension,
  ensureBuiltinCascadeReviewModules,
  listReviewTemplate,
  updateReviewColumn,
  updateReviewDimension,
} from '@/lib/repositories/insights/review-template';
import type { ReviewTemplateScope } from '@/lib/repositories/insights/review-template.types';
import {
  emptyDrafts,
  REVIEW_TEMPLATE_SCOPES,
  toDraftDimension,
  type Drafts,
} from '@/hooks/review/review-template-settings-draft';

export async function loadReviewTemplateDrafts(): Promise<Drafts> {
  await ensureBuiltinCascadeReviewModules().catch(() => undefined);
  if (shouldFetchReviewFromApi()) {
    await fetchReviewCatalog({ scope: 'all' });
  }
  const next = emptyDrafts();
  for (const s of REVIEW_TEMPLATE_SCOPES) {
    const rows = await listReviewTemplate(s);
    next[s] = rows.map(row => toDraftDimension(s, row));
  }
  return next;
}

/** 按 baseline 差分把草稿写入仓库；成功返回 true。 */
export async function persistReviewTemplateDrafts(
  drafts: Drafts,
  baseline: Drafts,
): Promise<void> {
  for (const s of REVIEW_TEMPLATE_SCOPES) {
    const baseDims = baseline[s];
    for (const dim of drafts[s]) {
      const base = baseDims.find(d => d.key === dim.key);
      if (dim.removed) {
        if (base && !base.removed) await deleteReviewDimension(dim.id);
        continue;
      }
      if (!base) {
        await createReviewDimension({
          id: dim.id,
          scope: s,
          title: dim.title,
          sort_order: dim.sortOrder,
        });
        for (const col of dim.columns) {
          if (col.removed) continue;
          await createReviewColumn({
            id: col.id,
            dimension_id: dim.id,
            title: col.title,
            placeholder: col.placeholder.trim() || null,
            sort_order: col.sortOrder,
          });
        }
        continue;
      }
      if (base.title !== dim.title) {
        await updateReviewDimension(dim.id, { title: dim.title });
      }
      for (const col of dim.columns) {
        const baseCol = base.columns.find(c => c.key === col.key);
        if (col.removed) {
          if (baseCol && !baseCol.removed) await deleteReviewColumn(col.id);
          continue;
        }
        if (!baseCol) {
          await createReviewColumn({
            id: col.id,
            dimension_id: dim.id,
            title: col.title,
            placeholder: col.placeholder.trim() || null,
            sort_order: col.sortOrder,
          });
          continue;
        }
        if (baseCol.title !== col.title || baseCol.placeholder !== col.placeholder) {
          await updateReviewColumn(col.id, {
            title: col.title,
            placeholder: col.placeholder.trim() || null,
          });
        }
      }
    }
  }
}

export async function suggestReviewTemplateCopyForScope(input: {
  scope: ReviewTemplateScope;
  drafts: Drafts;
  userGoal?: string;
}): Promise<{ ok: true; data: ReviewSuggestTemplateCopyResult } | { ok: false; error: string }> {
  const titles = input.drafts[input.scope]
    .filter(d => !d.removed)
    .map(d => d.title.trim())
    .filter(Boolean);
  const r = await suggestReviewTemplateCopy({
    scope: input.scope,
    dimensionTitles: titles,
    userGoal: input.userGoal?.trim() || undefined,
  });
  if (!r.ok) {
    return { ok: false, error: r.error || '模板文案建议失败' };
  }
  return { ok: true, data: r.data };
}
