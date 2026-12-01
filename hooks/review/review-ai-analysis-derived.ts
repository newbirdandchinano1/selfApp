/**
 * AI 复盘分析纯规则 / 图表派生（2.F.5）：无 React。
 */
import type { DailyEntry } from '@/hooks/review/review-utils';
import type { ReviewAiScope } from '@/lib/review/review-ai-analysis';
import {
  parseReviewAiPayload,
  type ReviewAiPayload,
} from '@/lib/review/review-ai-sections';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';

export const REVIEW_AI_CHART_W = 310;
export const REVIEW_AI_CHART_H = 52;
export const REVIEW_AI_CHART_INSET_X = 4;
export const REVIEW_AI_CHART_INSET_Y = 6;
/** 设计稿 AI 面板：骨架至少 shimmer 1.2s */
export const REVIEW_AI_SHIMMER_MS = 1200;

export const REVIEW_AI_MOOD_SCORE: Record<string, number> = {
  '😀': 1,
  '🥳': 0.92,
  '😎': 0.82,
  '🙂': 0.66,
  '😐': 0.5,
  '😴': 0.36,
  '😤': 0.28,
  '😔': 0.18,
};

export function plainLength(fields: ReviewFieldValues): number {
  let total = 0;
  for (const value of Object.values(fields ?? {})) {
    total += (value ?? '').replace(/\s+/g, '').length;
  }
  return total;
}

export function suggestListTitle(scope: ReviewAiScope): string {
  if (scope === 'daily') return '明天可以试试';
  if (scope === 'monthly') return '下月可以试试';
  return '下周可以试试';
}

export function seriesPoints(values: (number | null)[]): { x: number; y: number }[] {
  const innerW = REVIEW_AI_CHART_W - REVIEW_AI_CHART_INSET_X * 2;
  const innerH = REVIEW_AI_CHART_H - REVIEW_AI_CHART_INSET_Y * 2;
  const n = Math.max(1, values.length - 1);
  const pts: { x: number; y: number }[] = [];
  values.forEach((value, index) => {
    if (value == null) return;
    pts.push({
      x: REVIEW_AI_CHART_INSET_X + (index / n) * innerW,
      y: REVIEW_AI_CHART_INSET_Y + (1 - value) * innerH,
    });
  });
  return pts;
}

export function buildSeriesPath(values: (number | null)[]): string {
  const pts = seriesPoints(values);
  if (pts.length === 0) return '';
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

export function buildAreaPath(values: (number | null)[]): string {
  const pts = seriesPoints(values);
  if (pts.length === 0) return '';
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1]!;
  const first = pts[0]!;
  return `${line} L${last.x.toFixed(1)},${REVIEW_AI_CHART_H} L${first.x.toFixed(1)},${REVIEW_AI_CHART_H} Z`;
}

export function trendArrow(values: (number | null)[]): string {
  const nums = values.filter((v): v is number => v != null);
  if (nums.length < 2) return '→';
  const delta = nums[nums.length - 1]! - nums[0]!;
  if (delta > 0.08) return '↗';
  if (delta < -0.08) return '↘';
  return '→';
}

export function weekEndYmdFromStart(weekStartYmd: string): string {
  const start = new Date(
    Number(weekStartYmd.slice(0, 4)),
    Number(weekStartYmd.slice(5, 7)) - 1,
    Number(weekStartYmd.slice(8, 10)),
  );
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(
    end.getDate(),
  ).padStart(2, '0')}`;
}

export type FilledDimension = { title: string; filled: boolean };

export function listFilledDimensions(
  template: ReviewDimensionTemplate[],
  fields: ReviewFieldValues,
): FilledDimension[] {
  return template
    .map(dim => ({
      title: dim.title,
      filled: dim.columns.some(col => (fields[col.id] ?? '').trim().length > 0),
    }))
    .filter(item => item.filled);
}

export function buildReviewAiHeroTags(params: {
  payload: ReviewAiPayload;
  filledDimensions: FilledDimension[];
  scope: ReviewAiScope;
}): string[] {
  const { payload, filledDimensions, scope } = params;
  if (payload.tags.length > 0) return payload.tags.slice(0, 4);
  if (filledDimensions.length > 0) return filledDimensions.slice(0, 4).map(item => item.title);
  return scope === 'daily' ? ['今日暂无记录'] : ['本周暂无记录'];
}

export function buildReviewAiHeadline(params: {
  payload: ReviewAiPayload;
  filledDimensions: FilledDimension[];
  scope: ReviewAiScope;
}): string {
  const { payload, filledDimensions, scope } = params;
  if (payload.title.trim()) return payload.title.trim();
  if (filledDimensions.length === 0) {
    return scope === 'daily'
      ? '这一天，还没有留下可以被观察的文字。'
      : '这一周，还没有留下可以被观察的文字。';
  }
  return `你在${filledDimensions
    .slice(0, 2)
    .map(item => item.title)
    .join('、')}之间留下了痕迹。`;
}

export function buildReviewAiOverviewBody(params: {
  payload: ReviewAiPayload;
  periodLabel: string;
}): string {
  const { payload, periodLabel } = params;
  if (payload.overview.trim()) return payload.overview.trim();
  return `不是所有进展都需要被量化。分析只基于你在${periodLabel}写下的内容。`;
}

export function buildMoodSeries(
  dailyEntries: DailyEntry[],
  moodByYmd: Record<string, string>,
): (number | null)[] {
  return dailyEntries.map(entry => {
    const mood = moodByYmd[entry.ymd];
    if (!mood) return null;
    const score = REVIEW_AI_MOOD_SCORE[mood];
    return score == null ? null : score;
  });
}

export function buildEnergySeries(dailyEntries: DailyEntry[]): (number | null)[] {
  const lengths = dailyEntries.map(entry => plainLength(entry.fields));
  const max = Math.max(1, ...lengths);
  return lengths.map(length => (length > 0 ? length / max : null));
}

export function parseReviewAiText(text: string): ReviewAiPayload {
  return parseReviewAiPayload(text);
}
