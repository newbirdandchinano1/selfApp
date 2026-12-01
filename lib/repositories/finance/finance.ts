/**
 * 财务仓库兼容门面（3.C.1）。
 * 实现已按 本地读/推送 · 账本校验 · 账户 · 流水 · 分类 拆到 finance-*；
 * 本文件只做再导出，调用方继续 `from '@/lib/repositories/finance/finance'`。
 * `finance-local` 仅同目录内部使用，不经门面泄露。
 *
 * @see REPO_FINANCE.md
 */
export * from './finance-ledger';
export * from './finance-accounts';
export * from './finance-categories';
export * from './finance-transactions';
