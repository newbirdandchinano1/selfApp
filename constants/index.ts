/**
 * 公共层设计令牌入口（4.A.1）。
 * 主题 Hook 在 `@/hooks/use-*-theme`，本目录只放纯值 / 纯函数。
 */

// —— 全局品牌 / 字族 / 语义色 ——
export * from './brand-shared';
export * from './app-fonts';
export * from './design-tokens';
// theme 再导出 Palette* 会与 design-tokens 冲突；只导出兼容层
export { Colors, Fonts } from './theme';

// —— 域折页 / 模块色板 ——
export * from './health-home-theme';
export * from './finance-fold-theme';
export * from './task-fold-theme';
export * from './review-fold-theme';
export * from './wardrobe-theme';
export * from './life-road-theme';
export * from './wish-box-ui';
export * from './memo-ui';
export * from './recipe-theme';
export * from './task-timeline-tones';
export * from './weather-atmosphere-ui';
export * from './cash-flow-ui';
