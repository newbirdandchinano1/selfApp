/**
 * 财务页专用 REST 门面（3.B.2）：灌入本地 SQLite 后供仓库只读。
 * 失败时只回退本地，禁止降级 `/api/data/*` 全表 List。
 * 实现已按 catalog / home / 区间流水 / 账户 / stats 拆到 finance-page-api-*；
 * 本文件只做兼容再导出，调用方继续 `from '@/lib/finance-page-api'`。
 *
 * @see PAGE_API_FINANCE.md
 */
export * from '@/lib/finance/finance-page-api-catalog';
export * from '@/lib/finance/finance-page-api-home';
export * from '@/lib/finance/finance-page-api-transactions';
export * from '@/lib/finance/finance-page-api-account';
export * from '@/lib/finance/finance-page-api-stats';
