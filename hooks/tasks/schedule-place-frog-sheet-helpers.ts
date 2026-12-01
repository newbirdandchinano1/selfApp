import { MaterialIcons } from '@expo/vector-icons';
import type { FrogCandidate } from '@/hooks/bridges/frog-candidates-api';
import { DEFAULT_PROJECT_TAG_COLOR } from '@/hooks/bridges/repositories/projects/project-tag.types';
import type { TaskTreeNode } from '@/hooks/bridges/repositories/tasks/task';
import {
  formatMinutesAsHm,
  SCHEDULE_DAY_END_MAX_MINUTES,
} from '@/hooks/bridges/schedule/axis';
import type {
  SchedulePlacePreselected,
  SchedulePlaceTag,
} from '@/hooks/bridges/schedule-place-bridge';
import { isTaskDueOverdue } from '@/hooks/bridges/standalone-todo-visibility';
import { addDaysToYmd, parseYmd } from '@/lib/date';
import type { DisplayCandidate, ProjectPlaceGroup, SegKey } from '@/components/tasks/schedule-place-frog-sheet/types';

export function candidateKey(item: { kind: string; id: string }): string {
  return `${item.kind}:${item.id}`;
}

export const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;
export const SEG_OPTIONS: { key: SegKey; label: string }[] = [
  { key: 'recommend', label: '推荐' },
  { key: 'todo', label: '独立待办' },
  { key: 'projectTask', label: '项目 / 任务' },
];

export function formatAssignTitle(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return ymd;
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Number(m[1]), month - 1, day);
  const wd = Number.isNaN(d.getTime()) ? '' : WEEKDAY_CN[d.getDay()] ?? '';
  return `${month}/${day}${wd ? ` ${wd}` : ''}`;
}

export function formatAssignDayChip(ymd: string, todayYmd: string): string {
  if (ymd === todayYmd) return '今天';
  if (ymd === addDaysToYmd(todayYmd, 1)) return '明天';
  if (ymd === addDaysToYmd(todayYmd, 2)) return '后天';
  return formatAssignTitle(ymd);
}

export function ymdToPickerDate(ymd: string, fallbackYmd: string): Date {
  return parseYmd(ymd) ?? parseYmd(fallbackYmd) ?? new Date();
}

export function priorityLabel(p: number): string {
  if (p >= 4) return 'P1 · 紧急重要';
  if (p === 3) return 'P2 · 紧急';
  if (p === 2) return 'P3 · 重要';
  if (p === 1) return 'P4';
  return '';
}

export function kindTag(c: Pick<DisplayCandidate, 'kind' | 'projectId'>): string {
  if (c.kind === 'project') return '项目';
  if (!c.projectId) return '独立待办';
  return '叶子任务';
}

export function kindIcon(
  c: Pick<DisplayCandidate, 'kind' | 'projectId'>,
): keyof typeof MaterialIcons.glyphMap {
  if (c.kind === 'project') return 'folder';
  if (!c.projectId) return 'inbox';
  return 'task-alt';
}

export function normalizeChipColor(color: unknown): string {
  const raw = String(color ?? '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^#[0-9A-Fa-f]{8}$/.test(raw)) return `#${raw.slice(1, 7).toUpperCase()}`;
  return DEFAULT_PROJECT_TAG_COLOR;
}

export function resolveTags(
  item: {
    tags?: SchedulePlaceTag[] | null;
    tagNames?: string[] | null;
  },
  colorByName: Map<string, string>,
): SchedulePlaceTag[] {
  if (Array.isArray(item.tags) && item.tags.length > 0) {
    const out: SchedulePlaceTag[] = [];
    for (const t of item.tags) {
      if (!t || typeof t !== 'object') continue;
      const name = String(t.name ?? '').trim();
      if (!name) continue;
      const mapped = colorByName.get(name);
      out.push({
        name,
        color: normalizeChipColor(mapped ?? t.color ?? DEFAULT_PROJECT_TAG_COLOR),
      });
    }
    return out;
  }
  return (item.tagNames ?? [])
    .map((name) => String(name ?? '').trim())
    .filter(Boolean)
    .map((name) => ({
      name,
      color: normalizeChipColor(colorByName.get(name) ?? DEFAULT_PROJECT_TAG_COLOR),
    }));
}

export function resolveOverdue(
  item: { dueDate?: string | null; isOverdue?: boolean },
  logicalToday: string,
): boolean {
  if (typeof item.isOverdue === 'boolean') return item.isOverdue;
  const due = (item.dueDate ?? '').trim();
  if (!due || !logicalToday) return false;
  return isTaskDueOverdue(due, false, logicalToday);
}

export function sortCandidates(items: DisplayCandidate[]): DisplayCandidate[] {
  return [...items].sort((a, b) => {
    if (a.alreadyAssigned !== b.alreadyAssigned) return a.alreadyAssigned ? 1 : -1;
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.priority !== b.priority) return b.priority - a.priority;
    const dueA = a.dueDate ?? '9999-99-99';
    const dueB = b.dueDate ?? '9999-99-99';
    if (dueA !== dueB) return dueA.localeCompare(dueB);
    return a.title.localeCompare(b.title, 'zh');
  });
}

