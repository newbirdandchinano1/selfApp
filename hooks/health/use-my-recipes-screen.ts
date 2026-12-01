/**
 * my-recipes 业务 Hook（2.G.6）：无 JSX。
 */
import { recipeGlassTabBarContentInset } from '@/hooks/ui/glass-tab-bar-inset';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { loadProfileRecipes } from '@/hooks/health/recipes-entity-writes';
import {
  addRecipeToBasket,
  loadRecipeBasketStore,
} from '@/lib/home/recipe-basket';
import { recipeSelectionHaptic } from '@/lib/home/recipe-haptic';
import { getRecipePalette } from '@/lib/home/recipe-theme';
import {
  forgetRecipeCategoryMeta,
  loadRecipeCategoryMeta,
  registerRecipeCategoryMeta,
  sortCategoriesByMeta,
  type RecipeCategoryMetaStore,
} from '@/lib/home/recipe-category-meta';
import {
  createRecipeCategory,
  deleteRecipe,
  deleteRecipeCategory,
  loadRecipeStore,
  recipeListPreviewTitle,
  renameRecipeCategory,
  type RecipeCategory,
  type RecipeItem,
  type RecipeStore,
} from '@/lib/home/recipes';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_API_KEY = 'my-recipes';
const ALL_CATEGORY = '__all__';
const SIDEBAR_W = 76;

type SortKey = 'added' | 'edited' | 'cooked' | 'most' | 'name';
type FilterKey = 'all' | 'photo' | 'steps' | 'ingredients';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'added', label: '最近添加' },
  { key: 'edited', label: '最近编辑' },
  { key: 'cooked', label: '最近制作' },
  { key: 'most', label: '做过最多' },
  { key: 'name', label: '按名称排序' },
];


export type MyRecipesScreenModel = Record<string, any>;

