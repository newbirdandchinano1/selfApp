/**
 * 道路节点清单：存于 life_road_nodes.extra_data.acceptance_criteria。
 * 年 / 季 =「目标」；月 =「任务」。
 * 年/季/月：从上至下按 P0–P3 分层列表（旧月四象限数据 P4 仍可读）。
 * 层层指派：季条目可 `link_item_id` 指向年清单任意一层；月条目指向季清单任意一层。
 * 下层可自命名，语义挂上层；旧 `link_quarter` / `link_month` 仅兼容读。
 * 月可嵌套子任务；叶子后可快速建项目。不进任务日历 / 截止日期。
 * 完成加分：条目可选 `reward_points`；勾选完成时发放（见 life-road-points-grant）。
 */
import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  LifeRoadValidationError,
  monthLabel,
  quarterLabel,
  type LifeRoadNodeKind,
} from '@/lib/life-road/life-road-node-model';
import { normalizeRewardPoints } from '@/lib/reward-points';

export const LIFE_ROAD_ACCEPTANCE_EXTRA_KEY = 'acceptance_criteria';
export const LIFE_ROAD_ACCEPTANCE_MAX_ITEMS = 40;
export const LIFE_ROAD_ACCEPTANCE_TEXT_MAX = 80;
export const LIFE_ROAD_ACCEPTANCE_MAX_DEPTH = 3;

/** 全量优先级并集：列表主用 P0–P3；P4 兼容旧月四象限数据 */
export const LIFE_ROAD_ACCEPTANCE_PRIORITIES = ['p0', 'p1', 'p2', 'p3', 'p4'] as const;
export type LifeRoadAcceptancePriority = (typeof LIFE_ROAD_ACCEPTANCE_PRIORITIES)[number];

/** 列表分层：P0 最高 → P3（年/季/月共用） */
export const LIFE_ROAD_ACCEPTANCE_LIST_PRIORITIES = ['p0', 'p1', 'p2', 'p3'] as const;
export type LifeRoadAcceptanceListPriority =
  (typeof LIFE_ROAD_ACCEPTANCE_LIST_PRIORITIES)[number];

/** @deprecated 旧月四象限格子；布局已统一为列表 */
export const LIFE_ROAD_ACCEPTANCE_QUADRANT_PRIORITIES = ['p1', 'p2', 'p3', 'p4'] as const;
export type LifeRoadAcceptanceQuadrantPriority =
  (typeof LIFE_ROAD_ACCEPTANCE_QUADRANT_PRIORITIES)[number];

/** 预览布局：年/季/月均为纵向分层列表 */
export type LifeRoadAcceptanceLayout = 'priority-list' | 'quadrant';

export function lifeRoadAcceptanceLayout(
  _kind?: LifeRoadNodeKind,
): LifeRoadAcceptanceLayout {
  return 'priority-list';
}

export const LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS: Record<
  LifeRoadAcceptancePriority,
  string
> = {
  p0: 'P0',
  p1: 'P1',
  p2: 'P2',
  p3: 'P3',
  p4: 'P4',
};

/** 优先级完整文案（列表分层 / 四象限共用） */
export const LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT: Record<
  LifeRoadAcceptancePriority,
  string
> = {
  p0: '最高优先',
  p1: '紧急重要',
  p2: '紧急不重要',
  p3: '不紧急重要',
  p4: '不紧急不重要',
};

export const LIFE_ROAD_ACCEPTANCE_PRIORITY_HINTS: Record<
  LifeRoadAcceptancePriority,
  string
> = {
  p0: '必须达成',
  p1: '立刻做',
  p2: '尽快处理',
  p3: '计划安排',
  p4: '有空再做',
};

/** 用户可见名词：年/季=目标，月=任务 */
export type LifeRoadItemNoun = '目标' | '任务';

export function lifeRoadItemNoun(kind: LifeRoadNodeKind): LifeRoadItemNoun {
  return kind === 'month' ? '任务' : '目标';
}

export type LifeRoadAcceptanceItem = {
  id: string;
  text: string;
  done: boolean;
  /** 顶层优先级：列表分层常用 P0–P3 */
  priority: LifeRoadAcceptancePriority;
  /**
   * 完成该条目时的奖励积分（可负）；0 / 省略表示不加分。
   * 与任务/项目 `extra_data.reward_points` 同口径。
   */
  reward_points?: number;
  /**
   * 指向上一层达标清单中的任意条目 id（季→年、月→季）。
   * 本层 `text` 可另取名；语义归属靠此引用。
   */
  link_item_id?: string | null;
  /** @deprecated 兼容旧数据：年条目 → 季槽 1–4 */
  link_quarter?: 1 | 2 | 3 | 4 | null;
  /** @deprecated 兼容旧数据：季条目 → 月槽 1–12 */
  link_month?: number | null;
  /** 子任务（仅月节点嵌套，对齐项目子任务） */
  children?: LifeRoadAcceptanceItem[];
};

