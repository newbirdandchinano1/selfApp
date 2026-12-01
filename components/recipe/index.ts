/**
 * recipes UI public 出口（6.B.3，归属 home 认知域）。
 * GlassTabBar 被多 Tab Screen 复用，允许跨域经本路径或直引 recipe-glass-tab-bar。
 */

export {
  RecipeGlassTabBar,
  GlassTabBar,
  RECIPE_GLASS_TAB_BAR_HEIGHT,
  RECIPE_GLASS_TAB_BAR_GAP,
  RECIPE_TAB_MOTION,
} from './recipe-glass-tab-bar';
export type {
  RecipeGlassTabBarProps,
  GlassTabMeta,
  GlassTabIconState,
} from './recipe-glass-tab-bar';
