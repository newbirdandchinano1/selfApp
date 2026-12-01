/**
 * 项目完成档案页数据门面（1.G.7）。
 * Screen 经此读列表/详情与格式化，不再直连 repository。
 */
import {
  formatCompletionArchiveCode,
  getProjectCompletionLogById,
  listProjectCompletionLogs,
  parseCompletionLogTagNames,
  type ProjectCompletionLogRow,
} from '@/lib/repositories/projects/project-completion-logs';

export type { ProjectCompletionLogRow };

export {
  formatCompletionArchiveCode,
  parseCompletionLogTagNames,
};

export async function loadProjectCompletionLogs(
  ...args: Parameters<typeof listProjectCompletionLogs>
) {
  return listProjectCompletionLogs(...args);
}

export async function loadProjectCompletionLogById(
  ...args: Parameters<typeof getProjectCompletionLogById>
) {
  return getProjectCompletionLogById(...args);
}