export function toDisplayCandidate(
  item: FrogCandidate | SchedulePlacePreselected,
  colorByName: Map<string, string>,
  logicalToday: string,
  blockedOverride?: string | null,
): DisplayCandidate {
  const projectId =
    'projectId' in item ? (item.projectId ?? null) : item.kind === 'project' ? item.id : null;
  const baseBlocked = 'blockedReason' in item ? item.blockedReason ?? null : null;
  return {
    kind: item.kind,
    id: item.id,
    title: item.title,
    priority: item.priority ?? 0,
    dueDate: item.dueDate ?? null,
    acceptanceCriteria: item.acceptanceCriteria ?? '',
    rewardPoints: item.rewardPoints ?? 0,
    projectId,
    projectName: item.projectName ?? null,
    tagNames: item.tagNames ?? [],
    tags: resolveTags(item, colorByName),
    isOverdue: resolveOverdue(item, logicalToday),
    alreadyAssigned: 'alreadyAssigned' in item ? !!item.alreadyAssigned : false,
    blockedReason: blockedOverride !== undefined ? blockedOverride : baseBlocked,
  };
}

export function candidateSubline(c: DisplayCandidate): string {
  const parts: string[] = [];
  if (c.kind === 'task' && c.projectName) parts.push(c.projectName);
  else if (c.kind === 'project') parts.push('空项目可入格');
  else parts.push('独立待办');
  const p = priorityLabel(c.priority ?? 0);
  if (p) parts.push(p.split(' · ')[0] ?? p);
  if (c.dueDate) parts.push(c.isOverdue ? `逾期 ${c.dueDate}` : c.dueDate);
  if (c.alreadyAssigned) parts.push('当日已指派');
  if (c.rewardPoints > 0) parts.push(`+${c.rewardPoints} 积分`);
  return parts.join(' · ');
}

export function lockReason(c: DisplayCandidate): string {
  return (c.blockedReason || '暂不可入格').trim();
}

export function isLockedByProjects(it: FrogCandidate, locked: Set<string>): boolean {
  if (it.kind === 'task' && it.projectId && locked.has(it.projectId)) return true;
  if (it.kind === 'project' && locked.has(it.id)) return true;
  return false;
}

/** 只保留候选节点及其祖先，避免整棵项目树塞进弹窗 */
export function pruneTreeToCandidateIds(
  nodes: TaskTreeNode[],
  candidateIds: Set<string>,
): TaskTreeNode[] {
  const out: TaskTreeNode[] = [];
  for (const node of nodes) {
    const children = pruneTreeToCandidateIds(
      Array.isArray(node.children) ? node.children : [],
      candidateIds,
    );
    if (candidateIds.has(node.id) || children.length > 0) {
      out.push({ ...node, children });
    }
  }
  return out;
}

export function treeContainsQuery(nodes: TaskTreeNode[], q: string): boolean {
  for (const node of nodes) {
    if ((node.title ?? '').toLowerCase().includes(q)) return true;
    const ch = Array.isArray(node.children) ? node.children : [];
    if (ch.length > 0 && treeContainsQuery(ch, q)) return true;
  }
  return false;
}

