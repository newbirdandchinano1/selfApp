/**
 * AI Agent 客户端公共门面（3.D.3）。
 * 业务层只从此处或兼容入口 `@/lib/ai-api-client` 导入。
 * 不导出 transport 内核（agentAiRequest / AI_PREFIX）。
 */
export { aiGetHealth, type AiHealthData } from './transport';
export * from './image-util';
export * from './food';
export * from './finance';
export * from './memo';
export * from './review';
export * from './recipe';
export * from './wish-board';
export * from './wardrobe';
export * from './tasks';
export * from './profile';
export * from './assistant';
