/** 5.B.2 Domain：entity-form 校验 / 日程编排（原 components/entity-form 下沉） */
export {
  ENTITY_TITLE_MAX,
  clampTitle,
  validateRequiredTitle,
  extractDueDateFromDeadlineText,
  type EntityTitleKind,
} from './validation';
export {
  EMPTY_COMPOSER_SCHEDULE_LABELS,
  labelsFromPickerResult,
  labelsFromScheduleMeta,
  type ComposerScheduleLabels,
} from './schedule-labels';
export {
  useComposerSchedule,
  type ComposerScheduleApi,
  type UseComposerScheduleOptions,
} from './use-composer-schedule';
