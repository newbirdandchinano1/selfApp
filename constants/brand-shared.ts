/**
 * 跨域共用品牌锚点色（4.A.1）。
 * 各 fold / home 色板可有细微差异；此处仅收「字面完全相同、语义同属品牌」的值，
 * 避免再复制一份又漂一次。
 */

/** 全局深色纸底（health / wardrobe / life-road / palette 同源） */
export const BRAND_PAPER_DARK = '#121A16';

/** 暖白卡面（多数 fold 的 white） */
export const BRAND_WHITE = '#FFFDF8';

/** 深色主墨（ink） */
export const BRAND_INK_DARK = '#F2EEE4';

/** 深色次墨 */
export const BRAND_INK2_DARK = '#C6D0C9';

/** 深色 muted */
export const BRAND_MUTED_DARK = '#8A968F';

/** 品牌 sage（health / task / palette 同源） */
export const BRAND_SAGE = '#7FA695';

/** 深色松绿强调（pine） */
export const BRAND_PINE_DARK = '#A9C7B9';

/** 深色琥珀 */
export const BRAND_AMBER_DARK = '#E0B072';

/** 营养素功能色（单源；health-home 再导出） */
export const BRAND_NUTRIENT_ACCENTS = {
  hydration: '#4F8FA8',
  protein: '#C47852',
  carbohydrate: '#C4A04A',
  calories: '#5F8A6E',
} as const;
