/**
 * recipe-mine 业务 Hook（2.G.6）：无 JSX。
 */
import { recipeGlassTabBarContentInset } from '@/hooks/ui/glass-tab-bar-inset';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { loadProfileRecipes } from '@/hooks/health/recipes-entity-writes';
import {
  formatLocalYmd,
  loadRecipePlanStore,
  plannedDatesInMonth,
  type RecipePlanStore,
} from '@/lib/home/recipe-plan';
import {
  getRecipeHapticEnabled,
  recipeSelectionHaptic,
  setRecipeHapticEnabled,
} from '@/lib/home/recipe-haptic';
import { getRecipePalette } from '@/lib/home/recipe-theme';
import { loadRecipeStore, type RecipeItem, type RecipeStore } from '@/lib/home/recipes';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type RecipeMineScreenModel = Record<string, any>;

type KitchenStats = {
  favoriteCount: number;
  organizedCount: number;
  cookedTotal: number;
  monthCooked: number;
  monthAdded: number;
  planDays: number;
  cookStreak: number;
};

function isoInMonth(iso: string | undefined, year: number, monthIndex: number): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return d.getFullYear() === year && d.getMonth() === monthIndex;
}

function ymdFromIso(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return formatLocalYmd(d);
}

/** 按 last_cooked_at 日期集合，从今天/昨天往前算连续下厨天数 */
function consecutiveCookStreak(recipes: RecipeItem[]): number {
  const days = new Set<string>();
  for (const r of recipes) {
    if (!r.last_cooked_at) continue;
    const ymd = ymdFromIso(r.last_cooked_at);
    if (ymd) days.add(ymd);
  }
  if (days.size === 0) return 0;

  const today = formatLocalYmd(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = formatLocalYmd(yesterdayDate);

  let cursor = days.has(today) ? today : days.has(yesterday) ? yesterday : null;
  if (!cursor) return 0;

  let streak = 0;
  while (cursor && days.has(cursor)) {
    streak += 1;
    const d = new Date(cursor + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    cursor = formatLocalYmd(d);
  }
  return streak;
}

function computeStats(store: RecipeStore, plan: RecipePlanStore): KitchenStats {
  const now = new Date();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const recipes = store.recipes;

  let organizedCount = 0;
  let cookedTotal = 0;
  let monthCooked = 0;
  let monthAdded = 0;

  for (const r of recipes) {
    if (r.ingredients.length > 0 && r.steps.length > 0) organizedCount += 1;
    cookedTotal += Math.max(0, r.times_cooked | 0);
    if (isoInMonth(r.last_cooked_at, year, monthIndex)) monthCooked += 1;
    if (isoInMonth(r.created_at, year, monthIndex)) monthAdded += 1;
  }

  return {
    favoriteCount: recipes.length,
    organizedCount,
    cookedTotal,
    monthCooked,
    monthAdded,
    planDays: plannedDatesInMonth(plan, year, monthIndex).size,
    cookStreak: consecutiveCookStreak(recipes),
  };
}

export function useRecipeMineScreen(): RecipeMineScreenModel {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const p = getRecipePalette(useColorScheme());
  const tabBarInset = recipeGlassTabBarContentInset(insets.bottom);

  const [loading, setLoading] = useState(true);
  const [hapticOn, setHapticOn] = useState(true);
  const [store, setStore] = useState<RecipeStore>({ version: 2, categories: [], recipes: [] });
  const [plan, setPlan] = useState<RecipePlanStore>({ version: 1, entries: [] });

  const reload = useCallback(async () => {
    try {
      await loadProfileRecipes({ serverFallback: true });
      const [recipeStore, planStore, haptic] = await Promise.all([
        loadRecipeStore(),
        loadRecipePlanStore(),
        getRecipeHapticEnabled(),
      ]);
      setStore(recipeStore);
      setPlan(planStore);
      setHapticOn(haptic);
    } catch {
      /* 保留上次数据 */
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const stats = useMemo(() => computeStats(store, plan), [store, plan]);

  const onToggleHaptic = useCallback(async (next: boolean) => {
    setHapticOn(next);
    await setRecipeHapticEnabled(next);
    if (next) recipeSelectionHaptic();
  }, []);

  const goManageCategories = useCallback(() => {
    recipeSelectionHaptic();
    router.push('/recipe-categories');
  }, [router]);

  const goKitchen = useCallback(() => {
    recipeSelectionHaptic();
    router.navigate('/(health)/my-recipes');
  }, [router]);

  return {
    goKitchen,
    goManageCategories,
    hapticOn,
    loading,
    onToggleHaptic,
    p,
    stats,
    store,
    tabBarInset,
  };
}
