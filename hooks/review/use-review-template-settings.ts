/**
 * 复盘模板设置业务 Hook（2.F.3）：只组装 form + load/save/AI。
 * 表单态 → use-review-template-settings-form；落库/建议 → review-template-settings-persist；
 * 草稿纯规则 → review-template-settings-draft。无 JSX；无散落 repository 直连。
 */
import {
  dimensionIcon,
  type DraftColumn,
  type DraftDimension,
  type Drafts,
  type EditorState,
} from '@/hooks/review/review-template-settings-draft';
import {
  loadReviewTemplateDrafts,
  persistReviewTemplateDrafts,
  suggestReviewTemplateCopyForScope,
} from '@/hooks/review/review-template-settings-persist';
import { useReviewTemplateSettingsForm } from '@/hooks/review/use-review-template-settings-form';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import type { ReviewSuggestTemplateCopyResult, ReviewTemplateCopyColumn } from '@/lib/ai-api-client';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import type { ReviewBuiltinModuleKey } from '@/lib/repositories/insights/review-template-defaults';
import type { ReviewTemplateScope } from '@/lib/repositories/insights/review-template.types';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefreshControlProps } from 'react-native';
import { Keyboard, Platform } from 'react-native';
import type { KeyboardEvent } from 'react-native';
import type { MaterialIcons } from '@expo/vector-icons';

const PAGE_API_KEY = 'review-template-settings';

type DimensionIconName = React.ComponentProps<typeof MaterialIcons>['name'];

export type { DraftColumn, DraftDimension, Drafts, EditorState };

export type ReviewTemplateSettingsModel = {
  scope: ReviewTemplateScope;
  loading: boolean;
  saving: boolean;
  drafts: Drafts;
  expandedKey: string | null;
  editor: EditorState | null;
  modalKeyboardInset: number;
  copyOpen: boolean;
  copyBusy: boolean;
  copyError: string | null;
  copyData: ReviewSuggestTemplateCopyResult | null;
  copyGoal: string;
  dirtyScopes: ReviewTemplateScope[];
  dirty: boolean;
  refreshControl: React.ReactElement<RefreshControlProps>;
  visibleDims: DraftDimension[];
  builtinDims: DraftDimension[];
  customDims: DraftDimension[];
  dimensionIcon: (builtinKey: ReviewBuiltinModuleKey | null, isCustom: boolean) => DimensionIconName;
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
  onSave: () => void;
  onBack: () => void;
  onOpenCopy: () => void;
  onCloseCopy: () => void;
  onChangeCopyGoal: (goal: string) => void;
  onRunSuggestCopy: () => void;
  onApplyCopyColumn: (col: ReviewTemplateCopyColumn) => void;
  onApplyAllCopy: () => void;
};

