/**
 * recipe-plan 业务 Hook（2.G.6）：无 JSX。
 */
import { recipeGlassTabBarContentInset } from '@/hooks/ui/glass-tab-bar-inset';
import { useCalendarToday } from '@/hooks/use-calendar-today';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { loadProfileRecipes } from '@/hooks/health/recipes-entity-writes';
import {
  addRecipePlanEntry,
  entriesForDate,
  loadRecipePlanStore,
  MEAL_SLOTS,
  plannedDatesInMonth,
  removeRecipePlanEntry,
  type RecipePlanEntry,
  type RecipePlanStore,
} from '@/lib/home/recipe-plan';
import { getRecipePalette } from '@/lib/home/recipe-theme';
import {
  loadRecipeStore,
  recipeListPreviewTitle,
  type RecipeCategory,
  type RecipeItem,
  type RecipeStore,
} from '@/lib/home/recipes';
import { refreshYmdFocusAfterLogicalDayChange } from '@/lib/tasks/tasks-logical-day';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type RecipePlanScreenModel = Record<string, any>;

const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;

type CalCell = { key: string; day: number | null; ymd: string | null };

function buildMonthGrid(year: number, monthIndex: number): CalCell[] {
  const first = new Date(year, monthIndex, 1);
  // JS: 0=Sun … 6=Sat → 周一为首：Mon=0 … Sun=6
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: CalCell[] = [];
  for (let i = 0; i < startPad; i += 1) {
    cells.push({ key: `pad-${i}`, day: null, ymd: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ymd = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ key: ymd, day: d, ymd });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ key: `tail-${cells.length}`, day: null, ymd: null });
  }
  return cells;
}

function categoryNameOf(
  store: RecipeStore | null,
  recipe: RecipeItem,
): string {
  if (!store) return '菜谱';
  return store.categories.find(c => c.id === recipe.category_id)?.name ?? '菜谱';
}


export function useRecipePlanScreen(): RecipePlanScreenModel {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const p = getRecipePalette(colorScheme);
  const tabBarInset = recipeGlassTabBarContentInset(insets.bottom);

  const { calendarTodayYmd: today, calendarTodayDate } = useCalendarToday();
  const [viewYear, setViewYear] = useState(() => calendarTodayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => calendarTodayDate.getMonth());
  const [selectedYmd, setSelectedYmd] = useState(today);
  const prevTodayRef = useRef(today);
  useEffect(() => {
    const prev = prevTodayRef.current;
    if (prev === today) return;
    prevTodayRef.current = today;
    setSelectedYmd((focusPrev) => refreshYmdFocusAfterLogicalDayChange(focusPrev, today, prev));
    setViewYear(calendarTodayDate.getFullYear());
    setViewMonth(calendarTodayDate.getMonth());
  }, [today, calendarTodayDate]);

  const [recipeStore, setRecipeStore] = useState<RecipeStore | null>(null);
  const [planStore, setPlanStore] = useState<RecipePlanStore>({ version: 1, entries: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [aiWeekVisible, setAiWeekVisible] = useState(false);

  const reload = useCallback(async () => {
    try {
      await loadProfileRecipes({ serverFallback: true });
      const [recipes, plan] = await Promise.all([loadRecipeStore(), loadRecipePlanStore()]);
      setRecipeStore(recipes);
      setPlanStore(plan);
    } catch {
      toast.error('加载失败，请稍后重试');
      setRecipeStore({ version: 2, categories: [], recipes: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const monthLabel = `${viewYear}年 ${viewMonth + 1}月`;
  const grid = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const plannedSet = useMemo(
    () => plannedDatesInMonth(planStore, viewYear, viewMonth),
    [planStore, viewYear, viewMonth],
  );

  const dayEntries = useMemo(
    () => entriesForDate(planStore, selectedYmd),
    [planStore, selectedYmd],
  );

  const categoryById = useMemo(() => {
    const map = new Map<string, RecipeCategory>();
    for (const c of recipeStore?.categories ?? []) map.set(c.id, c);
    return map;
  }, [recipeStore]);

  const searchHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q || !recipeStore) return [];
    return recipeStore.recipes
      .filter(r => {
        const title = recipeListPreviewTitle(r).toLowerCase();
        if (title.includes(q)) return true;
        return r.ingredients.some(ing => ing.name.toLowerCase().includes(q));
      })
      .slice(0, 8);
  }, [recipeStore, search]);

  const recommendations = useMemo(() => {
    if (!recipeStore) return [];
    const plannedIds = new Set(dayEntries.map(e => e.recipeId));
    return [...recipeStore.recipes]
      .filter(r => !plannedIds.has(r.id))
      .sort((a, b) => {
        const la = a.last_cooked_at ?? '';
        const lb = b.last_cooked_at ?? '';
        if (la !== lb) return lb.localeCompare(la);
        return b.updated_at.localeCompare(a.updated_at);
      })
      .slice(0, 12);
  }, [recipeStore, dayEntries]);

  const shiftMonth = useCallback((delta: number) => {
    setViewMonth(m => {
      const next = new Date(viewYear, m + delta, 1);
      setViewYear(next.getFullYear());
      return next.getMonth();
    });
  }, [viewYear]);

  const pickSlotAndAdd = useCallback(
    (recipe: RecipeItem) => {
      const title = recipeListPreviewTitle(recipe);
      Alert.alert(
        `加入计划 · ${title}`,
        selectedYmd === today ? '安排到今天哪一餐？' : `安排到 ${selectedYmd} 哪一餐？`,
        [
          ...MEAL_SLOTS.map(s => ({
            text: s.label,
            onPress: () => {
              void (async () => {
                setBusyId(recipe.id);
                try {
                  await addRecipePlanEntry({
                    date: selectedYmd,
                    slot: s.key,
                    recipeId: recipe.id,
                    recipeTitle: title,
                  });
                  const plan = await loadRecipePlanStore();
                  setPlanStore(plan);
                  setSearch('');
                  toast.success(`已加入${s.label}`);
                } catch (e) {
                  toast.error(toUserMessage(e, '添加失败，请稍后重试'));
                } finally {
                  setBusyId(null);
                }
              })();
            },
          })),
          { text: '取消', style: 'cancel' },
        ],
      );
    },
    [selectedYmd, today],
  );

  const onDeleteEntry = useCallback((entry: RecipePlanEntry) => {
    Alert.alert('移除安排', `从菜单中移除「${entry.recipeTitle}」？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '移除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusyId(entry.id);
            try {
              await removeRecipePlanEntry(entry.id);
              setPlanStore(await loadRecipePlanStore());
              toast.success('已移除');
            } catch (e) {
              toast.error(toUserMessage(e, '移除失败，请稍后重试'));
            } finally {
              setBusyId(null);
            }
          })();
        },
      },
    ]);
  }, []);

  const menuTitle =
    selectedYmd === today ? '今日菜单' : `${selectedYmd.slice(5).replace('-', '/')} 菜单`;

  return {
    aiWeekVisible,
    busyId,
    categoryById,
    categoryNameOf,
    dayEntries,
    grid,
    loading,
    menuTitle,
    monthLabel,
    onDeleteEntry,
    p,
    pickSlotAndAdd,
    planStore,
    plannedSet,
    recommendations,
    recipeStore,
    reload,
    router,
    search,
    searchHits,
    selectedYmd,
    setAiWeekVisible,
    setSearch,
    setSelectedYmd,
    shiftMonth,
    tabBarInset,
    today,
    viewMonth,
    viewYear,
    WEEKDAYS,
  };
}