export function useMyRecipesScreen(): MyRecipesScreenModel {

  const router = useRouter();
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const p = getRecipePalette(colorScheme);
  const pageBg = p.bg;

  const [store, setStore] = useState<RecipeStore | null>(null);
  const [categoryMeta, setCategoryMeta] = useState<RecipeCategoryMetaStore>({
    version: 1,
    order: [],
    icons: {},
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState(ALL_CATEGORY);
  const [sortKey, setSortKey] = useState<SortKey>('edited');
  const [filterKey, setFilterKey] = useState<FilterKey>('all');
  const [editMode, setEditMode] = useState(false);
  const [basketCount, setBasketCount] = useState(0);
  const [basketIds, setBasketIds] = useState<Set<string>>(() => new Set());
  const [basketBusyId, setBasketBusyId] = useState<string | null>(null);

  const [categoryModal, setCategoryModal] = useState<'create' | 'rename' | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryNameDraft, setCategoryNameDraft] = useState('');
  const [categorySaving, setCategorySaving] = useState(false);

  const reloadBasket = useCallback(async () => {
    try {
      const basket = await loadRecipeBasketStore();
      setBasketCount(basket.items.length);
      setBasketIds(new Set(basket.items.map(i => i.recipeId)));
    } catch {
      /* ignore — 列表仍可用 */
    }
  }, []);

  const reload = useCallback(
    async (forceRefresh = false) => {
      try {
        await wrapLoad(async () => {
          await loadProfileRecipes({ serverFallback: true });
          const [s, meta] = await Promise.all([loadRecipeStore(), loadRecipeCategoryMeta()]);
          setStore(s);
          setCategoryMeta(meta);
        }, forceRefresh);
        await reloadBasket();
      } catch {
        Alert.alert('加载失败', '请稍后重试');
        setStore({ version: 2, categories: [], recipes: [] });
      } finally {
        setLoading(false);
      }
    },
    [reloadBasket, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    useCallback(() => {
      void reload();
      void reloadBasket();
    }, [reload, reloadBasket]),
  );

  const categories = useMemo(() => {
    if (!store) return [];
    return sortCategoriesByMeta(store.categories, categoryMeta);
  }, [store, categoryMeta]);

  const filteredRecipes = useMemo(() => {
    if (!store) return [];
    const q = search.trim().toLowerCase();
    let list = store.recipes.filter(r => {
      if (selectedCategoryId !== ALL_CATEGORY && r.category_id !== selectedCategoryId) return false;
      if (filterKey === 'photo' && !r.finished_image_uri) return false;
      if (filterKey === 'steps' && r.steps.length === 0) return false;
      if (filterKey === 'ingredients' && r.ingredients.length === 0) return false;
      if (!q) return true;
      if (r.title.toLowerCase().includes(q)) return true;
      if ((r.notes ?? '').toLowerCase().includes(q)) return true;
      if (r.ingredients.some(ing => `${ing.name} ${ing.amount} ${ing.remark ?? ''}`.toLowerCase().includes(q))) {
        return true;
      }
      if (r.steps.some(s => s.toLowerCase().includes(q))) return true;
      return false;
    });

    list = [...list].sort((a, b) => {
      if (sortKey === 'name') {
        return recipeListPreviewTitle(a).localeCompare(recipeListPreviewTitle(b), 'zh-CN');
      }
      if (sortKey === 'added') {
        return b.created_at.localeCompare(a.created_at);
      }
      if (sortKey === 'cooked') {
        const la = a.last_cooked_at ?? '';
        const lb = b.last_cooked_at ?? '';
        if (la !== lb) return lb.localeCompare(la);
        return (b.times_cooked ?? 0) - (a.times_cooked ?? 0);
      }
      if (sortKey === 'most') {
        const diff = (b.times_cooked ?? 0) - (a.times_cooked ?? 0);
        if (diff !== 0) return diff;
        const la = a.last_cooked_at ?? '';
        const lb = b.last_cooked_at ?? '';
        if (la !== lb) return lb.localeCompare(la);
        return b.updated_at.localeCompare(a.updated_at);
      }
      // edited — 最近编辑
      return b.updated_at.localeCompare(a.updated_at);
    });
    return list;
  }, [store, search, selectedCategoryId, sortKey, filterKey]);

  const openCreateCategory = useCallback(() => {
    setEditingCategoryId(null);
    setCategoryNameDraft('');
    setCategoryModal('create');
  }, []);

  const openRenameCategory = useCallback((cat: RecipeCategory) => {
    setEditingCategoryId(cat.id);
    setCategoryNameDraft(cat.name);
    setCategoryModal('rename');
  }, []);

  const closeCategoryModal = useCallback(() => {
    setCategoryModal(null);
    setEditingCategoryId(null);
    setCategoryNameDraft('');
  }, []);

  const saveCategoryModal = useCallback(async () => {
    const name = categoryNameDraft.trim();
    if (!name) {
      Alert.alert('提示', '请输入分类名称');
      return;
    }
    setCategorySaving(true);
    try {
      if (categoryModal === 'create') {
        const created = await createRecipeCategory(name);
        await registerRecipeCategoryMeta(created);
      } else if (categoryModal === 'rename' && editingCategoryId) {
        await renameRecipeCategory(editingCategoryId, name);
      }
      closeCategoryModal();
      await reload();
      toast.success('已保存');
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setCategorySaving(false);
    }
  }, [categoryModal, categoryNameDraft, closeCategoryModal, editingCategoryId, reload]);

  const onDeleteCategory = useCallback(
    (cat: RecipeCategory) => {
      const count = store?.recipes.filter(r => r.category_id === cat.id).length ?? 0;
      Alert.alert(
        '删除分类',
        count > 0
          ? `确定删除「${cat.name}」？该分类下 ${count} 道菜将一并删除。`
          : `确定删除「${cat.name}」？`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '删除',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                try {
                  await deleteRecipeCategory(cat.id);
                  await forgetRecipeCategoryMeta(cat.id);
                  if (selectedCategoryId === cat.id) setSelectedCategoryId(ALL_CATEGORY);
                  await reload();
                  toast.success('已删除');
                } catch (e) {
                  toast.error(toUserMessage(e, '删除失败，请稍后重试'));
                }
              })();
            },
          },
        ],
      );
    },
    [reload, selectedCategoryId, store?.recipes],
  );

  const onCategoryMenu = useCallback(
    (cat: RecipeCategory) => {
      Alert.alert(cat.name, undefined, [
        { text: '重命名', onPress: () => openRenameCategory(cat) },
        { text: '删除分类', style: 'destructive', onPress: () => onDeleteCategory(cat) },
        { text: '取消', style: 'cancel' },
      ]);
    },
    [onDeleteCategory, openRenameCategory],
  );

  const onDeleteRecipe = useCallback((row: RecipeItem) => {
    const title = recipeListPreviewTitle(row);
    Alert.alert('删除菜谱', `确定删除「${title}」？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteRecipe(row.id);
              setStore(prev => {
                if (!prev) return prev;
                return { ...prev, recipes: prev.recipes.filter(i => i.id !== row.id) };
              });
              toast.success('已删除');
            } catch (e) {
              toast.error(toUserMessage(e, '删除失败，请稍后重试'));
            }
          })();
        },
      },
    ]);
  }, []);

  const goNewRecipe = useCallback(
    (categoryId: string) => {
      router.push({ pathname: '/recipe-edit/[id]', params: { id: 'new', categoryId } });
    },
    [router],
  );

  const goView = useCallback(
    (recipeId: string) => {
      router.push({ pathname: '/recipe-view/[id]', params: { id: recipeId } });
    },
    [router],
  );

  const goBasket = useCallback(() => {
    router.push('/recipe-basket');
  }, [router]);

  const onAddToBasket = useCallback(
    (row: RecipeItem) => {
      if (basketBusyId) return;
      const title = recipeListPreviewTitle(row);
      const categoryName =
        store?.categories.find(c => c.id === row.category_id)?.name ?? '';
      setBasketBusyId(row.id);
      recipeSelectionHaptic();
      void (async () => {
        try {
          const { store: basket, alreadyAdded } = await addRecipeToBasket({
            recipeId: row.id,
            recipeTitle: title,
            categoryName,
          });
          setBasketCount(basket.items.length);
          setBasketIds(new Set(basket.items.map(i => i.recipeId)));
          toast.success(alreadyAdded ? '已在菜单篮中' : '已加入菜单篮');
        } catch (e) {
          toast.error(toUserMessage(e, '加入失败'));
        } finally {
          setBasketBusyId(null);
        }
      })();
    },
    [basketBusyId, store?.categories],
  );

  const onPressNew = useCallback(() => {
    if (categories.length === 0) {
      Alert.alert('先建分类', '新建菜谱前请先创建一个分类。', [
        { text: '取消', style: 'cancel' },
        { text: '新建分类', onPress: openCreateCategory },
      ]);
      return;
    }
    if (selectedCategoryId !== ALL_CATEGORY) {
      goNewRecipe(selectedCategoryId);
      return;
    }
    if (categories.length === 1) {
      goNewRecipe(categories[0].id);
      return;
    }
    Alert.alert(
      '选择分类',
      undefined,
      [
        ...categories.map(cat => ({
          text: cat.name,
          onPress: () => goNewRecipe(cat.id),
        })),
        { text: '取消', style: 'cancel' as const },
      ],
    );
  }, [categories, goNewRecipe, openCreateCategory, selectedCategoryId]);

  const onPressSort = useCallback(() => {
    Alert.alert('排序', undefined, [
      ...SORT_OPTIONS.map(opt => ({
        text: sortKey === opt.key ? `✓ ${opt.label}` : opt.label,
        onPress: () => setSortKey(opt.key),
      })),
      { text: '取消', style: 'cancel' },
    ]);
  }, [sortKey]);

  const onPressFilter = useCallback(() => {
    Alert.alert('筛选', undefined, [
      {
        text: filterKey === 'all' ? '✓ 全部' : '全部',
        onPress: () => setFilterKey('all'),
      },
      {
        text: filterKey === 'photo' ? '✓ 有成品图' : '有成品图',
        onPress: () => setFilterKey('photo'),
      },
      {
        text: filterKey === 'steps' ? '✓ 有步骤' : '有步骤',
        onPress: () => setFilterKey('steps'),
      },
      {
        text: filterKey === 'ingredients' ? '✓ 有食材' : '有食材',
        onPress: () => setFilterKey('ingredients'),
      },
      { text: '取消', style: 'cancel' },
    ]);
  }, [filterKey]);

  const hasCategories = categories.length > 0;
  const recipeCount = store?.recipes.length ?? 0;
  const showEmpty = !loading && !hasCategories;
  const filterActive = filterKey !== 'all';
  const sortLabel = SORT_OPTIONS.find(o => o.key === sortKey)?.label ?? '最近编辑';
  const tabBarInset = recipeGlassTabBarContentInset(insets.bottom);

  return {
    ALL_CATEGORY,
    SIDEBAR_W,
    SORT_OPTIONS,
    basketBusyId,
    basketCount,
    basketIds,
    categories,
    categoryMeta,
    categoryModal,
    categoryNameDraft,
    categorySaving,
    closeCategoryModal,
    editMode,
    filterActive,
    filterKey,
    filteredRecipes,
    goBasket,
    goNewRecipe,
    goView,
    hasCategories,
    loading,
    onAddToBasket,
    onCategoryMenu,
    onDeleteCategory,
    onDeleteRecipe,
    onPressFilter,
    onPressNew,
    onPressSort,
    openCreateCategory,
    openRenameCategory,
    p,
    pageBg,
    recipeCount,
    refreshControl,
    reload,
    saveCategoryModal,
    search,
    selectedCategoryId,
    setCategoryNameDraft,
    setEditMode,
    setSearch,
    setSelectedCategoryId,
    showEmpty,
    sortKey,
    sortLabel,
    store,
    tabBarInset,
  };
}
