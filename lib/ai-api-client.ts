/**
 * App → selfAPP_AIAgent `/api/v1/ai/*`（智谱 Key 仅存 Agent；鉴权为 X-API-Key）。
 * 规范见项目根目录 AI_API.md 与各业务模块 APP 接入说明。
 *
 * 3.D.3 实现已拆至 ./ai-api-client/；本文件仅兼容再导出。
 * 业务层禁止深路径直连内部模块（见 scripts/check-ai-api-client-layer.mjs）。
 */
export * from './ai-api-client/index';
