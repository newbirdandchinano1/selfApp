/**
 * 复盘模板设置：草稿纯规则（无 React）。
 * 类型 / 签名 / 编辑器提交 / AI 文案落草稿；落库经 review-template-settings-persist。
 */
import type { ReviewTemplateCopyColumn } from '@/lib/ai-api-client';
import {
  createReviewColumnId,
  createReviewDimensionId,
} from '@/lib/repositories/insights/review-template';
import {
  BUILTIN_REVIEW_CUSTOM_SORT_START,
  builtinReviewDimensionId,
  isBuiltinReviewColumnId,
  isBuiltinReviewDimensionId,
  REVIEW_BUILTIN_MODULE_KEYS,
  type ReviewBuiltinModuleKey,
} from '@/lib/repositories/insights/review-template-defaults';
import type {
  ReviewDimensionTemplate,
  ReviewTemplateScope,
} from '@/lib/repositories/insights/review-template.types';
import type { MaterialIcons } from '@expo/vector-icons';

export type DraftColumn = {
  key: string;
  id: string;
  title: string;
  placeholder: string;
  sortOrder: number;
  builtin: boolean;
  isNew: boolean;
  removed: boolean;
};

export type DraftDimension = {
  key: string;
  id: string;
  title: string;
  sortOrder: number;
  builtin: boolean;
  builtinKey: ReviewBuiltinModuleKey | null;
  columns: DraftColumn[];
  isNew: boolean;
  removed: boolean;
};

export type Drafts = Record<ReviewTemplateScope, DraftDimension[]>;

export type EditorState = {
  mode: 'dimension' | 'column';
  dimensionKey: string;
  columnKey: string | null;
  title: string;
  placeholder: string;
};

export type DimensionIconName = React.ComponentProps<typeof MaterialIcons>['name'];

export const REVIEW_TEMPLATE_SCOPES: ReviewTemplateScope[] = ['daily', 'weekly', 'monthly'];

export function emptyDrafts(): Drafts {
  return { daily: [], weekly: [], monthly: [] };
}

export function normalizeScope(raw: string | string[] | undefined): ReviewTemplateScope {
  const s = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : '';
  if (s === 'weekly' || s === 'monthly') return s;
  return 'daily';
}

export function resolveBuiltinKey(
  scope: ReviewTemplateScope,
  id: string,
): ReviewBuiltinModuleKey | null {
  for (const key of REVIEW_BUILTIN_MODULE_KEYS) {
    if (id === builtinReviewDimensionId(scope, key)) return key;
  }
  return null;
}

export function toDraftDimension(
  scope: ReviewTemplateScope,
  dim: ReviewDimensionTemplate,
): DraftDimension {
  return {
    key: dim.id,
    id: dim.id,
    title: dim.title,
    sortOrder: dim.sortOrder,
    builtin: isBuiltinReviewDimensionId(dim.id),
    builtinKey: resolveBuiltinKey(scope, dim.id),
    isNew: false,
    removed: false,
    columns: dim.columns.map(col => ({
      key: col.id,
      id: col.id,
      title: col.title,
      placeholder: col.placeholder ?? '',
      sortOrder: col.sortOrder,
      builtin: isBuiltinReviewColumnId(col.id),
      isNew: false,
      removed: false,
    })),
  };
}

export function cloneDrafts(drafts: Drafts): Drafts {
  return {
    daily: drafts.daily.map(d => ({ ...d, columns: d.columns.map(c => ({ ...c })) })),
    weekly: drafts.weekly.map(d => ({ ...d, columns: d.columns.map(c => ({ ...c })) })),
    monthly: drafts.monthly.map(d => ({ ...d, columns: d.columns.map(c => ({ ...c })) })),
  };
}

export function draftSignature(dims: DraftDimension[]): string {
  return dims
    .map(
      dim =>
        `${dim.key}~${dim.title}~${dim.removed ? 1 : 0}~${dim.columns
          .map(col => `${col.key}~${col.title}~${col.placeholder}~${col.removed ? 1 : 0}`)
          .join(',')}`,
    )
    .join('|');
}

export function dirtyScopesOf(drafts: Drafts, baseline: Drafts): ReviewTemplateScope[] {
  return REVIEW_TEMPLATE_SCOPES.filter(
    s => draftSignature(drafts[s]) !== draftSignature(baseline[s]),
  );
}

