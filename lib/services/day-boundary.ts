/**
 * 跨页日期边界 Service（2.H.2）。
 * 纯规则 / 持久化门面；React 订阅仍用 contexts/day-boundary-context。
 * 本文件不 import hooks / components / screens。
 * 边界：IMPORT_RULES.md
 */
export {
  DEFAULT_DAY_BOUNDARY_PAGES,
  DEFAULT_TASKS_DAY_BOUNDARY,
  DAY_BOUNDARY_PAGE_OPTIONS,
  addDaysToLogicalYmd,
  formatLocalYmdFromDate,
  formatTasksDayBoundaryLabel,
  getConfiguredDayBoundarySync,
  getDayBoundaryForPageSync,
  getDayBoundaryPagesSync,
  getDayBoundarySync,
  getLogicalDayKeyFromDate,
  getLogicalLocalYmd,
  isDayBoundaryPageEnabledSync,
  loadConfiguredDayBoundary,
  loadDayBoundaryPages,
  loadTasksDayBoundary,
  logicalYmdToLocalDate,
  normalizeDayBoundaryPages,
  normalizeTasksDayBoundary,
  refreshAnchorAfterLogicalDayChange,
  refreshYmdFocusAfterLogicalDayChange,
  reloadDayBoundaryFromStore,
  resolveDayBoundaryForPage,
  saveConfiguredDayBoundary,
  saveDayBoundaryPages,
  saveTasksDayBoundary,
  subscribeDayBoundary,
  type DayBoundaryPageId,
  type TasksDayBoundary,
} from '@/lib/tasks/tasks-logical-day';
