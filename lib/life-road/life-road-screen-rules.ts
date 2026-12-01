/**
 * 道路跨页共享纯规则（Hub / 全景 / 编辑页）。
 * 无 React；槽位文案、草稿路由、方向 keywords、viewMode。
 */
import {
  LIFE_ROAD_NODE_KIND_LABELS,
  monthLabel,
  monthToQuarter,
  quarterLabel,
  type LifeRoadNodeKind,
} from '@/lib/life-road/life-road-node-model';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';

export type LifeRoadViewMode = 'hub' | 'panorama';

export type LifeRoadDraftTarget =
  | { mode: 'edit'; node: LifeRoadNodeRow }
  | {
      mode: 'create';
      kind: LifeRoadNodeKind;
      calendar_year?: number;
      quarter?: number;
      month?: number;
      parent_id?: string | null;
    };

/** 编辑页路由 params（create / edit） */
export type LifeRoadNodeRouteParams = {
  id: string;
  kind?: string;
  year?: string;
  quarter?: string;
  month?: string;
  parent_id?: string;
};

export function resolveLifeRoadViewMode(
  manualMode: LifeRoadViewMode | null,
  focusMonthId: string | null,
  modeParam: string | null,
): LifeRoadViewMode {
  return (
    manualMode ??
    (focusMonthId || modeParam === 'panorama' ? 'panorama' : 'hub')
  );
}

/** 本月目标空窗 → 创建草稿（挂到当前季节点） */
export function buildCreateCurrentMonthDraft(input: {
  yearNow: number;
  monthNow: number;
  parentId: string | null;
}): LifeRoadDraftTarget {
  return {
    mode: 'create',
    kind: 'month',
    calendar_year: input.yearNow,
    quarter: monthToQuarter(input.monthNow),
    month: input.monthNow,
    parent_id: input.parentId,
  };
}

/** 草稿目标 → edit-life-road-node 路由参数 */
export function lifeRoadDraftToRouteParams(
  target: LifeRoadDraftTarget,
): LifeRoadNodeRouteParams {
  if (target.mode === 'edit') {
    return { id: target.node.id };
  }
  const params: LifeRoadNodeRouteParams = {
    id: 'new',
    kind: target.kind,
  };
  if (target.calendar_year != null) params.year = String(target.calendar_year);
  if (target.quarter != null) params.quarter = String(target.quarter);
  if (target.month != null) params.month = String(target.month);
  if (target.parent_id) params.parent_id = target.parent_id;
  return params;
}

/** 总方向 extra_data.keywords；坏数据静默为空 */
export function parseDirectionKeywords(raw: string | null | undefined): string[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return [];
    const keywords = (parsed as { keywords?: unknown }).keywords;
    if (!Array.isArray(keywords)) return [];
    return keywords.filter((k): k is string => typeof k === 'string' && k.trim().length > 0);
  } catch {
    return [];
  }
}

export function buildLifeRoadSlotLabel(
  kind: LifeRoadNodeKind,
  calendarYear: number | null,
  quarter: number | null | undefined,
  month: number | null | undefined,
): string {
  if (kind === 'multi' || kind === 'farther') return LIFE_ROAD_NODE_KIND_LABELS[kind];
  if (kind === 'year') return `${calendarYear ?? ''} 年目标`.trim();
  if (kind === 'quarter') {
    return `${calendarYear ?? ''} ${quarterLabel(quarter ?? 1)}`.trim();
  }
  if (kind === 'month') {
    return `${calendarYear ?? ''} ${monthLabel(month ?? 1)}`.trim();
  }
  return LIFE_ROAD_NODE_KIND_LABELS[kind];
}

export function pickSearchParam(
  raw: string | string[] | undefined,
): string | null {
  const s = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : '';
  return (s ?? '').trim() || null;
}

export function truncatePreview(text: string, max = 11): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
