/**
 * AI 能力门面：请求统一走 Agent `/api/v1/ai/*`（见 AI_API.md）。
 * 成功时返回 `{ ok: true, ... }`，失败时返回 `{ ok: false, error, ... }`。
 *
 * 3.D.2 实现已拆至 ./zhipu-image-parse/；本文件仅兼容再导出。
 * 业务层禁止深路径直连内部模块。
 */
export * from './zhipu-image-parse/index';