export function buildProjectPlaceGroups(
  items: DisplayCandidate[],
  taskTreeMap: Record<string, TaskTreeNode[]>,
): ProjectPlaceGroup[] {
  const byProject = new Map<
    string,
    {
      projectId: string;
      projectName: string;
      projectCandidate: DisplayCandidate | null;
      tasks: DisplayCandidate[];
    }
  >();

  for (const item of items) {
    if (item.kind === 'project') {
      const pid = item.id;
      const cur = byProject.get(pid) ?? {
        projectId: pid,
        projectName: item.title || item.projectName || '未命名项目',
        projectCandidate: null,
        tasks: [],
      };
      cur.projectCandidate = item;
      cur.projectName = item.title || cur.projectName;
      byProject.set(pid, cur);
      continue;
    }
    if (item.kind !== 'task' || !item.projectId) continue;
    const pid = item.projectId;
    const cur = byProject.get(pid) ?? {
      projectId: pid,
      projectName: item.projectName?.trim() || '未命名项目',
      projectCandidate: null,
      tasks: [],
    };
    if (item.projectName?.trim()) cur.projectName = item.projectName.trim();
    cur.tasks.push(item);
    byProject.set(pid, cur);
  }

  const groups: ProjectPlaceGroup[] = [];
  for (const cur of byProject.values()) {
    const candidateById = new Map<string, DisplayCandidate>();
    for (const t of cur.tasks) candidateById.set(t.id, t);
    const candidateIds = new Set(candidateById.keys());
    const rawTree = taskTreeMap[cur.projectId] ?? [];
    const tree =
      candidateIds.size > 0 ? pruneTreeToCandidateIds(rawTree, candidateIds) : [];

    // 本地树尚未同步时：退化为扁平任务列表（挂在虚拟根下）
    const displayTree =
      tree.length > 0
        ? tree
        : cur.tasks.map(
            (t) =>
              ({
                id: t.id,
                project_id: t.projectId,
                category_id: null,
                parent_task_id: null,
                title: t.title,
                description: null,
                note: null,
                status: 'todo',
                priority: (t.priority ?? 0) as 0 | 1 | 2 | 3 | 4,
                due_date: t.dueDate,
                completed_at: null,
                created_at: '',
                updated_at: '',
                sync_status: 'synced',
                extra_data: null,
                sort_order: 0,
                children: [],
              }) satisfies TaskTreeNode,
          );

    let eligibleCount = 0;
    let sortPriority = 0;
    let hasOverdue = false;
    const allItems = [
      ...(cur.projectCandidate ? [cur.projectCandidate] : []),
      ...cur.tasks,
    ];
    for (const it of allItems) {
      if (!it.blockedReason) eligibleCount += 1;
      sortPriority = Math.max(sortPriority, it.priority ?? 0);
      if (it.isOverdue) hasOverdue = true;
    }

    groups.push({
      key: cur.projectId,
      projectId: cur.projectId,
      projectName: cur.projectName,
      projectCandidate: cur.projectCandidate,
      tree: displayTree,
      candidateById,
      eligibleCount,
      totalCount: allItems.length,
      sortPriority,
      hasOverdue,
    });
  }

  return groups.sort((a, b) => {
    if (a.hasOverdue !== b.hasOverdue) return a.hasOverdue ? -1 : 1;
    if (a.eligibleCount !== b.eligibleCount) {
      if (a.eligibleCount === 0) return 1;
      if (b.eligibleCount === 0) return -1;
    }
    if (a.sortPriority !== b.sortPriority) return b.sortPriority - a.sortPriority;
    return a.projectName.localeCompare(b.projectName, 'zh');
  });
}

/**
 * 轴分钟 → 墙钟展示。
 * 逻辑日可越过午夜（如 1440=次日 00:00、1680=次日 04:00），禁止直接显示 24:00 / 28:00。
 */
export function axisTimeDisplayValue(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m >= SCHEDULE_DAY_END_MAX_MINUTES) {
    const wall = m % SCHEDULE_DAY_END_MAX_MINUTES;
    const h = Math.floor(wall / 60);
    const mm = wall % 60;
    return `次日 ${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  return formatMinutesAsHm(m);
}

/** 快捷时段芯片文案：跨午夜片段标「次日」 */
export function quickPeriodChipLabel(startMinutes: number, label: string): string {
  return startMinutes >= SCHEDULE_DAY_END_MAX_MINUTES ? `${label}·次日` : label;
}

/** 轴分钟 → 给 DateTimePicker 的墙钟 Date（小时对 24 取模） */
export function axisMinutesToPickerDate(minutes: number): Date {
  const m = Math.max(0, Math.round(minutes));
  const d = new Date();
  d.setSeconds(0, 0);
  d.setHours(Math.floor(m / 60) % 24, m % 60, 0, 0);
  return d;
}

/**
 * 滚轮选出的墙钟分钟映射回逻辑日轴分钟。
 * 轴可跨午夜（≥24h）：在 [min,max] 内优先贴近当前值。
 */
export function resolveAxisMinutesFromClock(
  clockMins: number,
  prev: number,
  min: number,
  max: number,
): number {
  const normalized = ((clockMins % (24 * 60)) + 24 * 60) % (24 * 60);
  const candidates = [normalized, normalized + 24 * 60].filter((m) => m >= min && m <= max);
  if (candidates.length === 0) {
    return Math.min(max, Math.max(min, normalized));
  }
  return candidates.reduce((best, m) =>
    Math.abs(m - prev) < Math.abs(best - prev) ? m : best,
  );
}