export function useReviewTemplateSettings(
  scopeParam: string | undefined,
  router: { back: () => void },
): ReviewTemplateSettingsModel {
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const form = useReviewTemplateSettingsForm(scopeParam);
  const {
    applyLoadedDrafts,
    replaceDrafts,
    markDimensionRemoved,
    markColumnRemoved,
    dirty,
    drafts,
    baseline,
    copyGoal,
    editor,
    setCopyBusy,
    setCopyError,
    setCopyData,
  } = form;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalKeyboardInset, setModalKeyboardInset] = useState(0);
  const skipFocusReloadRef = useRef(false);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    if (editor == null) {
      setModalKeyboardInset(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e: KeyboardEvent) =>
      setModalKeyboardInset(Math.max(0, Math.round(e.endCoordinates.height)));
    const onHide = () => setModalKeyboardInset(0);
    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [editor]);

  const loadDrafts = useCallback(
    async (forceRefresh = false, silent = false) => {
      if (!silent) setLoading(true);
      try {
        await wrapLoad(async () => {
          const next = await loadReviewTemplateDrafts();
          applyLoadedDrafts(next);
        }, forceRefresh);
      } catch {
        Alert.alert('加载失败', '请稍后重试');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [applyLoadedDrafts, wrapLoad],
  );

  const refreshDrafts = useCallback(
    async (forceRefresh?: boolean) => {
      if (dirtyRef.current) return;
      await loadDrafts(forceRefresh ?? false);
    },
    [loadDrafts],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, refreshDrafts);

  useFocusEffect(
    useCallback(() => {
      if (skipFocusReloadRef.current) {
        skipFocusReloadRef.current = false;
        return;
      }
      if (dirtyRef.current) return;
      void loadDrafts();
    }, [loadDrafts]),
  );

  const persistDraftsNow = useCallback(
    async (next: Drafts, successMsg: string): Promise<boolean> => {
      setSaving(true);
      try {
        await persistReviewTemplateDrafts(next, baseline);
        skipFocusReloadRef.current = true;
        await loadDrafts(false, true);
        toast.success(successMsg);
        return true;
      } catch (e) {
        toast.error(toUserMessage(e, '保存失败，请稍后重试'));
        // 落库失败：重载磁盘真相，避免 UI 卡在「已删未提交」
        skipFocusReloadRef.current = true;
        await loadDrafts(false, true).catch(() => undefined);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [baseline, loadDrafts],
  );

  const saveDrafts = useCallback(async (): Promise<boolean> => {
    return persistDraftsNow(drafts, '模板已保存');
  }, [drafts, persistDraftsNow]);

  const savingRef = useRef(false);
  savingRef.current = saving;

  const onDeleteDimension = useCallback(
    (dim: DraftDimension) => {
      if (savingRef.current) return;
      if (dim.builtin) {
        Alert.alert('无法删除', '内置维度不可删除或改名。');
        return;
      }
      Alert.alert(
        '删除维度',
        `确定删除「${dim.title}」及其下全部栏目？将立即同步到日 / 周 / 月。`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '删除',
            style: 'destructive',
            onPress: () => {
              if (savingRef.current) return;
              const next = markDimensionRemoved(dim);
              if (!next) return;
              replaceDrafts(next, { collapseKey: dim.key });
              void persistDraftsNow(next, '维度已删除');
            },
          },
        ],
      );
    },
    [markDimensionRemoved, persistDraftsNow, replaceDrafts],
  );

  const onDeleteColumn = useCallback(
    (dimKey: string, col: DraftColumn) => {
      if (savingRef.current) return;
      if (col.builtin) {
        Alert.alert('无法删除', '内置栏目不可删除。');
        return;
      }
      Alert.alert('删除栏目', `确定删除「${col.title}」？将立即同步到日 / 周 / 月。`, [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            if (savingRef.current) return;
            const next = markColumnRemoved(dimKey, col);
            if (!next) return;
            replaceDrafts(next);
            void persistDraftsNow(next, '栏目已删除');
          },
        },
      ]);
    },
    [markColumnRemoved, persistDraftsNow, replaceDrafts],
  );

  const onBack = useCallback(() => {
    if (!dirty) {
      router.back();
      return;
    }
    Alert.alert('有未保存的修改', '离开前如何处理模板改动？', [
      { text: '继续编辑', style: 'cancel' },
      {
        text: '放弃修改',
        style: 'destructive',
        onPress: () => router.back(),
      },
      {
        text: '保存并返回',
        onPress: () => {
          void saveDrafts().then(ok => {
            if (ok) router.back();
          });
        },
      },
    ]);
  }, [dirty, router, saveDrafts]);

  const onSave = useCallback(() => {
    void saveDrafts();
  }, [saveDrafts]);

  const runSuggestTemplateCopy = useCallback(async () => {
    setCopyBusy(true);
    setCopyError(null);
    try {
      const r = await suggestReviewTemplateCopyForScope({
        drafts,
        userGoal: copyGoal,
      });
      if (!r.ok) {
        setCopyData(null);
        setCopyError(r.error);
        return;
      }
      setCopyData(r.data);
    } catch (e) {
      console.warn('review template copy suggest', e);
      setCopyData(null);
      setCopyError(toUserMessage(e, '模板文案建议失败，请稍后重试'));
    } finally {
      setCopyBusy(false);
    }
  }, [copyGoal, drafts, setCopyBusy, setCopyData, setCopyError]);

  return {
    scope: form.scope,
    loading,
    saving,
    drafts: form.drafts,
    expandedKey: form.expandedKey,
    editor: form.editor,
    modalKeyboardInset,
    copyOpen: form.copyOpen,
    copyBusy: form.copyBusy,
    copyError: form.copyError,
    copyData: form.copyData,
    copyGoal: form.copyGoal,
    dirtyScopes: form.dirtyScopes,
    dirty: form.dirty,
    refreshControl,
    visibleDims: form.visibleDims,
    builtinDims: form.builtinDims,
    customDims: form.customDims,
    dimensionIcon,
    onToggleExpand: form.onToggleExpand,
    onOpenAddDimension: form.onOpenAddDimension,
    onOpenEditDimension: form.onOpenEditDimension,
    onOpenAddColumn: form.onOpenAddColumn,
    onOpenEditColumn: form.onOpenEditColumn,
    onDeleteDimension,
    onDeleteColumn,
    onChangeEditorTitle: form.onChangeEditorTitle,
    onChangeEditorPlaceholder: form.onChangeEditorPlaceholder,
    onCloseEditor: form.onCloseEditor,
    onCommitEditor: form.onCommitEditor,
    onSave,
    onBack,
    onOpenCopy: form.onOpenCopy,
    onCloseCopy: form.onCloseCopy,
    onChangeCopyGoal: form.onChangeCopyGoal,
    onRunSuggestCopy: () => void runSuggestTemplateCopy(),
    onApplyCopyColumn: form.onApplyCopyColumn,
    onApplyAllCopy: form.onApplyAllCopy,
  };
}
