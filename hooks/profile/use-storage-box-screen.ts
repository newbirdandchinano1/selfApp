/**
 * 收纳箱页状态（无 JSX）：列表 / 详情 / 表单 / 分类管理 / Agent 司库。
 */
import { askStorageBoxAgent } from '@/hooks/profile/storage-box-ai-entity-writes';
import {
  addStorageBoxCategory,
  deleteStorageBoxCategory,
  deleteStorageBoxItem,
  loadStorageBoxScreenData,
  renameStorageBoxCategory,
  upsertStorageBoxItem,
} from '@/hooks/profile/storage-box-entity-writes';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { STORAGE_BOX_ALL_ID } from '@/lib/profile/storage-box-defaults';
import {
  filterStorageBoxItems,
  getStorageBoxCategoryMeta,
} from '@/lib/profile/storage-box-query';
import type {
  StorageBoxCategory,
  StorageBoxFormDraft,
  StorageBoxItem,
  StorageBoxOverlay,
} from '@/lib/profile/storage-box-types';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type StorageBoxAiMessage = { id: string; role: 'user' | 'ai'; text: string };

export type StorageBoxScreenModel = ReturnType<typeof useStorageBoxScreen>;

const EMPTY_DRAFT = (category: string): StorageBoxFormDraft => ({
  id: null,
  name: '',
  location: '',
  category,
  notes: '',
  image_uri: '',
});