/** 下层编辑时：指派来源（年/季/月清单；周目标用 month） */
export type LifeRoadAcceptanceParentLinkMode = 'year' | 'quarter' | 'month' | null;

export function parentLinkModeForKind(
  kind: LifeRoadNodeKind,
): LifeRoadAcceptanceParentLinkMode {
  if (kind === 'quarter') return 'year';
  if (kind === 'month') return 'quarter';
  return null;
}

export function parentLinkNoun(
  mode: LifeRoadAcceptanceParentLinkMode,
): LifeRoadItemNoun | null {
  if (mode === 'year' || mode === 'quarter') return '目标';
  if (mode === 'month') return '任务';
  return null;
}

export function parentLinkSectionTitle(
  mode: LifeRoadAcceptanceParentLinkMode,
): string | null {
  if (mode === 'year') return '指派自年目标';
  if (mode === 'quarter') return '指派自季目标';
  if (mode === 'month') return '指派自月达标';
  return null;
}

function unicodeLen(text: string): number {
  return [...text].length;
}

function parseExtraObject(raw: string | null | undefined): Record<string, unknown> {
  if (raw == null || !String(raw).trim()) return {};
  try {
    const parsed = JSON.parse(String(raw)) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...(parsed as Record<string, unknown>) };
    }
  } catch {
    /* 非 JSON 旧值 */
  }
  return {};
}

function parseLinkQuarter(raw: unknown): 1 | 2 | 3 | 4 | null {
  if (raw == null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (n === 1 || n === 2 || n === 3 || n === 4) return n;
  return null;
}

function parseLinkMonth(raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 12) return null;
  return n;
}

function parseLinkItemId(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  const id = String(raw).trim();
  if (!id) return null;
  return id.slice(0, 36);
}

/** 兼容数字 0–4、大小写、脏数据；未知一律 p1（避免 group[priority] 为 undefined） */
export function parsePriority(raw: unknown): LifeRoadAcceptancePriority {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (s === 'p0' || s === '0') return 'p0';
  if (s === 'p2' || s === '2') return 'p2';
  if (s === 'p3' || s === '3') return 'p3';
  if (s === 'p4' || s === '4') return 'p4';
  if (s === 'p1' || s === '1') return 'p1';
  return 'p1';
}

function normalizeItem(
  raw: unknown,
  depth: number,
): LifeRoadAcceptanceItem | null {
  if (depth > LIFE_ROAD_ACCEPTANCE_MAX_DEPTH) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const text = String(o.text ?? '').trim();
  if (!text) return null;
  const idRaw = String(o.id ?? '').trim();
  const id = idRaw || makeTimestampEntityId('lac_', 6);
  const link_item_id = parseLinkItemId(o.link_item_id);
  const link_quarter = parseLinkQuarter(o.link_quarter);
  const link_month = parseLinkMonth(o.link_month);
  const childrenRaw = Array.isArray(o.children) ? o.children : [];
  const children: LifeRoadAcceptanceItem[] = [];
  for (const child of childrenRaw) {
    const n = normalizeItem(child, depth + 1);
    if (n) children.push(n);
  }
  const rewardPoints = normalizeRewardPoints(o.reward_points);
  const item: LifeRoadAcceptanceItem = {
    id: id.slice(0, 36),
    text: text.slice(0, LIFE_ROAD_ACCEPTANCE_TEXT_MAX),
    done: Boolean(o.done),
    // 子任务跟随父层展示，自身 priority 仍规范化以便序列化稳定
    priority: depth === 1 ? parsePriority(o.priority) : 'p1',
    children,
  };
  if (rewardPoints !== 0) item.reward_points = rewardPoints;
  if (link_item_id != null) item.link_item_id = link_item_id;
  if (link_quarter != null) item.link_quarter = link_quarter;
  if (link_month != null) item.link_month = link_month;
  return item;
}

