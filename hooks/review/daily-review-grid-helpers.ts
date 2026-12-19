/** 日复盘网格纯工具（1.F.1c）：时钟/日期拆解、提醒文案、填充维度统计。 */
import {
  formatDailyReviewReminderClock,
} from '@/hooks/bridges/daily-review-reminder-settings';
import { formatYmd } from '@/lib/date';
import type { ReviewDayFacts, ReviewFactsScope } from '@/lib/review/review-day-facts';
import {
  buildReviewDimensionCardPreview,
  isReviewFactModuleKey,
  resolveReviewBuiltinModuleKey,
} from '@/hooks/review/review-dimension-card-preview';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function clockNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function parseYmdParts(ymd: string): { year: number; month: number; day: number; dow: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return { year, month, day, dow: new Date(year, month - 1, day).getDay() };
}

/** @deprecated 仅手写栏；优先 countDimensionsWithContent */
export function countFilledDimensions(template: ReviewDimensionTemplate[], fields: ReviewFieldValues): number {
  return template.filter(dim => dim.columns.some(col => (fields[col.id] ?? '').trim().length > 0)).length;
}

/** 事实卡看业务数据、感想卡看手写，统计「有内容」维度数 */
export function countDimensionsWithContent(
  scope: ReviewFactsScope,
  template: ReviewDimensionTemplate[],
  fields: ReviewFieldValues,
  facts: ReviewDayFacts | null,
): number {
  return template.filter(dim => {
    const moduleKey = resolveReviewBuiltinModuleKey(scope, dim.id, dim.title);
    return buildReviewDimensionCardPreview({
      scope,
      moduleKey,
      fields,
      columnIds: dim.columns.map(c => c.id),
      facts,
    }).hasContent;
  }).length;
}

/** 感想类维度是否都已填（事实卡不计入） */
export function areReflectionDimensionsFilled(
  scope: ReviewFactsScope,
  template: ReviewDimensionTemplate[],
  fields: ReviewFieldValues,
): boolean {
  const dims = template.filter(dim => {
    const key = resolveReviewBuiltinModuleKey(scope, dim.id, dim.title);
    return !isReviewFactModuleKey(key);
  });
  if (dims.length === 0) return true;
  return dims.every(dim => dim.columns.some(col => (fields[col.id] ?? '').trim().length > 0));
}

/** 第一个未填的感想维度（通知「先写」落地用） */
export function findFirstEmptyReflectionDimensionId(
  scope: ReviewFactsScope,
  template: ReviewDimensionTemplate[],
  fields: ReviewFieldValues,
): string | null {
  for (const dim of template) {
    const key = resolveReviewBuiltinModuleKey(scope, dim.id, dim.title);
    if (isReviewFactModuleKey(key)) continue;
    const filled = dim.columns.some(col => (fields[col.id] ?? '').trim().length > 0);
    if (!filled) return dim.id;
  }
  return null;
}

export function formatNextReminderShort(fireAt: Date): string {
  const clock = formatDailyReviewReminderClock(fireAt.getHours(), fireAt.getMinutes());
  const today = formatYmd(new Date());
  const fireYmd = formatYmd(fireAt);
  if (fireYmd === today) return `今日 ${clock}`;
  return `周${WEEKDAY_LABELS[fireAt.getDay()]} ${clock}`;
}