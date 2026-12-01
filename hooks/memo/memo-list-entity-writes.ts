/**
 * 备忘录列表/详情/编辑页数据门面（1.G.7）。
 * Screen 经此读写标签与 profile memo list API，不再直连 repository / profile-page-api。
 */
import { fetchProfileMemoList } from '@/lib/profile-page-api';
import { getProjects } from '@/lib/repositories/projects/project';
import { createTask, getTasks } from '@/lib/repositories/tasks/task';
import { isTaskTerminalStatus } from '@/lib/repositories/tasks/task.types';
import {
  createMemoTag,
  getMemoTags,
  getTagIdsByEntity,
  getTagsByEntity,
  getTagsByEntityIds,
  normalizeTagDomain,
  setMemoTagIds,
} from '@/lib/repositories/tags/tag';

export {
  createMemoTag,
  getMemoTags,
  getTagIdsByEntity,
  getTagsByEntity,
  getTagsByEntityIds,
  isTaskTerminalStatus,
  normalizeTagDomain,
  setMemoTagIds,
};

export async function loadProfileMemoList(
  ...args: Parameters<typeof fetchProfileMemoList>
) {
  return fetchProfileMemoList(...args);
}

export async function loadMemoProjects(...args: Parameters<typeof getProjects>) {
  return getProjects(...args);
}

export async function loadMemoTasks(...args: Parameters<typeof getTasks>) {
  return getTasks(...args);
}

export async function createMemoLinkedTask(...args: Parameters<typeof createTask>) {
  return createTask(...args);
}
