/**
 * 项目窗格用例写入协调（无 React）：
 * 完成未完成任务、收纳收集箱、恢复/删除、计数 extra 合并、工作流状态变更。
 */
import { formatTaskAuditDatetimeLocal } from '@/lib/api-mysql-datetime';
import { notifyCompletionCelebration } from '@/lib/completion-celebration-events';
import { isFrogAssignedOn } from '@/lib/tasks/frog-assignment';
import { clearFrogSessionCompletedOn } from '@/lib/tasks/long-term-task';
import { suppressPointsEarnedToastForMs } from '@/lib/points-earned-toast-events';
import {
  INBOX_PROJECT_CATEGORY_ID,
  isProjectInInboxCategory,
} from '@/lib/repositories/projects/constants';
import { ensureProjectCompletionLogFromProject } from '@/lib/repositories/projects/project-completion-logs';
import type { ProjectCategoryRow, ProjectRow } from '@/lib/repositories/projects/project.types';
import { isProjectTerminalStatus } from '@/lib/repositories/projects/project.types';
import {
  activateShelvedOrCancelledProject,
  markProjectCancelled,
  markProjectShelved,
} from '@/lib/repositories/projects/sync-workflow-status';
import { insertFrogCompletionEvent } from '@/lib/repositories/tasks/frog-completion-events';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import {
  mergeProgressCountersIntoExtraData,
  parseProgressCounters,
} from '@/lib/repositories/progress/progress-counters';
import {
  patchExtraDataOnRepeatTaskComplete,
  taskHasRepeatingSchedule,
} from '@/lib/tasks/task-repeat-rollover';
import {
  writeProjectDelete,
  writeProjectUpdate,
  writeTaskPatchToApi,
} from '@/hooks/tasks/tasks-entity-writes';
import { flushPendingTables } from '@/lib/services/page-dirty-push';
import { grantProjectCompletionPointsSafe } from '@/hooks/tasks/tasks-points-grants';
import {
  collectIncompleteTasksFromProjectTree,
  getProjectTreeTaskProgress,
  pickFirstNonInboxProjectCategoryId,
  sortProjectTaskTreeMap,
} from '@/hooks/tasks/tasks-screen-helpers';
import {
  areAllTasksInProjectTreeDone,
  shouldReactivateInboxCompletedProject,
} from '@/lib/tasks/project-inbox-progress';

export type ProjectTaskCompletionPatch = {
  taskId: string;
  completedAt: string;
  nextExtraData: string | null;
  title: string | null;
  frogAssignedToday: boolean;
};

export type CompleteIncompleteProjectTasksResult = {
  proj: ProjectRow;
  nextProjectExtra: string | null;
  completedAt: string;
  patches: ProjectTaskCompletionPatch[];
  projectFrogAssignedToday: boolean;
};

type GrantTaskPoints = (
  taskId: string,
  direction: 'earn' | 'undo',
  extraData?: string | null,
) => Promise<number | void>;

type GrantProjectPoints = (
  projectId: string,
  direction: 'earn' | 'undo',
  extraData?: string | null,
) => Promise<number>;

/** 纯函数：在项目任务树 map 上批量打补丁 */
export function applyTaskPatchesToProjectTreeMap(
  treeMap: Record<string, TaskTreeNode[]>,
  patches: Array<{
    taskId: string;
    status?: TaskTreeNode['status'];
    completed_at?: string | null;
    extra_data?: string | null;
  }>,
  updateTaskInProjectTree: (
    treeMap: Record<string, TaskTreeNode[]>,
    taskId: string,
    updater: (node: TaskTreeNode) => TaskTreeNode,
  ) => Record<string, TaskTreeNode[]>,
): Record<string, TaskTreeNode[]> {
  let next = treeMap;
  for (const patch of patches) {
    next = updateTaskInProjectTree(next, patch.taskId, (node) => ({
      ...node,
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.completed_at !== undefined ? { completed_at: patch.completed_at } : {}),
      ...(patch.extra_data !== undefined ? { extra_data: patch.extra_data } : {}),
    }));
  }
  return sortProjectTaskTreeMap(next);
}

