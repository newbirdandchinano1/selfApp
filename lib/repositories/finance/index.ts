/**
 * finance 域公共出口（3.C.7）。
 * 业务层优先 `from '@/lib/repositories/finance'`；
 * 兼容：`@/lib/repositories/finance/finance`（薄门面）与 `finance.types` / 卫星模块深路径。
 * 私有：`finance-local` 及门面背后的 finance-{ledger,accounts,categories,transactions} —— 禁止业务 deep-import。
 *
 * @see REPO_FINANCE.md
 * @see ../REPOSITORIES.md
 */

export * from './finance.types';
export * from './finance';
export * from './finance-account-extra';
export * from './finance-transaction-extra';
export * from './finance-sheet-category';
export * from './finance-txn-ai-comment';