/** 从 extra_data 读取目标/任务树；坏数据静默为空列表 */
export function parseAcceptanceCriteria(
  extraData: string | null | undefined,
): LifeRoadAcceptanceItem[] {
  const obj = parseExtraObject(extraData);
  const list = obj[LIFE_ROAD_ACCEPTANCE_EXTRA_KEY];
  if (!Array.isArray(list)) return [];
  const out: LifeRoadAcceptanceItem[] = [];
  for (const row of list) {
    const item = normalizeItem(row, 1);
    if (item) out.push(item);
  }
  return out;
}

export function createAcceptanceItem(
  text = '',
  priority: LifeRoadAcceptancePriority = 'p1',
  opts?: { link_item_id?: string | null },
): LifeRoadAcceptanceItem {
  const item: LifeRoadAcceptanceItem = {
    id: makeTimestampEntityId('lac_', 6),
    text,
    done: false,
    priority: parsePriority(priority),
    children: [],
  };
  const linkId = opts?.link_item_id?.trim();
  if (linkId) item.link_item_id = linkId.slice(0, 36);
  return item;
}

/** 顶层按优先级分组（仅 depth=1；子项仍挂在父下） */
export function groupAcceptanceByPriority(
  items: LifeRoadAcceptanceItem[],
): Record<LifeRoadAcceptancePriority, LifeRoadAcceptanceItem[]> {
  const groups: Record<LifeRoadAcceptancePriority, LifeRoadAcceptanceItem[]> = {
    p0: [],
    p1: [],
    p2: [],
    p3: [],
    p4: [],
  };
  for (const it of items) {
    // 勿用 ??：priority 为数字 0 时不会回落，groups[0] 为 undefined 会崩
    groups[parsePriority(it.priority)].push(it);
  }
  return groups;
}

/** 用某优先级新列表替换全量中的该层根项（子树随根项一起） */
export function replaceAcceptancePriorityLayer(
  all: LifeRoadAcceptanceItem[],
  priority: LifeRoadAcceptancePriority,
  layer: LifeRoadAcceptanceItem[],
): LifeRoadAcceptanceItem[] {
  const nextLayer = layer.map((it) => ({
    ...it,
    priority,
    children: it.children ?? [],
  }));
  const out: LifeRoadAcceptanceItem[] = [];
  let inserted = false;
  for (const it of all) {
    if (parsePriority(it.priority) === priority) {
      if (!inserted) {
        out.push(...nextLayer);
        inserted = true;
      }
      continue;
    }
    out.push(it);
  }
  if (!inserted) out.push(...nextLayer);
  return out;
}

export function flattenAcceptanceItems(
  items: LifeRoadAcceptanceItem[],
): LifeRoadAcceptanceItem[] {
  const rows: LifeRoadAcceptanceItem[] = [];
  const walk = (list: LifeRoadAcceptanceItem[]) => {
    for (const n of list) {
      rows.push(n);
      if (n.children?.length) walk(n.children);
    }
  };
  walk(items);
  return rows;
}

export function isAcceptanceLeaf(item: LifeRoadAcceptanceItem): boolean {
  return !item.children || item.children.length === 0;
}

/** 在目标/任务树中按 id 查找节点 */
export function findAcceptanceById(
  items: LifeRoadAcceptanceItem[],
  id: string,
): LifeRoadAcceptanceItem | null {
  for (const n of items) {
    if (n.id === id) return n;
    const found = findAcceptanceById(n.children ?? [], id);
    if (found) return found;
  }
  return null;
}

/**
 * 下层优先级跟随上层；有上上层时沿 link 追到最顶（年）。
 * 季←年：取年条目 priority；月←季←年：优先取年，缺链时回落季。
 */
export function resolvePriorityFromParentChain(
  linkItemId: string | null | undefined,
  parentItems: LifeRoadAcceptanceItem[],
  grandparentItems: LifeRoadAcceptanceItem[] = [],
  fallback: LifeRoadAcceptancePriority = 'p1',
): LifeRoadAcceptancePriority {
  const id = linkItemId?.trim();
  if (!id) return parsePriority(fallback);
  const parent = findAcceptanceById(parentItems, id);
  if (!parent) return parsePriority(fallback);
  const parentLink = parent.link_item_id?.trim();
  if (parentLink && grandparentItems.length > 0) {
    const grand = findAcceptanceById(grandparentItems, parentLink);
    if (grand) return parsePriority(grand.priority);
  }
  return parsePriority(parent.priority);
}

