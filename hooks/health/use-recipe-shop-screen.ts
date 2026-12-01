/**
 * recipe-shop 业务 Hook（2.G.6）：无 JSX。
 */
import { recipeGlassTabBarContentInset } from '@/hooks/ui/glass-tab-bar-inset';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { loadProfileRecipes } from '@/hooks/health/recipes-entity-writes';
import { loadRecipePlanStore, type RecipePlanStore } from '@/lib/home/recipe-plan';
import {
  buildShopList,
  clearRecipeShopState,
  dismissShopItems,
  loadRecipeShopState,
  setShopItemStatus,
  setShopItemsStatus,
  type RecipeShopState,
  type ShopItemStatus,
  type ShopListItem,
} from '@/lib/home/recipe-shop';
import { getRecipePalette } from '@/lib/home/recipe-theme';
import { loadRecipeStore, type RecipeStore } from '@/lib/home/recipes';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type RecipeShopScreenModel = Record<string, any>;

type ViewMode = 'recipe' | 'status';

export function useRecipeShopScreen(): RecipeShopScreenModel {
  const insets = useSafeAreaInsets();
  const p = getRecipePalette(useColorScheme());
  const tabBarInset = recipeGlassTabBarContentInset(insets.bottom);

  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<RecipePlanStore>({ version: 1, entries: [] });
  const [recipes, setRecipes] = useState<RecipeStore>({ version: 2, categories: [], recipes: [] });
  const [shopState, setShopState] = useState<RecipeShopState>({
    version: 1,
    overrides: {},
    addedRecipes: [],
    dismissedKeys: [],
  });

  const [viewMode, setViewMode] = useState<ViewMode>('status');
  const [batchMode, setBatchMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [aiPantryVisible, setAiPantryVisible] = useState(false);

  const reload = useCallback(async () => {
    try {
      await loadProfileRecipes({ serverFallback: true });
      const [planStore, recipeStore, state] = await Promise.all([
        loadRecipePlanStore(),
        loadRecipeStore(),
        loadRecipeShopState(),
      ]);
      setPlan(planStore);
      setRecipes(recipeStore);
      setShopState(state);
    } catch {
      toast.error('加载失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const items = useMemo(
    () => buildShopList(plan, recipes, shopState),
    [plan, recipes, shopState],
  );

  const byStatus = useMemo(() => {
    const map: Record<ShopItemStatus, ShopListItem[]> = {
      todo: [],
      stock: [],
      bought: [],
    };
    for (const it of items) map[it.status].push(it);
    return map;
  }, [items]);

  const byRecipe = useMemo(() => {
    const map = new Map<string, { title: string; items: ShopListItem[] }>();
    for (const it of items) {
      if (it.recipeTitles.length === 0) {
        const key = '__unknown__';
        let g = map.get(key);
        if (!g) {
          g = { title: '未关联菜谱', items: [] };
          map.set(key, g);
        }
        g.items.push(it);
        continue;
      }
      // 按首个来源菜谱分组；跨菜合并项会出现在第一道菜下
      const title = it.recipeTitles[0];
      const key = it.recipeIds[0] ?? title;
      let g = map.get(key);
      if (!g) {
        g = { title, items: [] };
        map.set(key, g);
      }
      g.items.push(it);
    }
    return [...map.values()].sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
  }, [items]);

  const toggleCollapse = useCallback((id: string) => {
    setCollapsed(prev => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const toggleSelect = useCallback((key: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const exitBatch = useCallback(() => {
    setBatchMode(false);
    setSelected(new Set());
  }, []);

  const allSelected = items.length > 0 && selected.size === items.length;

  const toggleSelectAll = useCallback(() => {
    if (items.length === 0) {
      toast.info('清单为空');
      return;
    }
    if (allSelected) {
      setSelected(new Set());
      return;
    }
    setSelected(new Set(items.map(it => it.key)));
  }, [allSelected, items]);

  const onToggleItem = useCallback(
    async (item: ShopListItem) => {
      if (batchMode) {
        toggleSelect(item.key);
        return;
      }
      // 待采购 → 已采购；已采购 / 库存 → 待采购（点圆圈勾选）
      const next: ShopItemStatus =
        item.status === 'todo' ? 'bought' : item.status === 'bought' ? 'todo' : 'todo';
      setBusy(true);
      try {
        const state = await setShopItemStatus(item.key, next);
        setShopState(state);
      } catch (e) {
        toast.error(toUserMessage(e, '更新失败'));
      } finally {
        setBusy(false);
      }
    },
    [batchMode, toggleSelect],
  );

  const onLongPressItem = useCallback((item: ShopListItem) => {
    Alert.alert(item.name, undefined, [
      {
        text: '标为待采购',
        onPress: () => {
          void setShopItemStatus(item.key, 'todo').then(setShopState).catch(e => {
            toast.error(toUserMessage(e, '更新失败'));
          });
        },
      },
      {
        text: '标为已有库存',
        onPress: () => {
          void setShopItemStatus(item.key, 'stock').then(setShopState).catch(e => {
            toast.error(toUserMessage(e, '更新失败'));
          });
        },
      },
      {
        text: '标为已采购',
        onPress: () => {
          void setShopItemStatus(item.key, 'bought').then(setShopState).catch(e => {
            toast.error(toUserMessage(e, '更新失败'));
          });
        },
      },
      { text: '取消', style: 'cancel' },
    ]);
  }, []);

  const applyBatchStatus = useCallback(
    (status: ShopItemStatus) => {
      const keys = [...selected];
      if (keys.length === 0) {
        toast.info('请先勾选项目');
        return;
      }
      void (async () => {
        setBusy(true);
        try {
          const state = await setShopItemsStatus(keys, status);
          setShopState(state);
          exitBatch();
          toast.success('已更新');
        } catch (e) {
          toast.error(toUserMessage(e, '更新失败'));
        } finally {
          setBusy(false);
        }
      })();
    },
    [exitBatch, selected],
  );

  const removeSelected = useCallback(() => {
    const keys = [...selected];
    if (keys.length === 0) {
      toast.info('请先勾选项目');
      return;
    }
    Alert.alert('移除选中', `将从采购清单移除已选的 ${keys.length} 项（不影响用餐计划）。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '移除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              setShopState(await dismissShopItems(keys));
              exitBatch();
              toast.success('已移除');
            } catch (e) {
              toast.error(toUserMessage(e, '移除失败'));
            } finally {
              setBusy(false);
            }
          })();
        },
      },
    ]);
  }, [exitBatch, selected]);

  const onClear = useCallback(() => {
    if (items.length === 0) {
      toast.info('清单为空');
      return;
    }
    // 批量勾选后点「清空」→ 只移除选中项
    if (batchMode && selected.size > 0) {
      removeSelected();
      return;
    }
    const keys = items.map(it => it.key);
    Alert.alert(
      '清空采购',
      '将清空当前采购清单（含计划汇总出的食材）。用餐计划本身不会删除。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '清空',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusy(true);
              try {
                setShopState(await clearRecipeShopState(keys));
                exitBatch();
                toast.success('已清空');
              } catch (e) {
                toast.error(toUserMessage(e, '清空失败'));
              } finally {
                setBusy(false);
              }
            })();
          },
        },
      ],
    );
  }, [batchMode, exitBatch, items, removeSelected, selected.size]);

  const hasSources = plan.entries.length > 0 || shopState.addedRecipes.length > 0;

  return {
    aiPantryVisible,
    allSelected,
    applyBatchStatus,
    batchMode,
    busy,
    byRecipe,
    byStatus,
    collapsed,
    exitBatch,
    hasSources,
    items,
    loading,
    onClear,
    onLongPressItem,
    onToggleItem,
    p,
    plan,
    recipes,
    reload,
    removeSelected,
    selected,
    setAiPantryVisible,
    setBatchMode,
    setViewMode,
    shopState,
    tabBarInset,
    toggleCollapse,
    toggleSelect,
    toggleSelectAll,
    viewMode,
  };
}
