/**
 * 道路节点编辑：表单纯规则（无 React）。
 * 脏检查 / 派生 / extra_data 拼装 / AI 合并 / 路由参数解析；
 * 落库经 edit-life-road-node-persist，不经本文件。
 */
import type { AiLifeRoadNodeUpdateApply } from '@/components/profile/ai-life-road-node-update-sheet';
import {
  LIFE_ROAD_ACCEPTANCE_MAX_ITEMS,
  flattenAcceptanceItems,
  lifeRoadItemNoun,
  parseAcceptanceCriteria,
  writeAcceptanceCriteria,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import {
  parseWeekGoals,
  weekGoalFingerprint,
  writeWeekGoals,
  type LifeRoadWeekGoalsMap,
} from '@/lib/life-road/life-road-weeks';
import {
  LIFE_ROAD_NOTE_MAX,
  LIFE_ROAD_TITLE_MAX,
  QUARTER_MONTHS,
  parseLifeRoadNodeKind,
  type LifeRoadNodeKind,
  type LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import type {
  CreateLifeRoadNodeInput,
  LifeRoadNodeRow,
  UpdateLifeRoadNodeInput,
} from '@/lib/repositories/life-road/life-road-node.types';
import { buildLifeRoadSlotLabel } from '@/lib/life-road/life-road-screen-rules';
import {
  mergeRewardPointsIntoExtraData,
  normalizeRewardPoints,
  parseRewardPointsFromExtraData,
} from '@/lib/reward-points';

export type EditNodeFormBaseline = {
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  /** 节点完成奖励积分（抵达时发放） */
  rewardPoints: number;
  acceptanceKey: string;
  weekGoalsKey: string;
};

export type EditNodeFormSnapshot = {
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  rewardPoints: number;
  acceptance: LifeRoadAcceptanceItem[];
  weekGoals: LifeRoadWeekGoalsMap;
  extraDataBase: string | null;
  kind: LifeRoadNodeKind;
  calendarYear: number | null;
  quarter: number | null | undefined;
  month: number | null | undefined;
};

export type EditNodeRouteParams = {
  id: string;
  kind?: string;
  year?: string;
  quarter?: string;
  month?: string;
  parent_id?: string;
};

export type ParsedEditNodeRoute = {
  isNew: boolean;
  paramKind: LifeRoadNodeKind;
  paramYear: number;
  paramQuarter: number | undefined;
  paramMonth: number | undefined;
  parentId: string | null;
  initialNodeId: string | null;
  initialCalendarYear: number | null;
};

export function acceptanceFingerprint(items: LifeRoadAcceptanceItem[]): string {
  return flattenAcceptanceItems(items)
    .map(
      (it) =>
        `${it.id}:${it.done ? 1 : 0}:${it.priority ?? 'p1'}:rp${normalizeRewardPoints(it.reward_points)}:${it.text.trim()}:li${it.link_item_id ?? ''}:q${it.link_quarter ?? ''}:m${it.link_month ?? ''}`,
    )
    .join('|');
}

export function emptyEditNodeBaseline(): EditNodeFormBaseline {
  return {
    title: '',
    note: '',
    status: 'on_track',
    rewardPoints: 0,
    acceptanceKey: '',
    weekGoalsKey: '',
  };
}

export function buildEditNodeBaseline(
  title: string,
  note: string,
  status: LifeRoadNodeStatus,
  acceptance: LifeRoadAcceptanceItem[],
  weekGoals: LifeRoadWeekGoalsMap,
  rewardPoints = 0,
): EditNodeFormBaseline {
  return {
    title,
    note,
    status,
    rewardPoints: normalizeRewardPoints(rewardPoints),
    acceptanceKey: acceptanceFingerprint(acceptance),
    weekGoalsKey: weekGoalFingerprint(weekGoals),
  };
}

/** 从节点行 hydrate 表单快照 + baseline（加载成功后一次产出） */
export function hydrateEditNodeFromRow(row: LifeRoadNodeRow): {
  snapshot: EditNodeFormSnapshot;
  baseline: EditNodeFormBaseline;
} {
  const acceptance = parseAcceptanceCriteria(row.extra_data);
  const weekGoals = parseWeekGoals(row.extra_data);
  const rewardPoints = parseRewardPointsFromExtraData(row.extra_data);
  const snapshot: EditNodeFormSnapshot = {
    title: row.title,
    note: row.note ?? '',
    status: row.status,
    rewardPoints,
    acceptance,
    weekGoals,
    extraDataBase: row.extra_data ?? null,
    kind: row.kind,
    calendarYear: row.calendar_year,
    quarter: row.quarter,
    month: row.month,
  };
  return {
    snapshot,
    baseline: buildEditNodeBaseline(
      snapshot.title,
      snapshot.note,
      snapshot.status,
      acceptance,
      weekGoals,
      rewardPoints,
    ),
  };
}

export function parseEditNodeRouteParams(
  params: EditNodeRouteParams,
): ParsedEditNodeRoute {
  const isNew = !params.id || params.id === 'new';
  let paramKind: LifeRoadNodeKind = 'month';
  try {
    paramKind = parseLifeRoadNodeKind(params.kind ?? 'month');
  } catch {
    paramKind = 'month';
  }
  const paramYear = params.year ? Number(params.year) : new Date().getFullYear();
  const paramQuarter = params.quarter ? Number(params.quarter) : undefined;
  const paramMonth = params.month ? Number(params.month) : undefined;
  const parentId = params.parent_id?.trim() || null;
  return {
    isNew,
    paramKind,
    paramYear,
    paramQuarter,
    paramMonth,
    parentId,
    initialNodeId: isNew ? null : params.id,
    initialCalendarYear:
      paramKind === 'multi' || paramKind === 'farther' ? null : paramYear,
  };
}

export function isEditNodeDirty(
  baseline: EditNodeFormBaseline | null,
  title: string,
  note: string,
  status: LifeRoadNodeStatus,
  acceptanceKey: string,
  weekGoalsKey: string,
  rewardPoints = 0,
): boolean {
  if (!baseline) return false;
  return (
    title.trim() !== baseline.title.trim() ||
    note.trim() !== baseline.note.trim() ||
    status !== baseline.status ||
    normalizeRewardPoints(rewardPoints) !== normalizeRewardPoints(baseline.rewardPoints) ||
    acceptanceKey !== baseline.acceptanceKey ||
    weekGoalsKey !== baseline.weekGoalsKey
  );
}

export function canSaveEditNode(input: {
  title: string;
  saving: boolean;
  loading: boolean;
  /** @deprecated 保留入参兼容；是否可存只看 dirty */
  isNew?: boolean;
  dirty: boolean;
}): boolean {
  // 必须 dirty：新建首次保存后 markClean，避免 isNew 一直为 true 导致自动保存死循环
  return (
    Boolean(input.title.trim()) &&
    !input.saving &&
    !input.loading &&
    input.dirty
  );
}

/** @deprecated 旧槽位连接；新指派见 parentLinkModeForKind */
export function resolveEditNodeLinkMode(
  kind: LifeRoadNodeKind,
): 'quarter' | 'month' | null {
  if (kind === 'year') return 'quarter';
  if (kind === 'quarter') return 'month';
  return null;
}

export function resolveEditNodeLinkMonthOptions(
  kind: LifeRoadNodeKind,
  quarter: number | null | undefined,
): number[] {
  if (kind !== 'quarter') return [];
  const q = (quarter ?? 1) as 1 | 2 | 3 | 4;
  return [...(QUARTER_MONTHS[q] ?? QUARTER_MONTHS[1])];
}

export function buildEditNodeSlotLabel(
  kind: LifeRoadNodeKind,
  calendarYear: number | null,
  quarter: number | null | undefined,
  month: number | null | undefined,
): string {
  return buildLifeRoadSlotLabel(kind, calendarYear, quarter, month);
}

export function editNodeItemNoun(kind: LifeRoadNodeKind) {
  return lifeRoadItemNoun(kind);
}

export function clampEditNodeTitle(text: string): string {
  return [...text].slice(0, LIFE_ROAD_TITLE_MAX).join('');
}

export function clampEditNodeNote(text: string): string {
  return [...text].slice(0, LIFE_ROAD_NOTE_MAX).join('');
}

/** 验收项 + 节点奖励分 +（月节点）周目标写入 extra_data */
export function buildEditNodeExtraData(
  extraDataBase: string | null,
  acceptance: LifeRoadAcceptanceItem[],
  weekGoals: LifeRoadWeekGoalsMap,
  kind: LifeRoadNodeKind,
  rewardPoints = 0,
): string | null {
  let extra_data = writeAcceptanceCriteria(extraDataBase, acceptance);
  if (kind === 'month') {
    extra_data = writeWeekGoals(extra_data, weekGoals);
  }
  extra_data = mergeRewardPointsIntoExtraData(extra_data, rewardPoints);
  return extra_data;
}

export function buildCreateNodeInput(input: {
  kind: LifeRoadNodeKind;
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  calendarYear: number | null;
  quarter: number | null | undefined;
  month: number | null | undefined;
  parentId: string | null;
  extraData: string | null;
}): CreateLifeRoadNodeInput {
  const { kind } = input;
  return {
    kind,
    title: input.title,
    note: input.note.trim() ? input.note : null,
    status: input.status,
    calendar_year: kind === 'multi' || kind === 'farther' ? null : input.calendarYear,
    quarter: kind === 'quarter' || kind === 'month' ? input.quarter ?? null : null,
    month: kind === 'month' ? input.month ?? null : null,
    parent_id: input.parentId,
    extra_data: input.extraData,
  };
}

export function buildUpdateNodePatch(input: {
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  extraData: string | null;
}): UpdateLifeRoadNodeInput {
  return {
    title: input.title,
    note: input.note.trim() ? input.note : null,
    status: input.status,
    extra_data: input.extraData,
  };
}

/** AI 更新：合并标题/梗概补丁到当前值 */
export function applyAiNodeUpdateFields(
  current: { title: string; note: string },
  patch: AiLifeRoadNodeUpdateApply,
): { title: string; note: string } {
  let title = current.title;
  let note = current.note;
  if (patch.title) title = clampEditNodeTitle(patch.title);
  if ('note' in patch) {
    const n = patch.note?.trim() ?? '';
    note = clampEditNodeNote(n);
  }
  return { title, note };
}

/** AI / 验收建议：去重追加，受 LIFE_ROAD_ACCEPTANCE_MAX_ITEMS 限制 */
export function mergeAcceptanceItems(
  prev: LifeRoadAcceptanceItem[],
  incoming: LifeRoadAcceptanceItem[],
  opts?: { countFlat?: boolean },
): LifeRoadAcceptanceItem[] {
  const countFlat = opts?.countFlat ?? false;
  const used = countFlat
    ? flattenAcceptanceItems(prev).length
    : prev.length;
  const room = Math.max(0, LIFE_ROAD_ACCEPTANCE_MAX_ITEMS - used);
  if (room <= 0) return prev;
  const existing = new Set(
    (countFlat ? flattenAcceptanceItems(prev) : prev).map((p) =>
      p.text.trim().toLowerCase(),
    ),
  );
  const add = incoming
    .filter((a) => a.text.trim() && !existing.has(a.text.trim().toLowerCase()))
    .slice(0, room);
  return add.length ? [...prev, ...add] : prev;
}

export function acceptanceTextsOf(
  acceptance: LifeRoadAcceptanceItem[],
): string[] {
  return flattenAcceptanceItems(acceptance)
    .map((a) => a.text)
    .filter(Boolean);
}

export function acceptanceCountOf(
  acceptance: LifeRoadAcceptanceItem[],
): number {
  return flattenAcceptanceItems(acceptance).length;
}

export function showEditNodeQuarterNav(
  kind: LifeRoadNodeKind,
  calendarYear: number | null,
  quarter: number | null | undefined,
): boolean {
  return kind === 'quarter' && calendarYear != null && quarter != null;
}

export function showEditNodeMonthSection(
  kind: LifeRoadNodeKind,
  calendarYear: number | null,
  month: number | null | undefined,
): boolean {
  return kind === 'month' && calendarYear != null && month != null;
}
