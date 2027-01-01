/**
 * insights 域公共出口（3.C.5）。
 *
 * 业务层优先 `from '@/lib/repositories/insights'`。
 * 域内互引须相对路径，禁止经本 index 回环。
 * journal → points-grant 用动态 import 打断静态环。
 * 点检：node scripts/check-repositories-domains.mjs
 * 说明：INSIGHTS.md
 */

export type {
  ReviewTemplateScope,
  ReviewDimensionRow,
  ReviewColumnRow,
  ReviewColumnTemplate,
  ReviewDimensionTemplate,
  CreateReviewDimensionInput,
  UpdateReviewDimensionInput,
  CreateReviewColumnInput,
  UpdateReviewColumnInput,
} from './review-template.types';

export type {
  ReviewBuiltinModuleKey,
  RetiredReviewModuleKey,
  MyReviewPromptColumnDef,
} from './review-template-defaults';
export {
  REVIEW_BUILTIN_MODULE_KEYS,
  RETIRED_REVIEW_MODULE_KEYS,
  RETIRED_REVIEW_COLUMN_TO_BUILTIN,
  MY_REVIEW_PROMPT_COLUMNS,
  builtinReviewDimensionId,
  builtinReviewColumnId,
  builtinMyReviewPromptColumnId,
  parseMyReviewPromptColumnId,
  BUILTIN_DAILY_REVIEW_DIMENSION_IDS,
  BUILTIN_DAILY_REVIEW_COLUMN_IDS,
  BUILTIN_REVIEW_DIMENSION_IDS,
  BUILTIN_REVIEW_COLUMN_IDS,
  BUILTIN_DAILY_REVIEW_CUSTOM_SORT_START,
  BUILTIN_REVIEW_CUSTOM_SORT_START,
  isBuiltinReviewDimensionId,
  isBuiltinReviewColumnId,
  isBuiltinDailyReviewDimensionId,
  isBuiltinDailyReviewColumnId,
  BUILTIN_DAILY_REVIEW_PIN_ORDER,
  builtinReviewPinOrder,
  builtinDailyReviewPinIndex,
  builtinReviewPinIndex,
  pinDailyReviewDimensions,
  pinBuiltinReviewDimensions,
  REVIEW_TEMPLATE_DEFAULTS,
  LEGACY_WEEKLY_DEFAULT_DIMENSION_IDS,
  LEGACY_MONTHLY_DEFAULT_DIMENSION_IDS,
  LEGACY_WEEKLY_COLUMN_IDS,
  LEGACY_WEEKLY_COLUMN_TO_BUILTIN,
  LEGACY_MONTHLY_COLUMN_TO_BUILTIN,
  childToParentBuiltinColumnId,
} from './review-template-defaults';

export {
  createReviewDimensionId,
  createReviewColumnId,
  countReviewDimensions,
  listReviewDimensions,
  listReviewColumnsForDimension,
  listReviewTemplate,
  getReviewDimensionById,
  getReviewColumnById,
  createReviewDimension,
  updateReviewDimension,
  deleteReviewDimension,
  createReviewColumn,
  updateReviewColumn,
  deleteReviewColumn,
  ensureReviewTemplateDefaults,
  migrateDailyTemplateToMinimalIfNeeded,
  ensureBuiltinReviewModules,
  ensureBuiltinDailyReviewModules,
  ensureBuiltinCascadeReviewModules,
} from './review-template';

export type { ReviewFieldValues, ReviewJournalMeta } from './review-field-values';
export type { ReviewRollupChildEntry, FilledReviewField } from './review-journal-body';
export {
  REVIEW_BODY_VERSION,
  emptyFieldValues,
  mergeFieldValues,
  collectColumnIds,
  serializeReviewBody,
  parseDailyReviewJournal,
  parseDailyReviewBody,
  parseWeeklyReviewFields,
  migrateMonthlyLegacyFields,
  aggregateBuiltinFieldsFromChildren,
  fillEmptyFieldsFromRollup,
  hasAnyFilledField,
  legacyWeeklyColumnsFromFields,
  serializeWeeklyReviewExtraData,
  buildDailyDigest,
  previewTextFromFields,
  getFilledFieldsFromTemplate,
  totalFilledLength,
  areAllReviewDimensionsFilled,
  countFilledReviewDimensions,
  findFirstEmptyReviewDimensionId,
} from './review-journal-body';

export type { ReviewJournalScope, ReviewJournalRowByScope } from './review-journal-store';
export {
  REVIEW_JOURNAL_SCOPE,
  journalIdForPeriod,
  listReviewJournalsBetween,
  getReviewJournalByPeriod,
  upsertBodyReviewJournal,
} from './review-journal-store';

export type { DailyReviewJournalRow } from './daily-review-journal.types';
export {
  listDailyReviewsBetween,
  getDailyReviewJournalByDay,
  upsertDailyReviewJournal,
} from './daily-review-journal';

export type { WeeklyReviewJournalRow, UpsertWeeklyReviewJournalInput } from './weekly-review-journal.types';
export {
  getWeeklyReviewJournalByWeek,
  listWeeklyReviewsBetween,
  upsertWeeklyReviewJournal,
  setWeeklyReviewCoachingText,
  updateWeeklyReviewAdjustFlags,
} from './weekly-review-journal';

export type { MonthlyReviewJournalRow } from './monthly-review-journal.types';
export {
  getMonthlyReviewJournalByMonth,
  listMonthlyReviewsBetween,
  upsertMonthlyReviewJournal,
} from './monthly-review-journal';

export type { WeeklyReviewMetrics, WeeklyReviewLocalTotals } from './weekly-review';
export {
  formatWeeklyReviewRangeChinese,
  getCurrentWeekRange,
  getRollingSevenDayRange,
  getNextConfiguredReviewDayOnOrAfter,
  getRollingSevenDayRangeEndingOnNextReviewDay,
  computeWeeklyReviewMetricsFromLocal,
  buildWeeklyReviewNarrative,
} from './weekly-review';

export { syncDailyReviewPointsForYmd } from './review-points-grant';