export function useStorageBoxScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fold, palette, isDark, fonts } = useFoldTheme();

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<StorageBoxCategory[]>([]);
  const [items, setItems] = useState<StorageBoxItem[]>([]);
  const [activeCategory, setActiveCategory] = useState(STORAGE_BOX_ALL_ID);
  const [searchQuery, setSearchQuery] = useState('');
  const [overlay, setOverlay] = useState<StorageBoxOverlay>('none');
  /** 详情快照：关闭 Modal 时不要立刻清，避免内容被卸掉导致闪退 */
  const [detailItem, setDetailItem] = useState<StorageBoxItem | null>(null);
  const [formDraft, setFormDraft] = useState<StorageBoxFormDraft>(() =>
    EMPTY_DRAFT('数码配件'),
  );
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [aiMessages, setAiMessages] = useState<StorageBoxAiMessage[]>([
    {
      id: 'welcome',
      role: 'ai',
      text: '你好！我是收纳司库。可以直接问我某件东西放在哪、某类还有哪些，或让我帮你整理台账。',
    },
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const aiSessionIdRef = useRef<string | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  /** 详情 Modal 内确认：禁止再叠 AppDialogHost（也是 Modal），否则要点返回才看见提示框 */
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const bundle = await loadStorageBoxScreenData();
      setCategories(bundle.categories);
      setItems(bundle.items);
    } catch (e) {
      toast.error(toUserMessage(e, '加载收纳箱失败'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filteredItems = useMemo(
    () => filterStorageBoxItems(items, { categoryId: activeCategory, query: searchQuery }),
    [items, activeCategory, searchQuery],
  );

  const detailMeta = useMemo(
    () => (detailItem ? getStorageBoxCategoryMeta(categories, detailItem.category) : null),
    [categories, detailItem],
  );

  const manageableCategories = useMemo(
    () => categories.filter(c => c.id !== STORAGE_BOX_ALL_ID),
    [categories],
  );

  const openDetail = useCallback(
    (id: string) => {
      const item = items.find(i => i.id === id) ?? null;
      if (!item) return;
      setDetailItem(item);
      setOverlay('detail');
    },
    [items],
  );

  const closeOverlay = useCallback(() => {
    setOverlay('none');
    setDeleteConfirmOpen(false);
    setDeleteBusy(false);
    setEditingCatId(null);
    setEditCatName('');
  }, []);

  const openForm = useCallback(
    (editItem: StorageBoxItem | null) => {
      if (editItem) {
        setFormDraft({
          id: editItem.id,
          name: editItem.name,
          location: editItem.location,
          category: editItem.category,
          notes: editItem.notes,
          image_uri: editItem.image_uri || '',
        });
      } else {
        const fallback =
          activeCategory !== STORAGE_BOX_ALL_ID
            ? activeCategory
            : manageableCategories[0]?.id ?? '数码配件';
        setFormDraft(EMPTY_DRAFT(fallback));
      }
      setOverlay('form');
    },
    [activeCategory, manageableCategories],
  );

  const openFormFromDetail = useCallback(() => {
    if (!detailItem) return;
    setDeleteConfirmOpen(false);
    openForm(detailItem);
  }, [detailItem, openForm]);

  const patchForm = useCallback((patch: Partial<StorageBoxFormDraft>) => {
    setFormDraft(prev => ({ ...prev, ...patch }));
  }, []);

  const pickFormImage = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('权限不足', '需要相册权限才能上传物品图片');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.88,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      patchForm({ image_uri: result.assets[0].uri });
    }
  }, [patchForm]);

  const clearFormImage = useCallback(() => {
    patchForm({ image_uri: '' });
  }, [patchForm]);

  const saveForm = useCallback(async () => {
    if (formSaving) return;
    setFormSaving(true);
    try {
      const next = await upsertStorageBoxItem(items, formDraft);
      setItems(next);
      if (formDraft.id) {
        const updated = next.find(i => i.id === formDraft.id) ?? null;
        setDetailItem(updated);
      }
      toast.success(formDraft.id ? '物品信息已更新' : '已添加到收纳箱');
      closeOverlay();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败'));
    } finally {
      setFormSaving(false);
    }
  }, [closeOverlay, formDraft, formSaving, items]);

  const confirmDeleteItem = useCallback(() => {
    if (!detailItem || deleteBusy) return;
    setDeleteConfirmOpen(true);
  }, [deleteBusy, detailItem]);

  const cancelDeleteItem = useCallback(() => {
    if (deleteBusy) return;
    setDeleteConfirmOpen(false);
  }, [deleteBusy]);

  const executeDeleteItem = useCallback(() => {
    if (!detailItem || deleteBusy) return;
    const deletingId = detailItem.id;
    setDeleteBusy(true);
    void (async () => {
      try {
        const next = await deleteStorageBoxItem(items, deletingId);
        setItems(next);
        toast.success('已删除该物品');
        closeOverlay();
      } catch (e) {
        toast.error(toUserMessage(e, '删除失败'));
        setDeleteBusy(false);
        setDeleteConfirmOpen(false);
      }
    })();
  }, [closeOverlay, deleteBusy, detailItem, items]);

  const openCatMgr = useCallback(() => {
    setNewCatName('');
    setEditingCatId(null);
    setEditCatName('');
    setOverlay('catMgr');
  }, []);

  const submitNewCategory = useCallback(async () => {
    try {
      const next = await addStorageBoxCategory(categories, newCatName);
      setCategories(next);
      setNewCatName('');
      toast.success(`已添加分类「${newCatName.trim()}」`);
    } catch (e) {
      toast.error(toUserMessage(e, '添加失败'));
    }
  }, [categories, newCatName]);

  const startEditCategory = useCallback((cat: StorageBoxCategory) => {
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
  }, []);

  const cancelEditCategory = useCallback(() => {
    setEditingCatId(null);
    setEditCatName('');
  }, []);

  const saveEditCategory = useCallback(async () => {
    if (!editingCatId) return;
    try {
      const result = await renameStorageBoxCategory({
        categories,
        items,
        oldId: editingCatId,
        newNameRaw: editCatName,
        activeCategory,
      });
      setCategories(result.categories);
      setItems(result.items);
      setActiveCategory(result.activeCategory);
      setEditingCatId(null);
      setEditCatName('');
      toast.success('分类名称已更新');
    } catch (e) {
      toast.error(toUserMessage(e, '更新失败'));
    }
  }, [activeCategory, categories, editCatName, editingCatId, items]);

  const confirmDeleteCategory = useCallback(
    (catId: string) => {
      Alert.alert('删除分类', '该分类下的物品将移至其他分类，确定删除？', [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                const result = await deleteStorageBoxCategory({
                  categories,
                  items,
                  catId,
                  activeCategory,
                });
                setCategories(result.categories);
                setItems(result.items);
                setActiveCategory(result.activeCategory);
                toast.success(
                  result.movedCount > 0
                    ? `已删除，${result.movedCount} 件物品已移至「${result.fallbackName}」`
                    : '已删除该分类',
                );
              } catch (e) {
                toast.error(toUserMessage(e, '删除失败'));
              }
            })();
          },
        },
      ]);
    },
    [activeCategory, categories, items],
  );

  const openAi = useCallback(() => setOverlay('ai'), []);

  const askAi = useCallback(
    async (questionRaw?: string) => {
      const question = (questionRaw ?? aiInput).trim();
      if (!question || aiBusy) return;
      setAiBusy(true);
      setAiInput('');
      const userMsg: StorageBoxAiMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: question,
      };
      // history 不含本轮 user（由 message 字段单独传）
      const priorForApi = aiMessages;
      setAiMessages(prev => [...prev, userMsg]);
      try {
        const result = await askStorageBoxAgent({
          question,
          categories,
          items,
          priorMessages: priorForApi,
          sessionId: aiSessionIdRef.current,
        });
        if (result.sessionId) aiSessionIdRef.current = result.sessionId;
        setAiMessages(prev => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'ai', text: result.reply },
        ]);
      } catch (e) {
        setAiMessages(prev => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'ai',
            text: toUserMessage(e, '司库暂时没答上来，请稍后再试。'),
          },
        ]);
      } finally {
        setAiBusy(false);
      }
    },
    [aiBusy, aiInput, aiMessages, categories, items],
  );

  const categoryCount = useCallback(
    (catId: string) => items.filter(i => i.category === catId).length,
    [items],
  );

  return {
    fold,
    palette,
    isDark,
    fonts,
    insets,
    loading,
    categories,
    manageableCategories,
    items,
    filteredItems,
    itemCount: items.length,
    activeCategory,
    setActiveCategory,
    searchQuery,
    setSearchQuery,
    overlay,
    detailItem,
    detailMeta,
    formDraft,
    patchForm,
    formSaving,
    pickFormImage,
    clearFormImage,
    formTitle: formDraft.id ? '编辑物品' : '添加新物品',
    newCatName,
    setNewCatName,
    editingCatId,
    editCatName,
    setEditCatName,
    aiMessages,
    aiInput,
    setAiInput,
    aiBusy,
    categoryCount,
    getCategoryMeta: (id: string) => getStorageBoxCategoryMeta(categories, id),
    onBack: () => router.back(),
    openDetail,
    closeOverlay,
    openForm: () => openForm(null),
    openFormFromDetail,
    saveForm,
    confirmDeleteItem,
    deleteConfirmOpen,
    deleteBusy,
    cancelDeleteItem,
    executeDeleteItem,
    openCatMgr,
    submitNewCategory,
    startEditCategory,
    cancelEditCategory,
    saveEditCategory,
    confirmDeleteCategory,
    openAi,
    askAi,
    aiQuickPrompts: ['我的充电头放在哪？', '护照什么时候过期？', '我有哪些医药用品？'] as const,
  };
}
