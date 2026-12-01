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
  writeLifeRoadNodeCreate,
  writeLifeRoadNodeDelete,
  writeLifeRoadNodeUpdate,
} from '@/hooks/life-road/life-road-entity-writes';
import { loadMonthLinkedProjects } from '@/hooks/life-road/life-road-road-aggregation';
import type { MonthWeekProjectRef } from '@/components/life-road/MonthWeekProjectsEditor';
import type { LifeRoadAcceptanceItem } from '@/lib/life-road/life-road-acceptance';
import type { LifeRoadWeekGoalEntry } from '@/lib/life-road/life-road-weeks';
import type { LifeRoadNodeKind, LifeRoadNodeStatus } from '@/lib/life-road/life-road-node-model';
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

export type SaveEditNodeInput = {
  isNew: boolean;
  nodeId: string | null;
  kind: LifeRoadNodeKind;
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  acceptance: LifeRoadAcceptanceItem[];
  weekGoals: Record<string, LifeRoadWeekGoalEntry>;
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
    );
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
    return { ok: true, created: false, node: updated };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function deleteEditLifeRoadNode(nodeId: string): Promise<void> {
  await writeLifeRoadNodeDelete(nodeId);
}
