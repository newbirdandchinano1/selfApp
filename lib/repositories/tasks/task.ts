/**
 * 任务仓库兼容门面（3.C.2）。
 * 实现已按 local / reads / writes / tree / categories 拆分；
 * 本文件只做再导出，调用方继续 `from '@/lib/repositories/tasks/task'`。
 *
 * @see REPO_TASKS.md
 */
export type { TaskTreeNode } from './task-local';
export * from './task-reads';
export * from './task-writes';
export * from './task-tree';
export * from './task-categories';