/** 已绑定上层的根项：把 priority 校正为上层（最终年）一致；无变更时返回原引用 */
export function syncLinkedAcceptancePriorities(
  items: LifeRoadAcceptanceItem[],
  parentItems: LifeRoadAcceptanceItem[],
  grandparentItems: LifeRoadAcceptanceItem[] = [],
): LifeRoadAcceptanceItem[] {
  let changed = false;
  const next = items.map((item) => {
    const linkId = item.link_item_id?.trim();
    if (!linkId) return item;
    const priority = resolvePriorityFromParentChain(
      linkId,
      parentItems,
      grandparentItems,
      item.priority,
    );
    if (parsePriority(item.priority) === priority) return item;
    changed = true;
    return { ...item, priority };
  });
  return changed ? next : items;
}

/** 可挂项目的任务叶子（无子项） */
export function listAcceptanceLeaves(
  items: LifeRoadAcceptanceItem[],
): LifeRoadAcceptanceItem[] {
  return flattenAcceptanceItems(items).filter(isAcceptanceLeaf);
}

export function acceptanceDepthOf(
  items: LifeRoadAcceptanceItem[],
  id: string,
  depth = 1,
): number | null {
  for (const n of items) {
    if (n.id === id) return depth;
    const found = acceptanceDepthOf(n.children ?? [], id, depth + 1);
    if (found != null) return found;
  }
  return null;
}

export function updateAcceptanceById(
  items: LifeRoadAcceptanceItem[],
  id: string,
  patch: Partial<
    Pick<
      LifeRoadAcceptanceItem,
      | 'text'
      | 'done'
      | 'priority'
      | 'reward_points'
      | 'link_item_id'
      | 'link_quarter'
      | 'link_month'
    >
  >,
): LifeRoadAcceptanceItem[] {
  return items.map((n) => {
    if (n.id === id) return { ...n, ...patch, children: n.children ?? [] };
    return {
      ...n,
      children: updateAcceptanceById(n.children ?? [], id, patch),
    };
  });
}

export function removeAcceptanceById(
  items: LifeRoadAcceptanceItem[],
  id: string,
): LifeRoadAcceptanceItem[] {
  return items
    .filter((n) => n.id !== id)
    .map((n) => ({
      ...n,
      children: removeAcceptanceById(n.children ?? [], id),
    }));
}

export function addChildAcceptance(
  items: LifeRoadAcceptanceItem[],
  parentId: string | null,
  child: LifeRoadAcceptanceItem,
): LifeRoadAcceptanceItem[] {
  if (!parentId) return [...items, child];
  return items.map((n) => {
    if (n.id === parentId) {
      return { ...n, children: [...(n.children ?? []), child] };
    }
    return {
      ...n,
      children: addChildAcceptance(n.children ?? [], parentId, child),
    };
  });
}

function serializeItem(it: LifeRoadAcceptanceItem): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: it.id,
    text: it.text,
    done: it.done,
    priority: parsePriority(it.priority),
  };
  const rewardPoints = normalizeRewardPoints(it.reward_points);
  if (rewardPoints !== 0) row.reward_points = rewardPoints;
  if (it.link_item_id != null && String(it.link_item_id).trim()) {
    row.link_item_id = String(it.link_item_id).trim().slice(0, 36);
  }
  // 旧槽位字段：有 link_item_id 时不再写出，避免双语义；无新字段时保留兼容读
  if (!row.link_item_id) {
    if (it.link_quarter != null) row.link_quarter = it.link_quarter;
    if (it.link_month != null) row.link_month = it.link_month;
  }
  const kids = (it.children ?? [])
    .map(serializeItem)
    .filter((c) => String(c.text ?? '').trim());
  if (kids.length) row.children = kids;
  return row;
}

/** 校验并规范化用户编辑结果（保存前） */
export function normalizeAcceptanceCriteriaInput(
  items: LifeRoadAcceptanceItem[],
): LifeRoadAcceptanceItem[] {
  const cleaned: LifeRoadAcceptanceItem[] = [];
  for (const raw of items) {
    const n = normalizeItem(raw, 1);
    if (n) cleaned.push(n);
  }
  const flat = flattenAcceptanceItems(cleaned);
  if (flat.length > LIFE_ROAD_ACCEPTANCE_MAX_ITEMS) {
    throw new LifeRoadValidationError(
      `最多 ${LIFE_ROAD_ACCEPTANCE_MAX_ITEMS} 条（含子项）`,
    );
  }
  for (const node of flat) {
    if (unicodeLen(node.text) > LIFE_ROAD_ACCEPTANCE_TEXT_MAX) {
      throw new LifeRoadValidationError(
        `单条最多 ${LIFE_ROAD_ACCEPTANCE_TEXT_MAX} 字`,
      );
    }
  }
  return cleaned;
}