export function dimensionIcon(
  builtinKey: ReviewBuiltinModuleKey | null,
  isCustom: boolean,
): DimensionIconName {
  if (isCustom) return 'dashboard-customize';
  switch (builtinKey) {
    case 'health':
      return 'spa';
    case 'tasks':
      return 'checklist';
    case 'finance':
      return 'account-balance-wallet';
    case 'routine':
      return 'wb-sunny';
    case 'defects':
      return 'visibility';
    case 'ideas':
      return 'auto-awesome';
    default:
      return 'grid-view';
  }
}

export type CommitEditorResult =
  | { ok: false; reason: 'empty-title' }
  | { ok: true; dims: DraftDimension[]; expandKey: string | null };

/** 编辑器提交：返回新维度列表与可选展开 key（新建维度时）。 */
export function commitEditorToDims(
  dims: DraftDimension[],
  editor: EditorState,
): CommitEditorResult {
  const title = editor.title.trim();
  if (!title) return { ok: false, reason: 'empty-title' };

  if (editor.mode === 'dimension') {
    if (editor.dimensionKey) {
      const dimKey = editor.dimensionKey;
      return {
        ok: true,
        dims: dims.map(d => (d.key === dimKey ? { ...d, title } : d)),
        expandKey: null,
      };
    }
    const customSorts = dims.filter(d => !d.builtin && !d.removed).map(d => d.sortOrder);
    const nextSort = Math.max(BUILTIN_REVIEW_CUSTOM_SORT_START, ...customSorts, 0) + 10;
    const id = createReviewDimensionId();
    return {
      ok: true,
      dims: [
        ...dims,
        {
          key: id,
          id,
          title,
          sortOrder: nextSort,
          builtin: false,
          builtinKey: null,
          isNew: true,
          removed: false,
          columns: [],
        },
      ],
      expandKey: id,
    };
  }

  const dimKey = editor.dimensionKey;
  if (editor.columnKey) {
    const columnKey = editor.columnKey;
    const placeholder = editor.placeholder.trim();
    return {
      ok: true,
      dims: dims.map(d =>
        d.key === dimKey
          ? {
              ...d,
              columns: d.columns.map(c =>
                c.key === columnKey ? { ...c, title, placeholder } : c,
              ),
            }
          : d,
      ),
      expandKey: null,
    };
  }

  const dim = dims.find(d => d.key === dimKey);
  const nextSort = Math.max(0, ...(dim?.columns ?? []).map(c => c.sortOrder)) + 10;
  const id = createReviewColumnId();
  const placeholder = editor.placeholder.trim();
  return {
    ok: true,
    dims: dims.map(d =>
      d.key === dimKey
        ? {
            ...d,
            columns: [
              ...d.columns,
              {
                key: id,
                id,
                title,
                placeholder,
                sortOrder: nextSort,
                builtin: false,
                isNew: true,
                removed: false,
              },
            ],
          }
        : d,
    ),
    expandKey: null,
  };
}

export type ApplyCopyColumnResult =
  | { matched: false }
  | { matched: true; dims: DraftDimension[]; dimTitle: string };

/** 将 AI 建议的一条栏目占位文案写入草稿维度。 */
export function applyCopyColumnToDims(
  dims: DraftDimension[],
  col: ReviewTemplateCopyColumn,
): ApplyCopyColumnResult {
  const dimTitle = col.dimension_title.trim();
  const colTitle = (col.column_title || '').trim();
  const placeholder = col.placeholder.trim();
  if (!dimTitle || !placeholder) return { matched: false };

  let matched = false;
  const next = dims.map(d => {
    if (d.removed || d.title.trim() !== dimTitle) return d;
    const cols = d.columns.filter(c => !c.removed);
    if (cols.length === 0) return d;
    const target = cols.find(c => colTitle && c.title.trim() === colTitle) ?? cols[0];
    matched = true;
    return {
      ...d,
      columns: d.columns.map(c => (c.key === target.key ? { ...c, placeholder } : c)),
    };
  });

  if (!matched) return { matched: false };
  return { matched: true, dims: next, dimTitle };
}

export function markDimensionRemoved(dims: DraftDimension[], dimKey: string): DraftDimension[] {
  return dims.map(d => (d.key === dimKey ? { ...d, removed: true } : d));
}

export function markColumnRemoved(
  dims: DraftDimension[],
  dimKey: string,
  colKey: string,
): DraftDimension[] {
  return dims.map(d =>
    d.key === dimKey
      ? {
          ...d,
          columns: d.columns.map(c => (c.key === colKey ? { ...c, removed: true } : c)),
        }
      : d,
  );
}
