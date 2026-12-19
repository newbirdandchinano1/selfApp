/**
 * 复盘模板设置：表单态（2.F.3）。
 * 日 / 周 / 月共用一套逻辑模板；编辑面固定 canonical（daily），变更经 mirror 同步三份草稿。
 * 加载/保存/AI 请求在 persist + 主 Hook；本 Hook 无 repository 直连。
 */
import {
  applyCopyColumnToDrafts,
  cloneDrafts,
  commitEditorToDrafts,
  dirtyScopesOf,
  emptyDrafts,
  markColumnRemovedAcrossScopes,
  markDimensionRemovedAcrossScopes,
  REVIEW_TEMPLATE_CANONICAL_SCOPE,
  type DraftColumn,
  type DraftDimension,
  type Drafts,
  type EditorState,
} from '@/hooks/review/review-template-settings-draft';
import type { ReviewSuggestTemplateCopyResult, ReviewTemplateCopyColumn } from '@/lib/ai-api-client';
import { toast, Alert } from '@/lib/app-feedback';
import type { ReviewTemplateScope } from '@/lib/repositories/insights/review-template.types';
import { useCallback, useMemo, useState } from 'react';

export type UseReviewTemplateSettingsFormResult = {
  scope: ReviewTemplateScope;
  drafts: Drafts;
  baseline: Drafts;
  expandedKey: string | null;
  editor: EditorState | null;
  copyOpen: boolean;
  copyBusy: boolean;
  copyError: string | null;
  copyData: ReviewSuggestTemplateCopyResult | null;
  copyGoal: string;
  dirtyScopes: ReviewTemplateScope[];
  dirty: boolean;
  visibleDims: DraftDimension[];
  builtinDims: DraftDimension[];
  customDims: DraftDimension[];
  applyLoadedDrafts: (next: Drafts) => void;
  /** 仅替换草稿（不改 baseline），供删除后立刻落库前更新 UI */
  replaceDrafts: (next: Drafts, opts?: { collapseKey?: string }) => void;
  onToggleExpand: (key: string) => void;
  onOpenAddDimension: () => void;
  onOpenEditDimension: (dim: DraftDimension) => void;
  onOpenAddColumn: (dimKey: string) => void;
  onOpenEditColumn: (dimKey: string, col: DraftColumn) => void;
  /** 纯草稿标记删除；落库由主 Hook 负责 */
  markDimensionRemoved: (dim: DraftDimension) => Drafts | null;
  markColumnRemoved: (dimKey: string, col: DraftColumn) => Drafts | null;
  onChangeEditorTitle: (title: string) => void;
  onChangeEditorPlaceholder: (placeholder: string) => void;
  onCloseEditor: () => void;
  onCommitEditor: () => void;
  onOpenCopy: () => void;
  onCloseCopy: () => void;
  onChangeCopyGoal: (goal: string) => void;
  setCopyBusy: (busy: boolean) => void;
  setCopyError: (error: string | null) => void;
  setCopyData: (data: ReviewSuggestTemplateCopyResult | null) => void;
  onApplyCopyColumn: (col: ReviewTemplateCopyColumn) => void;
  onApplyAllCopy: () => void;
};

