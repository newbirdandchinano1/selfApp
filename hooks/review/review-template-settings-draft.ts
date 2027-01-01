/**
 * 复盘模板设置：草稿纯规则（无 React）。
 * 日 / 周 / 月共用一套逻辑模板；库内仍按 scope 存三份（字段 ID / 层层汇总），编辑经 mirrorId 同步。
 * 类型 / 签名 / 编辑器提交 / AI 文案落草稿；落库经 review-template-settings-persist。
 */
import type { ReviewTemplateCopyColumn } from '@/lib/ai-api-client';
import {
  createReviewColumnId,
  createReviewDimensionId,
} from '@/lib/repositories/insights/review-template';
import {
  BUILTIN_REVIEW_CUSTOM_SORT_START,
  builtinReviewColumnId,
  parseMyReviewPromptColumnId,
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
  /** 跨 scope 对齐键：内置为 builtin-col:*，自定义为共享 mirror id */
  mirrorId: string;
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
  /** 跨 scope 对齐键：内置为 builtin:*，自定义为共享 mirror id */
  mirrorId: string;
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

/** 设置页唯一编辑面：以日复盘草稿为 canonical，变更镜像到周 / 月 */
export const REVIEW_TEMPLATE_CANONICAL_SCOPE: ReviewTemplateScope = 'daily';

export function emptyDrafts(): Drafts {
  return { daily: [], weekly: [], monthly: [] };
}

export function normalizeScope(_raw?: string | string[] | undefined): ReviewTemplateScope {
  return REVIEW_TEMPLATE_CANONICAL_SCOPE;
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

function newMirrorId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function dimMirrorIdOf(dim: {
  builtin: boolean;
  builtinKey: ReviewBuiltinModuleKey | null;
  mirrorId?: string;
}): string {
  if (dim.builtin && dim.builtinKey) return `builtin:${dim.builtinKey}`;
  return dim.mirrorId || '';
}

function colMirrorIdOf(
  col: { builtin: boolean; id: string; mirrorId?: string },
  scope: ReviewTemplateScope,
  builtinKey: ReviewBuiltinModuleKey | null,
): string {
  if (col.builtin) {
    const prompt = parseMyReviewPromptColumnId(col.id);
    if (prompt) return `builtin-col:my_review:${prompt.suffix}`;
    if (builtinKey && col.id === builtinReviewColumnId(scope, builtinKey)) {
      return `builtin-col:${builtinKey}`;
    }
    for (const key of REVIEW_BUILTIN_MODULE_KEYS) {
      if (col.id === builtinReviewColumnId(scope, key)) return `builtin-col:${key}`;
    }
  }
  return col.mirrorId || '';
}

export function toDraftDimension(
  scope: ReviewTemplateScope,
  dim: ReviewDimensionTemplate,
): DraftDimension {
  const builtin = isBuiltinReviewDimensionId(dim.id);
  const builtinKey = resolveBuiltinKey(scope, dim.id);
  return {
    key: dim.id,
    id: dim.id,
    title: dim.title,
    sortOrder: dim.sortOrder,
    builtin,
    builtinKey,
    mirrorId: dimMirrorIdOf({ builtin, builtinKey }),
    isNew: false,
    removed: false,
    columns: dim.columns.map(col => {
      const colBuiltin = isBuiltinReviewColumnId(col.id);
      return {
        key: col.id,
        id: col.id,
        title: col.title,
        placeholder: col.placeholder ?? '',
        sortOrder: col.sortOrder,
        builtin: colBuiltin,
        mirrorId: colMirrorIdOf({ builtin: colBuiltin, id: col.id }, scope, builtinKey),
        isNew: false,
        removed: false,
      };
    }),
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
        `${dim.mirrorId || dim.key}~${dim.title}~${dim.removed ? 1 : 0}~${dim.columns
          .map(
            col =>
              `${col.mirrorId || col.key}~${col.title}~${col.placeholder}~${col.removed ? 1 : 0}`,
          )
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
    case 'life_road':
      return 'alt-route';
    case 'my_review':
      return 'auto-awesome';
    default:
      return 'grid-view';
  }
}

function visibleCustoms(dims: DraftDimension[]): DraftDimension[] {
  return dims.filter(d => !d.builtin && !d.removed);
}

function visibleCustomColumns(dim: DraftDimension): DraftColumn[] {
  return dim.columns.filter(c => !c.builtin && !c.removed);
}

function findDimByMirror(dims: DraftDimension[], mirrorId: string): DraftDimension | undefined {
  return dims.find(d => !d.removed && d.mirrorId === mirrorId);
}

function cloneColumnForScope(source: DraftColumn, isNew: boolean): DraftColumn {
  if (source.builtin) return { ...source };
  const id = isNew || !source.id ? createReviewColumnId() : source.id;
  return {
    ...source,
    key: isNew ? id : source.key,
    id: isNew ? id : source.id,
    isNew: isNew || source.isNew,
  };
}

function buildMirroredCustomDim(source: DraftDimension): DraftDimension {
  const id = createReviewDimensionId();
  return {
    ...source,
    key: id,
    id,
    isNew: true,
    removed: false,
    columns: source.columns
      .filter(c => !c.removed)
      .map(c => {
        if (c.builtin) return { ...c };
        const colId = createReviewColumnId();
        return {
          ...c,
          key: colId,
          id: colId,
          isNew: true,
          removed: false,
        };
      }),
  };
}

function assignCanonicalMirrorIds(dims: DraftDimension[], scope: ReviewTemplateScope): DraftDimension[] {
  const customs = visibleCustoms(dims);
  return dims.map(dim => {
    const mirrorId = dim.builtin
      ? dimMirrorIdOf(dim)
      : dim.removed
        ? dim.mirrorId || newMirrorId('custom-dim')
        : `custom-dim:${Math.max(0, customs.indexOf(dim))}`;
    const customCols = visibleCustomColumns(dim);
    return {
      ...dim,
      mirrorId,
      columns: dim.columns.map(col => {
        if (col.builtin) {
          return { ...col, mirrorId: colMirrorIdOf(col, scope, dim.builtinKey) };
        }
        if (col.removed) {
          return { ...col, mirrorId: col.mirrorId || newMirrorId('custom-col') };
        }
        const idx = customCols.indexOf(col);
        return { ...col, mirrorId: `${mirrorId}:col:${Math.max(0, idx)}` };
      }),
    };
  });
}

function syncCustomColumnsFromCanon(
  scope: ReviewTemplateScope,
  scopeDim: DraftDimension,
  canonDim: DraftDimension,
): DraftColumn[] {
  const canonCustomCols = visibleCustomColumns(canonDim);
  const existingCustom = visibleCustomColumns(scopeDim);
  const usedKeys = new Set<string>();
  const cols: DraftColumn[] = [];

  for (const c of scopeDim.columns) {
    if (c.builtin) {
      cols.push({
        ...c,
        mirrorId: colMirrorIdOf(c, scope, scopeDim.builtinKey),
      });
    } else if (c.removed) {
      cols.push(c);
    }
  }

  for (const canonCol of canonCustomCols) {
    const match =
      existingCustom.find(c => !usedKeys.has(c.key) && c.mirrorId === canonCol.mirrorId) ??
      existingCustom.find(c => !usedKeys.has(c.key));
    if (match) {
      usedKeys.add(match.key);
      cols.push({
        ...match,
        title: canonCol.title,
        placeholder: canonCol.placeholder,
        sortOrder: canonCol.sortOrder,
        mirrorId: canonCol.mirrorId,
        removed: false,
      });
    } else {
      cols.push(cloneColumnForScope({ ...canonCol, removed: false }, true));
    }
  }

  for (const extra of existingCustom) {
    if (usedKeys.has(extra.key)) continue;
    cols.push({ ...extra, removed: true });
  }

  return cols;
}

/**
 * 以 daily 为 canonical：给自定义维度/栏目补齐跨 scope mirrorId，
 * 并把周 / 月的自定义结构对齐到日（缺则新建、多则软删、文案以日为准）。
 * 内置栏目的 title/placeholder 仍按 scope 保留（今日/本周/本月）。
 */
export function alignDraftsToUnifiedTemplate(drafts: Drafts): Drafts {
  const next = cloneDrafts(drafts);

  // 1) daily：按可见顺序分配稳定 mirrorId
  next[REVIEW_TEMPLATE_CANONICAL_SCOPE] = assignCanonicalMirrorIds(
    next[REVIEW_TEMPLATE_CANONICAL_SCOPE],
    REVIEW_TEMPLATE_CANONICAL_SCOPE,
  );
  const canonical = next[REVIEW_TEMPLATE_CANONICAL_SCOPE];
  const canonCustoms = visibleCustoms(canonical);

  // 2) 周/月：按自定义可见顺序配对到 daily，再补齐/软删
  for (const scope of REVIEW_TEMPLATE_SCOPES) {
    if (scope === REVIEW_TEMPLATE_CANONICAL_SCOPE) continue;

    const scopeCustoms = visibleCustoms(next[scope]);
    const paired: DraftDimension[] = [];
    const pairedMirrors = new Set<string>();

    for (const dim of next[scope]) {
      if (dim.builtin) {
        const mirrorId = dimMirrorIdOf(dim);
        const canonDim = findDimByMirror(canonical, mirrorId) ?? dim;
        paired.push({
          ...dim,
          mirrorId,
          columns: syncCustomColumnsFromCanon(scope, { ...dim, mirrorId }, canonDim),
        });
        continue;
      }

      if (dim.removed) {
        paired.push(dim);
        continue;
      }

      const idx = scopeCustoms.indexOf(dim);
      const canonDim = idx >= 0 && idx < canonCustoms.length ? canonCustoms[idx] : undefined;
      if (!canonDim) {
        paired.push({ ...dim, removed: true });
        continue;
      }

      pairedMirrors.add(canonDim.mirrorId);
      paired.push({
        ...dim,
        title: canonDim.title,
        sortOrder: canonDim.sortOrder,
        mirrorId: canonDim.mirrorId,
        columns: syncCustomColumnsFromCanon(
          scope,
          { ...dim, mirrorId: canonDim.mirrorId },
          canonDim,
        ),
      });
    }

    for (const canonDim of canonCustoms) {
      if (pairedMirrors.has(canonDim.mirrorId)) continue;
      if (paired.some(d => !d.removed && d.mirrorId === canonDim.mirrorId)) continue;
      paired.push(buildMirroredCustomDim(canonDim));
      pairedMirrors.add(canonDim.mirrorId);
    }

    next[scope] = paired;
  }

  return next;
}

export type CommitEditorToDraftsResult =
  | { ok: false; reason: 'empty-title' }
  | { ok: true; drafts: Drafts; expandKey: string | null };

/** 编辑器提交：写入全部 scope（统一模板）。 */
export function commitEditorToDrafts(
  drafts: Drafts,
  editor: EditorState,
): CommitEditorToDraftsResult {
  const title = editor.title.trim();
  if (!title) return { ok: false, reason: 'empty-title' };

  const next = cloneDrafts(drafts);
  const canonical = next[REVIEW_TEMPLATE_CANONICAL_SCOPE];

  if (editor.mode === 'dimension') {
    if (editor.dimensionKey) {
      const source = canonical.find(d => d.key === editor.dimensionKey);
      if (!source || source.builtin) return { ok: true, drafts: next, expandKey: null };
      const mirrorId = source.mirrorId;
      for (const scope of REVIEW_TEMPLATE_SCOPES) {
        next[scope] = next[scope].map(d =>
          d.mirrorId === mirrorId && !d.builtin ? { ...d, title } : d,
        );
      }
      return { ok: true, drafts: next, expandKey: null };
    }

    const customSorts = canonical.filter(d => !d.builtin && !d.removed).map(d => d.sortOrder);
    const nextSort = Math.max(BUILTIN_REVIEW_CUSTOM_SORT_START, ...customSorts, 0) + 10;
    const mirrorId = newMirrorId('custom-dim');
    let expandKey: string | null = null;
    for (const scope of REVIEW_TEMPLATE_SCOPES) {
      const id = createReviewDimensionId();
      if (scope === REVIEW_TEMPLATE_CANONICAL_SCOPE) expandKey = id;
      next[scope] = [
        ...next[scope],
        {
          key: id,
          id,
          title,
          sortOrder: nextSort,
          builtin: false,
          builtinKey: null,
          mirrorId,
          isNew: true,
          removed: false,
          columns: [],
        },
      ];
    }
    return { ok: true, drafts: next, expandKey };
  }

  const sourceDim = canonical.find(d => d.key === editor.dimensionKey);
  if (!sourceDim) return { ok: true, drafts: next, expandKey: null };
  const dimMirrorId = sourceDim.mirrorId;

  if (editor.columnKey) {
    const sourceCol = sourceDim.columns.find(c => c.key === editor.columnKey);
    if (!sourceCol || sourceCol.builtin) return { ok: true, drafts: next, expandKey: null };
    const colMirrorId = sourceCol.mirrorId;
    const placeholder = editor.placeholder.trim();
    for (const scope of REVIEW_TEMPLATE_SCOPES) {
      next[scope] = next[scope].map(d => {
        if (d.mirrorId !== dimMirrorId) return d;
        return {
          ...d,
          columns: d.columns.map(c =>
            c.mirrorId === colMirrorId && !c.builtin ? { ...c, title, placeholder } : c,
          ),
        };
      });
    }
    return { ok: true, drafts: next, expandKey: null };
  }

  const nextSort =
    Math.max(0, ...sourceDim.columns.filter(c => !c.removed).map(c => c.sortOrder)) + 10;
  const colMirrorId = newMirrorId('custom-col');
  const placeholder = editor.placeholder.trim();
  for (const scope of REVIEW_TEMPLATE_SCOPES) {
    next[scope] = next[scope].map(d => {
      if (d.mirrorId !== dimMirrorId || d.removed) return d;
      const id = createReviewColumnId();
      return {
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
            mirrorId: colMirrorId,
            isNew: true,
            removed: false,
          },
        ],
      };
    });
  }
  return { ok: true, drafts: next, expandKey: null };
}

/** @deprecated 单 scope；统一模板请用 commitEditorToDrafts */
export function commitEditorToDims(
  dims: DraftDimension[],
  editor: EditorState,
): { ok: false; reason: 'empty-title' } | { ok: true; dims: DraftDimension[]; expandKey: string | null } {
  const stub = emptyDrafts();
  stub[REVIEW_TEMPLATE_CANONICAL_SCOPE] = dims;
  const r = commitEditorToDrafts(stub, editor);
  if (!r.ok) return r;
  return {
    ok: true,
    dims: r.drafts[REVIEW_TEMPLATE_CANONICAL_SCOPE],
    expandKey: r.expandKey,
  };
}

export type ApplyCopyColumnToDraftsResult =
  | { matched: false }
  | { matched: true; drafts: Drafts; dimTitle: string };

/** 将 AI 建议的一条栏目占位文案写入全部 scope。 */
export function applyCopyColumnToDrafts(
  drafts: Drafts,
  col: ReviewTemplateCopyColumn,
): ApplyCopyColumnToDraftsResult {
  const dimTitle = col.dimension_title.trim();
  const colTitle = (col.column_title || '').trim();
  const placeholder = col.placeholder.trim();
  if (!dimTitle || !placeholder) return { matched: false };

  const canonical = drafts[REVIEW_TEMPLATE_CANONICAL_SCOPE];
  const sourceDim = canonical.find(d => !d.removed && d.title.trim() === dimTitle);
  if (!sourceDim) return { matched: false };
  const cols = sourceDim.columns.filter(c => !c.removed);
  if (cols.length === 0) return { matched: false };
  const target = cols.find(c => colTitle && c.title.trim() === colTitle) ?? cols[0];
  if (target.builtin) {
    // 内置栏目占位按 scope 文案，不跨 scope 覆盖
    const next = cloneDrafts(drafts);
    next[REVIEW_TEMPLATE_CANONICAL_SCOPE] = next[REVIEW_TEMPLATE_CANONICAL_SCOPE].map(d =>
      d.key !== sourceDim.key
        ? d
        : {
            ...d,
            columns: d.columns.map(c => (c.key === target.key ? { ...c, placeholder } : c)),
          },
    );
    return { matched: true, drafts: next, dimTitle };
  }

  const next = cloneDrafts(drafts);
  for (const scope of REVIEW_TEMPLATE_SCOPES) {
    next[scope] = next[scope].map(d => {
      if (d.mirrorId !== sourceDim.mirrorId) return d;
      return {
        ...d,
        columns: d.columns.map(c =>
          c.mirrorId === target.mirrorId ? { ...c, placeholder } : c,
        ),
      };
    });
  }
  return { matched: true, drafts: next, dimTitle };
}

/** @deprecated 单 scope；统一模板请用 applyCopyColumnToDrafts */
export function applyCopyColumnToDims(
  dims: DraftDimension[],
  col: ReviewTemplateCopyColumn,
): { matched: false } | { matched: true; dims: DraftDimension[]; dimTitle: string } {
  const stub = emptyDrafts();
  stub[REVIEW_TEMPLATE_CANONICAL_SCOPE] = dims;
  const r = applyCopyColumnToDrafts(stub, col);
  if (!r.matched) return { matched: false };
  return {
    matched: true,
    dims: r.drafts[REVIEW_TEMPLATE_CANONICAL_SCOPE],
    dimTitle: r.dimTitle,
  };
}

export function markDimensionRemovedAcrossScopes(drafts: Drafts, dimKey: string): Drafts {
  const next = cloneDrafts(drafts);
  const source = next[REVIEW_TEMPLATE_CANONICAL_SCOPE].find(d => d.key === dimKey);
  if (!source || source.builtin) return next;
  const mirrorId = source.mirrorId;
  for (const scope of REVIEW_TEMPLATE_SCOPES) {
    next[scope] = next[scope].map(d =>
      d.mirrorId === mirrorId && !d.builtin ? { ...d, removed: true } : d,
    );
  }
  return next;
}

export function markColumnRemovedAcrossScopes(
  drafts: Drafts,
  dimKey: string,
  colKey: string,
): Drafts {
  const next = cloneDrafts(drafts);
  const sourceDim = next[REVIEW_TEMPLATE_CANONICAL_SCOPE].find(d => d.key === dimKey);
  if (!sourceDim) return next;
  const sourceCol = sourceDim.columns.find(c => c.key === colKey);
  if (!sourceCol || sourceCol.builtin) return next;
  const dimMirrorId = sourceDim.mirrorId;
  const colMirrorId = sourceCol.mirrorId;
  for (const scope of REVIEW_TEMPLATE_SCOPES) {
    next[scope] = next[scope].map(d => {
      if (d.mirrorId !== dimMirrorId) return d;
      return {
        ...d,
        columns: d.columns.map(c =>
          c.mirrorId === colMirrorId && !c.builtin ? { ...c, removed: true } : c,
        ),
      };
    });
  }
  return next;
}

/** @deprecated 单 scope */
export function markDimensionRemoved(dims: DraftDimension[], dimKey: string): DraftDimension[] {
  return dims.map(d => (d.key === dimKey ? { ...d, removed: true } : d));
}

/** @deprecated 单 scope */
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
