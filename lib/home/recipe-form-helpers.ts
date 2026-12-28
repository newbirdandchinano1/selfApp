/**
 * 菜谱编辑表单纯函数（无 React）：行数约束、裁剪、legacy 文本拆行。
 */
import type { RecipeIngredient } from '@/lib/home/recipes';

export const RECIPE_INGREDIENT_NAME_MAX = 200;
export const RECIPE_INGREDIENT_AMOUNT_MAX = 200;
export const RECIPE_INGREDIENT_REMARK_MAX = 200;
export const RECIPE_INGREDIENTS_MAX = 80;

export const RECIPE_LINE_ITEM_MAX = 200;
export const RECIPE_LINE_ITEMS_MAX = 80;

const EMPTY_INGREDIENT: RecipeIngredient = { name: '', amount: '', remark: '' };

export function clampIngredientName(value: string): string {
  return value.length > RECIPE_INGREDIENT_NAME_MAX
    ? value.slice(0, RECIPE_INGREDIENT_NAME_MAX)
    : value;
}

export function clampIngredientAmount(value: string): string {
  return value.length > RECIPE_INGREDIENT_AMOUNT_MAX
    ? value.slice(0, RECIPE_INGREDIENT_AMOUNT_MAX)
    : value;
}

export function clampIngredientRemark(value: string): string {
  return value.length > RECIPE_INGREDIENT_REMARK_MAX
    ? value.slice(0, RECIPE_INGREDIENT_REMARK_MAX)
    : value;
}

export function clampRecipeLine(value: string): string {
  return value.length > RECIPE_LINE_ITEM_MAX ? value.slice(0, RECIPE_LINE_ITEM_MAX) : value;
}

export function ensureMinIngredientRows(rows: RecipeIngredient[]): RecipeIngredient[] {
  return rows.length > 0 ? rows : [{ ...EMPTY_INGREDIENT }];
}

export function trimIngredientRows(rows: RecipeIngredient[]): RecipeIngredient[] {
  return rows
    .map(r => {
      const item: RecipeIngredient = { name: r.name.trim(), amount: r.amount.trim() };
      const remark = (r.remark ?? '').trim();
      if (remark) item.remark = remark;
      return item;
    })
    .filter(r => r.name.length > 0);
}

export function emptyIngredientRow(): RecipeIngredient {
  return { ...EMPTY_INGREDIENT };
}

export function ensureMinLines(lines: string[]): string[] {
  return lines.length > 0 ? lines : [''];
}

export function trimRecipeLines(lines: string[]): string[] {
  return lines.map(s => s.trim()).filter(Boolean);
}

export function linesFromLegacyText(text: string): string[] {
  const rows = text
    .split(/\n/)
    .map(s => s.trim())
    .filter(Boolean);
  return rows.length > 0 ? rows : [''];
}
