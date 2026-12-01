/**
 * 复盘模板设置：表单态（2.F.3）。
 * scope / drafts / editor / expand / 删除与提交 / AI 文案写入草稿。
 * 加载/保存/AI 请求在 persist + 主 Hook；本 Hook 无 repository 直连。
 */
import {
  applyCopyColumnToDims,
  cloneDrafts,
  commitEditorToDims,
  dirtyScopesOf,
  emptyDrafts,
  markColumnRemoved,
  markDimensionRemoved,
  normalizeScope,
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
  onChangeScope: (next: ReviewTemplateScope) => void;
  onToggleExpand: (key: string) => void;
  onOpenAddDimension: () => void;
  onOpenEditDimension: (dim: DraftDimension) => void;
  onOpenAddColumn: (dimKey: string) => void;
  onOpenEditColumn: (dimKey: string, col: DraftColumn) => void;
  onDeleteDimension: (dim: DraftDimension) => void;
  onDeleteColumn: (dimKey: string, col: DraftColumn) => void;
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
  scopeParam: string | undefined,
): UseReviewTemplateSettingsFormResult {
  const [scope, setScope] = useState<ReviewTemplateScope>(() => normalizeScope(scopeParam));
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
    const allKeys = new Set(
      (['daily', 'weekly', 'monthly'] as const).flatMap(s => next[s].map(d => d.key)),
    );
    setExpandedKey(prev => (prev && allKeys.has(prev) ? prev : null));
  }, []);

  const mutateScope = useCallback(
    (target: ReviewTemplateScope, fn: (dims: DraftDimension[]) => DraftDimension[]) => {
      setDrafts(prev => ({ ...prev, [target]: fn(prev[target]) }));
    },
    [],
  );

  const dirtyScopes = useMemo(() => dirtyScopesOf(drafts, baseline), [baseline, drafts]);
  const dirty = dirtyScopes.length > 0;

  const onChangeScope = useCallback((next: ReviewTemplateScope) => {
    setScope(next);
    setExpandedKey(null);
  }, []);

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

  const onDeleteDimension = useCallback(
    (dim: DraftDimension) => {
      if (dim.builtin) {
        Alert.alert('无法删除', '内置维度不可删除或改名。');
        return;
      }
      Alert.alert('删除维度', `确定删除「${dim.title}」及其下全部栏目？`, [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            mutateScope(scope, dims => markDimensionRemoved(dims, dim.key));
            setExpandedKey(prev => (prev === dim.key ? null : prev));
          },
        },
      ]);
    },
    [mutateScope, scope],
  );

  const onDeleteColumn = useCallback(
    (dimKey: string, col: DraftColumn) => {
      if (col.builtin) {
        Alert.alert('无法删除', '内置栏目不可删除。');
        return;
      }
      Alert.alert('删除栏目', `确定删除「${col.title}」？`, [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            mutateScope(scope, dims => markColumnRemoved(dims, dimKey, col.key));
          },
        },
      ]);
    },
    [mutateScope, scope],
  );

  const onCommitEditor = useCallback(() => {
    if (!editor) return;
    const result = commitEditorToDims(drafts[scope], editor);
    if (!result.ok) {
      Alert.alert('无法保存', '请填写名称');
      return;
    }
    mutateScope(scope, () => result.dims);
    if (result.expandKey) setExpandedKey(result.expandKey);
    setEditor(null);
  }, [drafts, editor, mutateScope, scope]);

  const onOpenCopy = useCallback(() => {
    setCopyError(null);
    setCopyData(null);
    setCopyOpen(true);
  }, []);

  const onCloseCopy = useCallback(() => setCopyOpen(false), []);

  const onApplyCopyColumn = useCallback(
    (col: ReviewTemplateCopyColumn) => {
      const result = applyCopyColumnToDims(drafts[scope], col);
      if (!result.matched) {
        const dimTitle = col.dimension_title.trim();
        if (dimTitle) toast.info(`未找到维度「${dimTitle}」，请核对标题`);
        return;
      }
      mutateScope(scope, () => result.dims);
      toast.success(`已写入「${result.dimTitle}」占位文案（未保存）`);
    },
    [drafts, mutateScope, scope],
  );

  const onApplyAllCopy = useCallback(() => {
    if (!copyData?.columns.length) return;
    for (const col of copyData.columns) {
      onApplyCopyColumn(col);
    }
    setCopyOpen(false);
    toast.success('已全部写入草稿，记得点保存');
  }, [copyData, onApplyCopyColumn]);

  const visibleDims = useMemo(() => drafts[scope].filter(d => !d.removed), [drafts, scope]);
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
    onChangeScope,
    onToggleExpand,
    onOpenAddDimension,
    onOpenEditDimension,
    onOpenAddColumn,
    onOpenEditColumn,
    onDeleteDimension,
    onDeleteColumn,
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
