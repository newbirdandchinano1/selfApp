/**
 * 道路导图树：把节点行 + 项目挂载组装成可折叠纵览结构。
 * 骨架（4 季 × 12 月）始终存在；无内容节点时为空位。
 */
import {
  currentCalendarMonth,
  currentCalendarYear,
  currentQuarter,
  monthToQuarter,
  QUARTER_MONTHS,
  type LifeRoadNodeKind,
} from '@/lib/life-road/life-road-node-model';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';

export type RoadProjectRef = {
  id: string;
  name: string;
  status: string;
  /** 挂载的周 key（周一 ymd）；缺省为只挂月 / 旧数据 */
  weekKey?: string | null;
};

export type RoadMonthSlot = {
  month: number;
  quarter: 1 | 2 | 3 | 4;
  node: LifeRoadNodeRow | null;
  projects: RoadProjectRef[];
  isCurrent: boolean;
};

export type RoadQuarterSlot = {
  quarter: 1 | 2 | 3 | 4;
  node: LifeRoadNodeRow | null;
  months: RoadMonthSlot[];
  isCurrent: boolean;
  /** 该季下是否有任一内容或项目 */
  hasContent: boolean;
};

export type RoadYearBranch = {
  year: number;
  node: LifeRoadNodeRow | null;
  quarters: RoadQuarterSlot[];
  isCurrent: boolean;
};

export type RoadMindMapModel = {
  aboveYear: LifeRoadNodeRow[];
  years: RoadYearBranch[];
  /** 默认展开键 */
  defaultExpandedKeys: string[];
};

function sortNodes(a: LifeRoadNodeRow, b: LifeRoadNodeRow): number {
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
  return a.updated_at < b.updated_at ? 1 : -1;
}

export function buildRoadMindMap(
  nodes: LifeRoadNodeRow[],
  projectsByMonthId: Map<string, RoadProjectRef[]>,
  opts?: { now?: Date },
): RoadMindMapModel {
  const now = opts?.now ?? new Date();
  const cy = now.getFullYear();
  const cm = now.getMonth() + 1;
  const cq = monthToQuarter(cm);

  const aboveYear = nodes
    .filter((n) => n.kind === 'multi' || n.kind === 'farther')
    .filter((n) => n.status !== 'dropped')
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'multi' ? -1 : 1;
      return sortNodes(a, b);
    });

  const yearNodes = nodes.filter((n) => n.kind === 'year');
  const quarterNodes = nodes.filter((n) => n.kind === 'quarter');
  const monthNodes = nodes.filter((n) => n.kind === 'month');

  const yearSet = new Set<number>();
  yearSet.add(cy);
  for (const n of yearNodes) {
    if (n.calendar_year != null) yearSet.add(n.calendar_year);
  }
  for (const n of quarterNodes) {
    if (n.calendar_year != null) yearSet.add(n.calendar_year);
  }
  for (const n of monthNodes) {
    if (n.calendar_year != null) yearSet.add(n.calendar_year);
  }

  // 当前年（NOW）始终置顶；其余按年份降序（未来年在前）
  const years = [...yearSet]
    .sort((a, b) => {
      if (a === cy) return -1;
      if (b === cy) return 1;
      return b - a;
    })
    .map((year) => {
    const yearNode =
      yearNodes.find((n) => n.calendar_year === year && n.status !== 'dropped') ??
      yearNodes.find((n) => n.calendar_year === year) ??
      null;

    const quarters: RoadQuarterSlot[] = ([1, 2, 3, 4] as const).map((q) => {
      const qNode =
        quarterNodes.find(
          (n) => n.calendar_year === year && n.quarter === q && n.status !== 'dropped',
        ) ??
        quarterNodes.find((n) => n.calendar_year === year && n.quarter === q) ??
        null;

      const months: RoadMonthSlot[] = QUARTER_MONTHS[q].map((month) => {
        const mNode =
          monthNodes.find(
            (n) =>
              n.calendar_year === year && n.month === month && n.status !== 'dropped',
          ) ??
          monthNodes.find((n) => n.calendar_year === year && n.month === month) ??
          null;
        const projects = mNode ? projectsByMonthId.get(mNode.id) ?? [] : [];
        return {
          month,
          quarter: q,
          node: mNode,
          projects,
          isCurrent: year === cy && month === cm,
        };
      });

      const hasContent =
        Boolean(qNode?.title?.trim()) ||
        months.some((m) => Boolean(m.node?.title?.trim()) || m.projects.length > 0);

      return {
        quarter: q,
        node: qNode,
        months,
        isCurrent: year === cy && q === cq,
        hasContent,
      };
    });

    return {
      year,
      node: yearNode,
      quarters,
      isCurrent: year === cy,
    };
  });

  const defaultExpandedKeys = [
    'above',
    `year:${cy}`,
    `quarter:${cy}:${cq}`,
    `month:${cy}:${cm}`,
  ];

  return { aboveYear, years, defaultExpandedKeys };
}

