/**
 * 任务页列表 reload 纯辅助：Tab 过滤、展开态合并、习惯网格组装、静默同步 pending 类型。
 * 无 React；由 use-tasks-screen-load 编排调用。
 */
import {
  overlayHabitSectionsWithLocalCheckIns,
  type HabitSection,
} from '@/hooks/tasks/habit-grid-helpers';
import { normalizeRewardPoints } from '@/lib/reward-points';
import {
  INBOX_PROJECT_CATEGORY_ID,
  isProjectInInboxCategory,
} from '@/lib/repositories/projects/constants';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import { parseBreakHabitReward } from '@/lib/services/points-grant';

export type TasksPostMutationSyncPending = {
  frogs: boolean;
  tasks: boolean;
  projectTasks: boolean;
  projects: boolean;
};

export const EMPTY_POST_MUTATION_SYNC_PENDING: TasksPostMutationSyncPending = {
  frogs: false,
  tasks: false,
  projectTasks: false,
  projects: false,
};

/** 按当前项目 Tab 过滤项目行（与 projects-list reconcile 口径一致） */
export function filterProjectsForTab(projects: ProjectRow[], tab: string): ProjectRow[] {
  if (tab === 'all') {
    return projects.filter((p) => !isProjectInInboxCategory(p.category_id));
  }
  if (tab === INBOX_PROJECT_CATEGORY_ID) {
    return projects.filter((p) => isProjectInInboxCategory(p.category_id));
  }
  return projects.filter((p) => p.category_id === tab);
}

/**
 * 有任务的项目默认展开；未知 id 默认 true。
 * stored 为 null 时全量默认展开。
 */
export function mergeExpandedProjectIdsWithDefaults(
  stored: Record<string, boolean> | null | undefined,
  projectIds: string[],
): Record<string, boolean> {
  if (!stored) {
    return Object.fromEntries(projectIds.map((id) => [id, true] as const));
  }
  const merged: Record<string, boolean> = { ...stored };
  for (const id of projectIds) {
    if (typeof merged[id] !== 'boolean') merged[id] = true;
  }
  return merged;
}

export type HabitGridLocalOverlayInput = {
  logicalTodayYmd: string;
  recordFlags: Map<string, boolean>;
  todayCounts: Map<string, number>;
  checkInsMaps: Map<string, Record<string, number>>;
};

/** 将 habits-grid sections 规范化积分字段，再叠本地打卡表 */
export function buildHabitSectionsFromGrid(
  rawSections: HabitSection[],
  overlay: HabitGridLocalOverlayInput,
): HabitSection[] {
  const baseSections = rawSections.map((section) => ({
    ...section,
    items: section.items.map((it) => ({
      ...it,
      note: it.note ?? null,
      rewardPoints:
        it.kind === 'break'
          ? (() => {
              const penalty = parseBreakHabitReward(it.extraData, 'penalty');
              return penalty === 0 ? 0 : -Math.abs(penalty);
            })()
          : normalizeRewardPoints(it.rewardPoints),
    })),
  }));
  return overlayHabitSectionsWithLocalCheckIns(baseSections, {
    logicalTodayYmd: overlay.logicalTodayYmd,
    recordFlags: overlay.recordFlags,
    todayCounts: overlay.todayCounts,
    checkInsMaps: overlay.checkInsMaps,
  });
}

/** 习惯分区展开态：已有布尔保留，新分区默认 true */
export function mergeExpandedHabitSections(
  prev: Record<string, boolean>,
  sections: HabitSection[],
): Record<string, boolean> {
  const next = { ...prev };
  for (const s of sections) {
    if (typeof next[s.id] !== 'boolean') next[s.id] = true;
  }
  return next;
}

export function habitLookupFromSections(
  sections: HabitSection[],
): Map<string, { name: string; icon: string }> {
  return new Map(
    sections.flatMap((s) => s.items).map((it) => [it.id, { name: it.name, icon: it.icon }]),
  );
}
