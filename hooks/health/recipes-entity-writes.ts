/**
 * 菜谱域 page-api 门面（1.G.8）。
 * my-recipes/* / recipe-categories 经此拉菜谱快照，不再直连 profile-page-api。
 * lib/recipes、recipe-plan、recipe-shop、recipe-cook-log 等本地业务工具可留在页层。
 */
import { fetchProfileRecipes } from '@/lib/profile-page-api';

export async function loadProfileRecipes(
  ...args: Parameters<typeof fetchProfileRecipes>
) {
  return fetchProfileRecipes(...args);
}