export function expandKeyForKind(
  kind: LifeRoadNodeKind | 'above' | 'skeleton-quarter' | 'skeleton-month',
  year?: number,
  quarter?: number,
  month?: number,
): string {
  if (kind === 'above') return 'above';
  if (kind === 'year' && year != null) return `year:${year}`;
  if ((kind === 'quarter' || kind === 'skeleton-quarter') && year != null && quarter != null) {
    return `quarter:${year}:${quarter}`;
  }
  if ((kind === 'month' || kind === 'skeleton-month') && year != null && month != null) {
    return `month:${year}:${month}`;
  }
  return kind;
}

export type YearFocusKind = 'month' | 'quarter' | 'year';

export type YearFocusDetail = {
  kind: YearFocusKind;
  /** 节点标题（摘要卡主句） */
  title: string;
  /** 「今年焦点」旁短标签，如「11月航标」 */
  focusTag: string;
  /** 卡片右上角 glance，如「11 月 · 月目标」 */
  glance: string;
  /** 焦点节点，用于验收进度 */
  node: LifeRoadNodeRow | null;
};

/** 摘要卡：今年焦点优先取当前月标题，其次当前季，再次年目标 */
export function resolveYearFocusLine(model: RoadMindMapModel): string | null {
  return resolveYearFocusDetail(model)?.title ?? null;
}

/** 摘要卡富信息：层级标签 + glance + 节点（验收进度） */
export function resolveYearFocusDetail(model: RoadMindMapModel): YearFocusDetail | null {
  const year = model.years.find((y) => y.isCurrent) ?? model.years[0];
  if (!year) return null;
  const cm = currentCalendarMonth();
  const cq = currentQuarter();
  const monthSlot = year.quarters
    .flatMap((q) => q.months)
    .find((m) => m.month === cm);
  const monthTitle = monthSlot?.node?.title?.trim();
  if (monthTitle) {
    return {
      kind: 'month',
      title: monthTitle,
      /** 对齐奶油松墨原型：`11月航标` */
      focusTag: `${cm}月航标`,
      glance: `${cm} 月 · 月目标`,
      node: monthSlot?.node ?? null,
    };
  }
  const qSlot = year.quarters.find((q) => q.quarter === cq);
  const qTitle = qSlot?.node?.title?.trim();
  if (qTitle) {
    return {
      kind: 'quarter',
      title: qTitle,
      focusTag: `Q${cq} 航标`,
      glance: `Q${cq} · 季目标`,
      node: qSlot?.node ?? null,
    };
  }
  const yearTitle = year.node?.title?.trim();
  if (yearTitle) {
    return {
      kind: 'year',
      title: yearTitle,
      focusTag: `${year.year} 年度`,
      glance: `${year.year} · 年目标`,
      node: year.node,
    };
  }
  return null;
}

export function resolveSummaryYearLabel(): string {
  return `${currentCalendarYear()} · 焦点`;
}