export function useReviewTemplateSettingsForm(
  _scopeParam: string | undefined,
): UseReviewTemplateSettingsFormResult {
  const scope = REVIEW_TEMPLATE_CANONICAL_SCOPE;
  const [drafts, setDrafts] = useState<Drafts>(emptyDrafts);
  const [baseline, setBaseline] = useState<Drafts>(emptyDrafts);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyBusy, setCopyBusy] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [copyGoal, setCopyGoal] = useState('');
  const [copyData, setCopyData] = useState<ReviewSuggestTemplateCopyResult | null>(null);

  const applyLoadedDrafts = useCallback((next: Drafts) => {
    setDrafts(next);
    setBaseline(cloneDrafts(next));
    const canonKeys = new Set(next[REVIEW_TEMPLATE_CANONICAL_SCOPE].map(d => d.key));
    setExpandedKey(prev => (prev && canonKeys.has(prev) ? prev : null));
  }, []);

  const replaceDrafts = useCallback((next: Drafts, opts?: { collapseKey?: string }) => {
    setDrafts(next);
    if (opts?.collapseKey) {
      setExpandedKey(prev => (prev === opts.collapseKey ? null : prev));
    }
  }, []);

  const dirtyScopes = useMemo(() => dirtyScopesOf(drafts, baseline), [baseline, drafts]);
  const dirty = dirtyScopes.length > 0;

  const onToggleExpand = useCallback((key: string) => {
    setExpandedKey(prev => (prev === key ? null : key));
  }, []);

  const onOpenAddDimension = useCallback(() => {
    setEditor({ mode: 'dimension', dimensionKey: '', columnKey: null, title: '', placeholder: '' });
  }, []);

  const onOpenEditDimension = useCallback((dim: DraftDimension) => {
    setEditor({
      mode: 'dimension',
      dimensionKey: dim.key,
      columnKey: null,
      title: dim.title,
      placeholder: '',
    });
  }, []);

  const onOpenAddColumn = useCallback((dimKey: string) => {
    setEditor({ mode: 'column', dimensionKey: dimKey, columnKey: null, title: '', placeholder: '' });
  }, []);

  const onOpenEditColumn = useCallback((dimKey: string, col: DraftColumn) => {
    setEditor({
      mode: 'column',
      dimensionKey: dimKey,
      columnKey: col.key,
      title: col.title,
      placeholder: col.placeholder,
    });
  }, []);

  const onChangeEditorTitle = useCallback((title: string) => {
    setEditor(prev => (prev ? { ...prev, title } : prev));
  }, []);

  const onChangeEditorPlaceholder = useCallback((placeholder: string) => {
    setEditor(prev => (prev ? { ...prev, placeholder } : prev));
  }, []);

  const onCloseEditor = useCallback(() => setEditor(null), []);

  const markDimensionRemoved = useCallback(
    (dim: DraftDimension): Drafts | null => {
      if (dim.builtin) return null;
      return markDimensionRemovedAcrossScopes(drafts, dim.key);
    },
    [drafts],
  );

  const markColumnRemoved = useCallback(
    (dimKey: string, col: DraftColumn): Drafts | null => {
      if (col.builtin) return null;
      return markColumnRemovedAcrossScopes(drafts, dimKey, col.key);
    },
    [drafts],
  );

  const onCommitEditor = useCallback(() => {
    if (!editor) return;
    const result = commitEditorToDrafts(drafts, editor);
    if (!result.ok) {
      Alert.alert('无法保存', '请填写名称');
      return;
    }
    setDrafts(result.drafts);
    if (result.expandKey) setExpandedKey(result.expandKey);
    setEditor(null);
  }, [drafts, editor]);

  const onOpenCopy = useCallback(() => {
    setCopyError(null);
    setCopyData(null);
    setCopyOpen(true);
  }, []);

  const onCloseCopy = useCallback(() => setCopyOpen(false), []);

  const onApplyCopyColumn = useCallback((col: ReviewTemplateCopyColumn) => {
    setDrafts(prev => {
      const result = applyCopyColumnToDrafts(prev, col);
      if (!result.matched) {
        const dimTitle = col.dimension_title.trim();
        if (dimTitle) toast.info(`未找到维度「${dimTitle}」，请核对标题`);
        return prev;
      }
      toast.success(`已写入「${result.dimTitle}」占位文案（未保存）`);
      return result.drafts;
    });
  }, []);

  const onApplyAllCopy = useCallback(() => {
    if (!copyData?.columns.length) return;
    setDrafts(prev => {
      let next = prev;
      let lastTitle = '';
      for (const col of copyData.columns) {
        const result = applyCopyColumnToDrafts(next, col);
        if (result.matched) {
          next = result.drafts;
          lastTitle = result.dimTitle;
        }
      }
      if (lastTitle) toast.success('已全部写入草稿，记得点保存');
      return next;
    });
    setCopyOpen(false);
  }, [copyData]);

  const visibleDims = useMemo(
    () => drafts[REVIEW_TEMPLATE_CANONICAL_SCOPE].filter(d => !d.removed),
    [drafts],
  );
  const builtinDims = useMemo(() => visibleDims.filter(d => d.builtin), [visibleDims]);
  const customDims = useMemo(() => visibleDims.filter(d => !d.builtin), [visibleDims]);

  return {
    scope,
    drafts,
    baseline,
    expandedKey,
    editor,
    copyOpen,
    copyBusy,
    copyError,
    copyData,
    copyGoal,
    dirtyScopes,
    dirty,
    visibleDims,
    builtinDims,
    customDims,
    applyLoadedDrafts,
    replaceDrafts,
    onToggleExpand,
    onOpenAddDimension,
    onOpenEditDimension,
    onOpenAddColumn,
    onOpenEditColumn,
    markDimensionRemoved,
    markColumnRemoved,
    onChangeEditorTitle,
    onChangeEditorPlaceholder,
    onCloseEditor,
    onCommitEditor,
    onOpenCopy,
    onCloseCopy,
    onChangeCopyGoal: setCopyGoal,
    setCopyBusy,
    setCopyError,
    setCopyData,
    onApplyCopyColumn,
    onApplyAllCopy,
  };
}
