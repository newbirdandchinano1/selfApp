/**
 * tags 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/tags'`；域内禁止经本 index 互引。
 */

export type {
  TagEntityType,
  TagDomain,
  TagRow,
  CreateTagInput,
  UpdateTagInput,
  TagLinkRow,
  ProjectTagRow,
  CreateProjectTagInput,
  UpdateProjectTagInput,
  ProjectTagLinkRow,
} from './tag.types';
export {
  TAG_COLOR_PRESETS,
  DEFAULT_TAG_COLOR,
  PROJECT_TAG_COLOR_PRESETS,
  DEFAULT_PROJECT_TAG_COLOR,
} from './tag.types';

export {
  normalizeTagColor,
  tagColorWithAlpha,
  normalizeTagDomain,
  repairTagDomainsFromLinks,
  createTag,
  getTags,
  filterTagsByDomain,
  getTagById,
  getTagsByIds,
  isTagNameDuplicate,
  updateTag,
  deleteTag,
  softDeleteTagLinksForEntity,
  getTagIdsByEntity,
  getTagsByEntity,
  getTagsByEntityIds,
  setEntityTagIds,
  createProjectTag,
  getProjectTags,
  getMemoTags,
  createMemoTag,
  getProjectTagById,
  isProjectTagNameDuplicate,
  isMemoTagNameDuplicate,
  updateProjectTag,
  deleteProjectTag,
  softDeleteProjectTagLinksForProject,
  getTagIdsByProjectId,
  getTagsByProjectId,
  getTagsByProjectIds,
  setProjectTagIds,
  setHabitTagIds,
  setTaskTagIds,
  setMemoTagIds,
} from './tag';