/** 强制完成项目内未完成任务（写入 + 积分 + 青蛙事件）；不改 React state */
export async function writeCompleteIncompleteProjectTasks(params: {
  project: ProjectRow;
  tree: TaskTreeNode[];
  projects: ProjectRow[];
  logicalTodayYmd: string;
  resolveProject: (id: string) => Promise<ProjectRow | null>;
  grantTaskPoints: GrantTaskPoints;
}): Promise<CompleteIncompleteProjectTasksResult> {
  const { project, tree, projects, logicalTodayYmd, resolveProject, grantTaskPoints } = params;
  const incomplete = collectIncompleteTasksFromProjectTree(tree);
  const completedAt = formatTaskAuditDatetimeLocal();
  const patches: ProjectTaskCompletionPatch[] = [];

  for (const task of incomplete) {
    let nextExtraData = task.extra_data;
    if (taskHasRepeatingSchedule(nextExtraData)) {
      nextExtraData = patchExtraDataOnRepeatTaskComplete(nextExtraData, logicalTodayYmd);
    }
    nextExtraData = clearFrogSessionCompletedOn(nextExtraData);
    await writeTaskPatchToApi(
      task.id,
      {
        status: 'done',
        completed_at: completedAt,
        extra_data: nextExtraData,
      },
      task as Record<string, unknown>,
    );
    await grantTaskPoints(task.id, 'earn', nextExtraData);
    const frogAssignedToday = isFrogAssignedOn(task.extra_data, logicalTodayYmd);
    if (frogAssignedToday) {
      try {
        await insertFrogCompletionEvent(task.id, logicalTodayYmd, 'completed', task.title ?? null);
      } catch (frogLogErr) {
        console.warn('记录青蛙完成事件失败', frogLogErr);
      }
    }
    patches.push({
      taskId: task.id,
      completedAt,
      nextExtraData,
      title: task.title ?? null,
      frogAssignedToday,
    });
  }

  const proj =
    projects.find((p) => p.id === project.id) ?? (await resolveProject(project.id)) ?? project;
  const projectFrogAssignedToday = isFrogAssignedOn(proj.extra_data, logicalTodayYmd);
  let nextProjectExtra = clearFrogSessionCompletedOn(proj.extra_data);
  if (projectFrogAssignedToday) {
    try {
      await insertFrogCompletionEvent(project.id, logicalTodayYmd, 'completed', proj.name ?? null);
    } catch (frogLogErr) {
      console.warn('记录项目青蛙完成事件失败', frogLogErr);
    }
  }
  return { proj, nextProjectExtra, completedAt, patches, projectFrogAssignedToday };
}

/** 收纳到收集箱（已完成态 + 履历）；可选附带项目 extra 与庆祝 */
export async function writeArchiveProjectToInbox(params: {
  projectId: string;
  project: ProjectRow | null | undefined;
  progress: { total: number; done: number };
  logicalTodayYmd: string;
  nextProjectExtra?: string | null;
  grantProjectPoints: GrantProjectPoints;
  /** 仅当项目此前非终态时发积分（move/archive 路径） */
  grantPointsIfNotTerminal?: boolean;
  /** 强制发积分（completeFromList 路径） */
  forceGrantPoints?: boolean;
  celebrate?: boolean;
  celebrateTitle?: string;
  forceDoneTaskCounts?: boolean;
}): Promise<{ pointsDelta: number }> {
  const {
    projectId,
    project: proj,
    progress,
    logicalTodayYmd,
    nextProjectExtra,
    grantProjectPoints,
    grantPointsIfNotTerminal,
    forceGrantPoints,
    celebrate,
    celebrateTitle,
    forceDoneTaskCounts,
  } = params;

  const extraForUpdate =
    nextProjectExtra != null && proj && nextProjectExtra !== proj.extra_data
      ? nextProjectExtra
      : undefined;

  await writeProjectUpdate(projectId, {
    category_id: INBOX_PROJECT_CATEGORY_ID,
    status: 'done',
    ...(extraForUpdate !== undefined ? { extra_data: extraForUpdate } : {}),
  });

  let pointsDelta = 0;
  const extraForPoints = nextProjectExtra ?? proj?.extra_data;
  if (forceGrantPoints) {
    pointsDelta = await grantProjectPoints(projectId, 'earn', extraForPoints);
  } else if (grantPointsIfNotTerminal && proj && !isProjectTerminalStatus(proj.status)) {
    pointsDelta = await grantProjectPoints(projectId, 'earn', proj.extra_data);
  }

  if (proj) {
    const taskCount = forceDoneTaskCounts
      ? Math.max(progress.total, progress.done)
      : progress.total;
    const doneTaskCount = forceDoneTaskCounts
      ? Math.max(progress.total, progress.done)
      : progress.done;
    try {
      await ensureProjectCompletionLogFromProject(
        nextProjectExtra != null ? { ...proj, extra_data: nextProjectExtra } : proj,
        {
          completedYmd: logicalTodayYmd,
          taskCount,
          doneTaskCount,
          pointsDelta,
          source: 'archive',
          skipIfExists: false,
        },
      );
    } catch (logErr) {
      console.warn('写入完成履历失败', logErr);
    }
  }

  if (celebrate) {
    notifyCompletionCelebration({
      title: celebrateTitle ?? proj?.name ?? '',
      pointsDelta: pointsDelta > 0 ? pointsDelta : undefined,
    });
  }

  return { pointsDelta };
}