/**
 * 把目标/任务写回 extra_data JSON 字符串。
 * 空列表时删除该键；若对象已空则返回 null。
 */
export function writeAcceptanceCriteria(
  extraData: string | null | undefined,
  items: LifeRoadAcceptanceItem[],
): string | null {
  const normalized = normalizeAcceptanceCriteriaInput(items);
  const obj = parseExtraObject(extraData);
  // 清理误加的独立月任务键
  delete obj.month_tasks;
  if (normalized.length === 0) {
    delete obj[LIFE_ROAD_ACCEPTANCE_EXTRA_KEY];
  } else {
    obj[LIFE_ROAD_ACCEPTANCE_EXTRA_KEY] = normalized.map(serializeItem);
  }
  if (Object.keys(obj).length === 0) return null;
  return JSON.stringify(obj);
}

export function acceptanceProgress(items: LifeRoadAcceptanceItem[]): {
  done: number;
  total: number;
} {
  const all = flattenAcceptanceItems(items);
  const total = all.length;
  const done = all.filter((i) => i.done).length;
  return { done, total };
}

export function acceptanceMetaLabel(
  items: LifeRoadAcceptanceItem[],
  noun: LifeRoadItemNoun = '目标',
): string | null {
  if (items.length === 0) return null;
  const { done, total } = acceptanceProgress(items);
  return `${noun} ${done}/${total}`;
}

/**
 * 导图 / 编辑侧展示指派标签。
 * 优先 `link_item_id`（可传上层树解析文案）；否则回退旧季/月槽。
 */
export function acceptanceLinkLabel(
  item: LifeRoadAcceptanceItem,
  parentItems?: LifeRoadAcceptanceItem[],
): string | null {
  const linkId = item.link_item_id?.trim();
  if (linkId) {
    if (parentItems?.length) {
      const parent = findAcceptanceById(parentItems, linkId);
      if (parent) {
        const t = parent.text.trim();
        const short = [...t].slice(0, 12).join('');
        return `→ ${short}${[...t].length > 12 ? '…' : ''}`;
      }
      return '→ 已断链';
    }
    return '→ 上层';
  }
  if (item.link_quarter != null) return `→ ${quarterLabel(item.link_quarter)}`;
  if (item.link_month != null) return `→ ${monthLabel(item.link_month)}`;
  return null;
}

function shortenAcceptanceText(text: string, maxLen: number): string {
  const t = text.trim() || '未命名';
  const chars = [...t];
  if (chars.length <= maxLen) return t;
  return `${chars.slice(0, maxLen).join('')}…`;
}

/**
 * 沿 link_item_id 向上解析文案链。
 * `lineageLayers[0]` = 本条的直接上层树，`[1]` = 再上一层，以此类推。
 */
export function acceptanceAncestorLabels(
  item: LifeRoadAcceptanceItem,
  lineageLayers: LifeRoadAcceptanceItem[][],
  maxLen = 14,
): string[] {
  const labels: string[] = [];
  let current: LifeRoadAcceptanceItem | null = item;
  for (let i = 0; i < lineageLayers.length; i += 1) {
    const layer = lineageLayers[i] ?? [];
    const linkId = current?.link_item_id?.trim();
    if (!linkId) {
      if (i === 0 && current) {
        if (current.link_quarter != null) {
          labels.push(quarterLabel(current.link_quarter));
        } else if (current.link_month != null) {
          labels.push(monthLabel(current.link_month));
        }
      }
      break;
    }
    if (!layer.length) {
      labels.push('已断链');
      break;
    }
    const parent = findAcceptanceById(layer, linkId);
    if (!parent) {
      labels.push('已断链');
      break;
    }
    labels.push(shortenAcceptanceText(parent.text, maxLen));
    current = parent;
  }
  return labels;
}

/** 展平上层树供选择器：带 depth，便于缩进 */
export function flattenAcceptanceForPicker(
  items: LifeRoadAcceptanceItem[],
): { item: LifeRoadAcceptanceItem; depth: number }[] {
  const rows: { item: LifeRoadAcceptanceItem; depth: number }[] = [];
  const walk = (list: LifeRoadAcceptanceItem[], depth: number) => {
    for (const n of list) {
      rows.push({ item: n, depth });
      if (n.children?.length) walk(n.children, depth + 1);
    }
  };
  walk(items, 0);
  return rows;
}
