export const INBOX_PROJECT_CATEGORY_ID = 'project_category_inbox';
export const INBOX_PROJECT_CATEGORY_NAME = '收集箱';

/** 内置「我的道路」：道路页新建项目默认归此类 */
export const LIFE_ROAD_PROJECT_CATEGORY_ID = 'project_category_life_road';
export const LIFE_ROAD_PROJECT_CATEGORY_NAME = '我的道路';

/**
 * 收集箱内完整项目（含任务树）保留天数。
 * 超过后压缩为完成履历并软删项目实体，避免表无限膨胀。
 */
export const INBOX_PROJECT_FULL_RETENTION_DAYS = 90;

/** @deprecated 请用 INBOX_PROJECT_FULL_RETENTION_DAYS */
export const INBOX_PROJECT_RETENTION_DAYS = INBOX_PROJECT_FULL_RETENTION_DAYS;

/** 与任务页一致：无分类或内置收集箱 id 均视为在「收集箱」 */
export function isProjectInInboxCategory(categoryId: string | null | undefined): boolean {
  return !categoryId || categoryId === INBOX_PROJECT_CATEGORY_ID;
}

/** 不可删除 / 不可改名的内置项目分类 */
export function isBuiltinProjectCategoryId(categoryId: string | null | undefined): boolean {
  return (
    categoryId === INBOX_PROJECT_CATEGORY_ID || categoryId === LIFE_ROAD_PROJECT_CATEGORY_ID
  );
}

/** 项目是否属于当前分类 Tab（与列表展示过滤一致） */
export function projectBelongsToTab(
  project: { category_id?: string | null },
  projectTab: string,
): boolean {
  if (projectTab === 'all') return !isProjectInInboxCategory(project.category_id);
  if (projectTab === INBOX_PROJECT_CATEGORY_ID) return isProjectInInboxCategory(project.category_id);
  return String(project.category_id ?? '') === projectTab;
}