/** 从收集箱恢复为进行中 */
export async function writeReopenProjectFromInbox(params: {
  project: ProjectRow;
  projectCategories: ProjectCategoryRow[];
  grantProjectPoints: GrantProjectPoints;
}): Promise<void> {
  const { project, projectCategories, grantProjectPoints } = params;
  const nextCategoryId = isProjectInInboxCategory(project.category_id)
    ? pickFirstNonInboxProjectCategoryId(projectCategories)
    : project.category_id;
  await writeProjectUpdate(project.id, {
    status: 'todo',
    category_id: nextCategoryId,
  });
  if (isProjectTerminalStatus(project.status)) {
    await grantProjectPoints(project.id, 'undo', project.extra_data);
  }
}

/** 删除收集箱项目（先写履历再删，并 flush） */
export async function writeDeleteInboxProject(params: {
  project: ProjectRow;
  tree: TaskTreeNode[];
  logicalTodayYmd: string;
}): Promise<void> {
  const { project, tree, logicalTodayYmd } = params;
  const progress = getProjectTreeTaskProgress(tree);
  try {
    await ensureProjectCompletionLogFromProject(project, {
      completedYmd: logicalTodayYmd,
      taskCount: progress.total,
      doneTaskCount: progress.done,
      source: 'manual_delete',
      skipIfExists: true,
    });
  } catch (logErr) {
    console.warn('写入完成履历失败', logErr);
  }
  await writeProjectDelete(project.id);
  await flushPendingTables(['projects', 'tasks', 'project_completion_logs'], {
    awaitSync: true,
    rethrow: true,
  });
}

/** 计数 mutation → 合并后的 extra_data JSON；becameFull 供外层弹窗 */
export function computeProjectCounterMutationExtra(
  project: ProjectRow,
  mutate: (counters: ReturnType<typeof parseProgressCounters>) => {
    counters: ReturnType<typeof parseProgressCounters>;
    becameFull: boolean;
  },
): { nextExtra: string; becameFull: boolean } | null {
  if (isProjectTerminalStatus(project.status)) return null;
  const currentCounters = parseProgressCounters(project.extra_data);
  const result = mutate(currentCounters);
  const nextExtra = JSON.stringify(
    mergeProgressCountersIntoExtraData(project.extra_data, result.counters),
  );
  return { nextExtra, becameFull: result.becameFull };
}

export async function writeProjectShelved(projectId: string): Promise<void> {
  await markProjectShelved(projectId);
}

export async function writeProjectCancelled(
  projectId: string,
  logicalTodayYmd: string,
): Promise<void> {
  await markProjectCancelled(projectId, logicalTodayYmd);
}

export async function writeProjectActivated(
  projectId: string,
  opts: { blocked: boolean },
): Promise<void> {
  await activateShelvedOrCancelledProject(projectId, opts);
}

/** completeFromList 路径前置：压制积分 toast */
export function prepareCompleteProjectCelebration(): void {
  suppressPointsEarnedToastForMs(4000);
}

/**
 * 收集箱内且状态为「已完成/已取消」的项目，若任务树中仍有未完成/未取消的任务，
 * 则恢复为「待办」并移出收集箱；积分扣回经 points-grants 门面。
 */
export async function reactivateInboxCompletedProjectsWithOpenTasks(
  rows: ProjectRow[],
  treeMap: Record<string, TaskTreeNode[]>,
  categories: ProjectCategoryRow[],
): Promise<number> {
  const nextCategoryId = pickFirstNonInboxProjectCategoryId(categories);
  let changed = 0;
  for (const p of rows) {
    const tree = treeMap[p.id] ?? [];
    if (!shouldReactivateInboxCompletedProject(p, tree)) continue;
    try {
      await writeProjectUpdate(p.id, {
        status: 'todo',
        category_id: nextCategoryId,
      });
      try {
        await grantProjectCompletionPointsSafe(p.id, 'undo', p.extra_data);
      } catch (ptsErr) {
        console.warn('收集箱项目恢复扣回积分失败', p.id, ptsErr);
      }
      changed += 1;
    } catch (e) {
      console.warn('收集箱已完成项目恢复待办失败', p.id, e);
    }
  }
  return changed;
}
