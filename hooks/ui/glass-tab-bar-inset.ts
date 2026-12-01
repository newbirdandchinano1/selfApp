/** 5.B.2 Domain：悬浮底栏内容区 inset */
export const RECIPE_GLASS_TAB_BAR_HEIGHT = 58;
export const RECIPE_GLASS_TAB_BAR_GAP = 12;

export function recipeGlassTabBarContentInset(bottomInset: number): number {
  return RECIPE_GLASS_TAB_BAR_HEIGHT + RECIPE_GLASS_TAB_BAR_GAP + Math.max(bottomInset, 10) + 8;
}

export const glassTabBarContentInset = recipeGlassTabBarContentInset;

export function glassTabBarFloatHeight(bottomInset: number): number {
  return RECIPE_GLASS_TAB_BAR_HEIGHT + Math.max(bottomInset, 10);
}
