/**
 * Phase 1：page API 单次尝试超时（瘦 SQL 前的过渡策略）。
 * Phase 2 完成后可再评估下调到 8–10s。
 * 禁止只收紧后端并发而不收客户端 timeout。
 */
export const PAGE_API_TIMEOUTS_MS = {
  /** catalog / taskView / bootstrap-v2 / projects-list */
  core: 12_000,
  projects: 12_000,
  habits: 12_000,
  heatmap: 12_000,
  /** 编辑任务专用 PATCH：等接口返回，超时失败弹框（禁止无限卡死） */
  editTaskSave: 12_000,
  /** 后台表同步 / 无 taskView 遗留路径 */
  backgroundSync: 20_000,
} as const;

/** page / 常规读：总 attempt ≤ 3，短退避（~500ms → ~1.5s → ~3s） */
export const PAGE_API_RETRY = {
  maxAttempts: 3,
  baseDelayMs: 500,
  maxDelayMs: 3_000,
} as const;

export type PageApiTimeoutKey = keyof typeof PAGE_API_TIMEOUTS_MS;
