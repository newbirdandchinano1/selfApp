/**
 * projects 域公共出口（3.C.4）。
 *
 * 业务层优先 `from '@/lib/repositories/projects'`。
 * 域内互引须相对路径，禁止经本 index 回环。
 * 点检：node scripts/check-repositories-habits-projects.mjs
 * 说明：PROJECTS.md
 */

export {
  INBOX_PROJECT_CATEGORY_ID,
  INBOX_PROJECT_CATEGORY_NAME,
  LIFE_ROAD_PROJECT_CATEGORY_ID,
  LIFE_ROAD_PROJECT_CATEGORY_NAME,
  INBOX_PROJECT_FULL_RETENTION_DAYS,
  INBOX_PROJECT_RETENTION_DAYS,
  isBuiltinProjectCategoryId,
  isProjectInInboxCategory,
  projectBelongsToTab,
} from './constants';

export type {
  ProjectStatus,
  ProjectPriority,
  ProjectRow,
  CreateProjectInput,
  UpdateProjectInput,
  ProjectCategoryRow,
  CreateProjectCategoryInput,
  UpdateProjectCategoryInput,
} from './project.types';
export {
  normalizeProjectStatus,
  isProjectTerminalStatus,
  isProjectShelvedStatus,
  isProjectActiveStatus,
  formatProjectStatusLabel,
} from './project.types';

export type { ProjectNameDuplicateScope } from './project';
export {
  createProject,
  getProjectById,
  getProjectsByIds,
  getProjects,
  isProjectNameDuplicate,
  updateProject,
  deleteProject,
  compressInboxProjectsPastRetentionDays,
  deleteInboxProjectsPastRetentionDays,
  createProjectCategory,
  getProjectCategories,
  reorderProjectCategories,
  updateProjectCategory,
  deleteProjectCategory,
  listActiveProjectsLinkedToMonthGoals,
} from './project';

export type { ProjectExtraDataBag } from './project-extra-data';
export { parseProjectExtraData } from './project-extra-data';

export type { ProjectScheduleYmdBounds } from './project-schedule-status';
export {
  formatScheduleDateToYMD,
  parseProjectSchedule,
  compareYmd,
  isLogicalDayInYmdRange,
  getProjectScheduleYmdBounds,
  projectHasScheduleBounds,
  isProjectScheduleNotYetStarted,
  isProjectScheduleExpired,
  getProjectScheduleLabel,
} from './project-schedule-status';

export { ensureProjectScheduleMetaForSave } from './project-schedule-save';

export type { ProjectLockInfo, ValidatePrerequisiteSelectionResult } from './project-prerequisites';
export {
  PREREQUISITE_PROJECT_IDS_KEY,
  areAllTasksInProjectTreeDone,
  parsePrerequisiteProjectIds,
  normalizePrerequisiteProjectIds,
  isPrerequisiteProjectFulfilled,
  getPrerequisiteIdsFromExtra,
  buildProjectLockMap,
  wouldCreatePrerequisiteCycle,
  validatePrerequisiteSelection,
  sortProjectsForList,
  mergePrerequisiteIdsIntoExtraData,
} from './project-prerequisites';

export {
  syncDerivedWorkflowStatuses,
  syncSubjectWorkflowStatusAfterAssign,
  markProjectCancelled,
  markProjectShelved,
  activateShelvedOrCancelledProject,
  markTaskCancelled,
  uncancelTask,
  archiveCancelledEntitiesDueForInbox,
} from './sync-workflow-status';

export type {
  ProjectCompletionLogSource,
  ProjectCompletionLogRow,
  InsertProjectCompletionLogInput,
} from './project-completion-logs';
export {
  parseCompletionLogTagNames,
  countAllProjectCompletionLogs,
  hasProjectCompletionLog,
  insertProjectCompletionLog,
  ensureProjectCompletionLogFromProject,
  listProjectCompletionLogs,
  getProjectCompletionLogById,
  formatCompletionArchiveCode,
  listOrphanProjectCompletionLogs,
} from './project-completion-logs';

export type { ProjectTagRow, TagDomain } from './project-tag.types';
export { DEFAULT_PROJECT_TAG_COLOR } from './project-tag.types';
export * from './project-tag';

export {
  PROGRESS_HABIT_BINDINGS_KEY,
  PROGRESS_HABIT_TARGET_DAYS_MIN,
  PROGRESS_HABIT_TARGET_DAYS_MAX,
  clampTargetDays,
  parseSinceYmd,
  stampProgressHabitBindingsSinceYmd,
  filterCheckInsSinceYmd,
  resolveBindingSinceYmd,
  parseProgressHabitBindings,
  projectHasProgressHabit,
  mergeProgressHabitBindingsIntoExtraData,
  mergeProgressHabitBindingsIntoExtraDataString,
  isHabitDayCountedForProjectProgress,
  countHabitProgressGoalMetDays,
  resolveHabitNativeProgressFuel,
  snapshotProgressTargetDaysForHabit,
  buildProgressHabitsPlaceholderEvaluation,
  evaluateProjectProgressHabits,
  evaluateProjectsProgressHabitsMap,
  formatProjectProgressHabitsFullMessage,
  notifyProjectsProgressHabitsAfterCheckIn,
  clearProjectProgressHabitsFullCache,
  isHabitEligibleForProjectProgress,
  filterHabitsForProjectProgressPicker,
  validateProgressHabitBindingsForSave,
  formatProjectProgressHabitsRemainMessage,
  type ProjectProgressHabitBinding,
  type ProgressFuelMode,
  type ProjectProgressHabitBindingCheck,
  type ProjectProgressHabitsEvaluation,
  type ProjectProgressHabitsNotifyUpdate,
  type ProjectProgressHabitsNotifyResult,
  type HabitNativeProgressFuel,
  type ProgressHabitBindingsSaveValidation,
} from './project-progress-habits';
