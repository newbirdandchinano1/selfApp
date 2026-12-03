/**
 * 道路节点编辑：加载 / 保存 / 删除纯编排（无 React）。
 * 经 life-road-entity-writes 落库；月挂载项目经 life-road-road-aggregation。
 * 表单规则在 edit-life-road-node-form；本文件只拼写与读。
 */
import {
  buildCreateNodeInput,
  buildEditNodeExtraData,
  buildUpdateNodePatch,
  hydrateEditNodeFromRow,
  type EditNodeFormBaseline,
  type EditNodeFormSnapshot,
} from '@/hooks/life-road/edit-life-road-node-form';
import {
  loadLifeDirectionLocal,
  loadLifeRoadNodeById,
  loadLifeRoadNodes,
  writeLifeRoadNodeCreate,
  writeLifeRoadNodeDelete,
  writeLifeRoadNodeUpdate,
} from '@/hooks/life-road/life-road-entity-writes';
import { loadMonthLinkedProjects } from '@/hooks/life-road/life-road-road-aggregation';
import type { MonthWeekProjectRef } from '@/components/life-road/MonthWeekProjectsEditor';
import {
  parseAcceptanceCriteria,
  parentLinkModeForKind,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import type { LifeRoadWeekGoalsMap } from '@/lib/life-road/life-road-weeks';
import {
  monthToQuarter,
  type LifeRoadNodeKind,
  type LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import { syncLifeRoadPointsAfterSave } from '@/lib/repositories/life-road';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';

export type LoadEditNodeResult =
  | { ok: true; nodeId: string; snapshot: EditNodeFormSnapshot; baseline: EditNodeFormBaseline }
  | { ok: false; reason: 'missing' };

/** 按 id 加载节点并 hydrate 表单快照 */
export async function loadEditLifeRoadNode(
  id: string,
): Promise<LoadEditNodeResult> {
  const row = await loadLifeRoadNodeById(id, { serverFallback: true });
  if (!row) return { ok: false, reason: 'missing' };
  const { snapshot, baseline } = hydrateEditNodeFromRow(row);
  return { ok: true, nodeId: row.id, snapshot, baseline };
}

export async function loadEditNodeDirectionBody(): Promise<string> {
  try {
    const dir = await loadLifeDirectionLocal();
    return dir?.body?.trim() ?? '';
  } catch {
    return '';
  }
}

export async function loadEditNodeMonthProjects(
  monthId: string | null,
): Promise<MonthWeekProjectRef[]> {
  return loadMonthLinkedProjects(monthId);
}

function findActiveYearNode(
  nodes: LifeRoadNodeRow[],
  calendarYear: number,
): LifeRoadNodeRow | undefined {
  return nodes.find(
    (n) =>
      n.kind === 'year' &&
      n.calendar_year === calendarYear &&
      n.status !== 'dropped',
  );
}

function findActiveQuarterNode(
  nodes: LifeRoadNodeRow[],
  calendarYear: number,
  quarter: number,
): LifeRoadNodeRow | undefined {
  return nodes.find(
    (n) =>
      n.kind === 'quarter' &&
      n.calendar_year === calendarYear &&
      n.quarter === quarter &&
      n.status !== 'dropped',
  );
}

/**
 * 加载上层 + 上上层达标清单（月→季+年；季→年）。
 * 槽位不存在或无清单 → 对应数组为空。
 */
export async function loadEditNodeAcceptanceLineage(input: {
  kind: LifeRoadNodeKind;
  calendarYear: number | null;
  quarter: number | null | undefined;
  month: number | null | undefined;
}): Promise<{
  parentAcceptance: LifeRoadAcceptanceItem[];
  grandparentAcceptance: LifeRoadAcceptanceItem[];
}> {
  const empty = { parentAcceptance: [], grandparentAcceptance: [] };
  const mode = parentLinkModeForKind(input.kind);
  if (!mode || input.calendarYear == null) return empty;
  try {
    const nodes = await loadLifeRoadNodes({ serverFallback: true });
    const year = input.calendarYear;
    if (mode === 'year') {
      // 编辑季：上层=年，无上上层
      const parent = findActiveYearNode(nodes, year);
      return {
        parentAcceptance: parent
          ? parseAcceptanceCriteria(parent.extra_data)
          : [],
        grandparentAcceptance: [],
      };
    }
    // 编辑月：上层=季，上上层=年
    const q =
      input.quarter != null
        ? Number(input.quarter)
        : input.month != null
          ? monthToQuarter(Number(input.month))
          : null;
    if (q == null) return empty;
    const quarterNode = findActiveQuarterNode(nodes, year, q);
    const yearNode = findActiveYearNode(nodes, year);
    return {
      parentAcceptance: quarterNode
        ? parseAcceptanceCriteria(quarterNode.extra_data)
        : [],
      grandparentAcceptance: yearNode
        ? parseAcceptanceCriteria(yearNode.extra_data)
        : [],
    };
  } catch {
    return empty;
  }
}

/** @deprecated 请用 loadEditNodeAcceptanceLineage */
export async function loadEditNodeParentAcceptance(input: {
  kind: LifeRoadNodeKind;
  calendarYear: number | null;
  quarter: number | null | undefined;
  month: number | null | undefined;
}): Promise<LifeRoadAcceptanceItem[]> {
  const { parentAcceptance } = await loadEditNodeAcceptanceLineage(input);
  return parentAcceptance;
}

export type SaveEditNodeInput = {
  isNew: boolean;
  nodeId: string | null;
  kind: LifeRoadNodeKind;
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  rewardPoints: number;
  acceptance: LifeRoadAcceptanceItem[];
  weekGoals: LifeRoadWeekGoalsMap;
  extraDataBase: string | null;
  calendarYear: number | null;
  quarter: number | null | undefined;
  month: number | null | undefined;
  parentId: string | null;
};

export type SaveEditNodeResult =
  | { ok: true; created: boolean; node: LifeRoadNodeRow }
  | { ok: false; error: unknown };

/** 拼 extra_data + create/update；调用方负责 toast / 导航 */
export async function saveEditLifeRoadNode(
  input: SaveEditNodeInput,
): Promise<SaveEditNodeResult> {
  try {
    const extra_data = buildEditNodeExtraData(
      input.extraDataBase,
      input.acceptance,
      input.weekGoals,
      input.kind,
      input.rewardPoints,
    );

    let prevStatus: LifeRoadNodeStatus | null = null;
    let prevAcceptance: LifeRoadAcceptanceItem[] = [];
    if (!input.isNew && input.nodeId) {
      const prev = await loadLifeRoadNodeById(input.nodeId, { serverFallback: false });
      if (prev) {
        prevStatus = prev.status;
        prevAcceptance = parseAcceptanceCriteria(prev.extra_data);
      }
    }

    if (input.isNew || !input.nodeId) {
      const created = await writeLifeRoadNodeCreate(
        buildCreateNodeInput({
          kind: input.kind,
          title: input.title,
          note: input.note,
          status: input.status,
          calendarYear: input.calendarYear,
          quarter: input.quarter,
          month: input.month,
          parentId: input.parentId,
          extraData: extra_data,
        }),
      );
      await syncLifeRoadPointsAfterSave({
        nodeId: created.id,
        prevStatus: null,
        nextStatus: input.status,
        prevAcceptance: [],
        nextAcceptance: input.acceptance,
        nextExtraData: extra_data,
      });
      return { ok: true, created: true, node: created };
    }
    const updated = await writeLifeRoadNodeUpdate(
      input.nodeId,
      buildUpdateNodePatch({
        title: input.title,
        note: input.note,
        status: input.status,
        extraData: extra_data,
      }),
    );
    await syncLifeRoadPointsAfterSave({
      nodeId: input.nodeId,
      prevStatus,
      nextStatus: input.status,
      prevAcceptance,
      nextAcceptance: input.acceptance,
      nextExtraData: extra_data,
    });
    return { ok: true, created: false, node: updated };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function deleteEditLifeRoadNode(nodeId: string): Promise<void> {
  await writeLifeRoadNodeDelete(nodeId);
}
