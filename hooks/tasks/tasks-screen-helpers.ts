import {
  Layout,
  Radius,
  Shadows,
  Spacing,
  Typography,
  TaskUiColors,
  getMinTouchTarget,
  getTaskPriorityCheckTone,
  getTaskPriorityTone,
  getTaskUiColors,
} from '@/constants/design-tokens';
import { addDays, formatYmd, formatYmdCN, parseYmd } from '@/lib/date';
import {
  bumpNonUrgentToUrgentPriority,
  getDeadlineEffectivePriority,
  isDueWithinPriorityWindow,
  resolveProjectDueYmdForPriority,
  resolveTaskDueYmdForPriority,
  shouldLockNonUrgentPriority,
} from '@/hooks/bridges/due-soon-priority-bump';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { writeProjectUpdate, writeTaskUpdate } from '@/hooks/tasks/tasks-entity-writes';
import {
  getActiveFrogAssignedDates,
  getFrogAssignedDates,
  getFrogAssignedOn,
  hasActiveFrogAssignment,
  isFrogAssignedOn,
  mergeFrogAssignedOn,
  removeFrogAssignedOn,
} from '@/lib/tasks/frog-assignment';
import {
  persistProjectFrogExtraToApi,
  persistTaskFrogExtraToApi,
} from '@/hooks/bridges/frog-assignment-persist';
import {
  clearFrogSessionAbandonedOn,
  clearFrogSessionCompletedOn,
  getFrogSessionCompletedOn,
  getIsLongTermProject,
  getIsLongTermTask,
  isFrogAbandonedOn,
  isFrogDoneForToday,
  setFrogSessionAbandonedOn,
  setFrogSessionCompletedOn,
} from '@/hooks/bridges/long-term-task';
import {
  DEFAULT_TODO_ICON,
  mergeIconIntoExtraData,
  resolveProjectDisplayIcon,
  resolveTaskDisplayIcon,
} from '@/lib/constants/entity-icon-choices';
import {
  INBOX_PROJECT_CATEGORY_ID,
  INBOX_PROJECT_CATEGORY_NAME,
  INBOX_PROJECT_FULL_RETENTION_DAYS,
  isProjectInInboxCategory,
} from '@/hooks/bridges/repositories/projects/constants';
import {
  buildProjectLockMap,
  sortProjectsForList,
  type ProjectLockInfo,
} from '@/hooks/bridges/repositories/projects/project-prerequisites';
import type { ProjectCategoryRow, ProjectRow } from '@/hooks/bridges/repositories/projects/project.types';
import {
  formatProjectStatusLabel,
  isProjectActiveStatus,
  isProjectShelvedStatus,
  isProjectTerminalStatus,
  normalizeProjectStatus,
} from '@/hooks/bridges/repositories/projects/project.types';
import { isProjectPriorityBumpEligible } from '@/hooks/bridges/repositories/workflow-status';
import {
  cascadeParentTaskStatusAfterChildChange,
  countIncompleteTasksByProjectId,
  getProjectTaskTreeMap,
  getTasks,
  getTasksByProjectId,
  type TaskTreeNode,
} from '@/hooks/bridges/repositories/tasks/task';
import {
  buildProgressHabitsPlaceholderEvaluation,
  evaluateProjectProgressHabits,
  evaluateProjectsProgressHabitsMap,
  formatProjectProgressHabitsFullMessage,
  formatProjectProgressHabitsRemainMessage,
  notifyProjectsProgressHabitsAfterCheckIn,
  type ProjectProgressHabitsEvaluation,
} from '@/hooks/bridges/repositories/projects/project-progress-habits';
import {
  bumpProgressCounter,
  evaluateProgressCounters,
  formatCombinedProgressRemainMessage,
  formatProgressCountersRemainMessage,
  formatTaskCounterIncompleteConfirmMessage,
  mergeProgressCountersIntoExtraData,
  parseProgressCounters,
  setProgressCounterCurrent,
  undoLastProgressCounterChange,
} from '@/hooks/bridges/repositories/progress/progress-counters';
import type { TaskRow } from '@/hooks/bridges/repositories/tasks/task.types';
import {
  isTaskShelvedStatus,
  isTaskTerminalStatus,
  normalizeTaskPriority,
} from '@/hooks/bridges/repositories/tasks/task.types';
import {
  areAllTasksInProjectTreeDone,
  areAllLeafTasksInTreeDone,
  getProjectTreeTaskProgress,
  isProjectListProgressComplete,
  isTaskNodeDoneOrCancelled,
  getProjectInboxAutoArchiveDueYmd,
  isProjectInboxProgressComplete,
  pickFirstNonInboxProjectCategoryId,
  collectIncompleteTasksFromProjectTree,
} from '@/lib/tasks/project-inbox-progress';
import {
  formatScheduleDateToYMD,
  getStandaloneTodoOverdueDisplayYmd,
  isMatrixTaskInCurrentWeek,
  isStandaloneTodoOpen,
  isStandaloneTodoOverdue,
  isStandaloneTodoRepeatWaiting,
  isStandaloneTodoTomorrowPreview,
  isTaskDueOverdue,
  isTaskOverdueForList,
  standaloneTodoPassesDayBoundaryFilter,
} from '@/hooks/bridges/standalone-todo-visibility';
import {
  getLogicalLocalYmd,
  logicalYmdToLocalDate,
  type TasksDayBoundary,
} from '@/hooks/bridges/tasks-logical-day';

export type ProjectScheduleMeta = {
  mode?: 'date' | 'time';
  reminderOption?: string;
  repeatOption?: string;
  date?: string;
  range?: { start: string; end: string };
};

export type TaskMetaExtra = {
  reminder?: string;
  repeat?: string;
  frogAssignedOn?: string;
};

export const HABIT_CARD_PRESS_DEBOUNCE_MS = 500;

export function parseProjectSchedule(extraData: string | null): ProjectScheduleMeta | null {
  if (!extraData) return null;
  try {
    const parsed = JSON.parse(extraData) as { schedule?: ProjectScheduleMeta };
    return parsed?.schedule ?? null;
  } catch {
    return null;
  }
}

export function parseTaskMeta(extraData: string | null): TaskMetaExtra {
  if (!extraData) return {};
  try {
    const parsed = JSON.parse(extraData) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as TaskMetaExtra;
    }
    return {};
  } catch {
    return {};
  }
}

export function formatLocalYmd(date: Date): string {
  return formatYmd(date);
}

/** 将逻辑日 YMD 转为本地日历日正午，与 `getLogicalLocalYmd` 的「今天」对齐，用于习惯循环星期/几号判断 */
export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export function formatTasksHeaderDate(ymd: string) {
  const d = logicalYmdToLocalDate(ymd);
  return `${d.getMonth() + 1}月${d.getDate()}日 周${WEEKDAY_LABELS[d.getDay()]}`;
}

/** 项目卡头像：优先 extra_data.icon，否则名称首 emoji / 默认 */
export function projectAvatarEmoji(name: string, extraData?: string | null): string {
  return resolveProjectDisplayIcon(name, extraData);
}

export function formatTaskPriority(priority: number): string {
  if (priority >= 4) return '紧急重要';
  if (priority === 3) return '紧急不重要';
  if (priority === 2) return '不紧急重要';
  if (priority === 1) return '不紧急不重要';
  return '';
}

/** 项目树叶子旁的短优先级（设计稿 `.tp`：P1–P4） */
export function formatTaskPriorityShort(priority: number): string {
  if (priority >= 4) return 'P1';
  if (priority === 3) return 'P2';
  if (priority === 2) return 'P3';
  if (priority === 1) return 'P4';
  return '';
}

export function getTaskPriorityColor(priority: number, isDark: boolean) {
  return getTaskPriorityTone(priority, isDark);
}

export function sortTaskTree(nodes: TaskTreeNode[]): TaskTreeNode[] {
  const safeTime = (value: string | null | undefined) => {
    if (!value) return 0;
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? 0 : ms;
  };
  const safeDate = (value: string | null | undefined) => {
    if (!value) return Number.POSITIVE_INFINITY;
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
  };

  const clone = nodes.map((n) => ({
    ...n,
    children: sortTaskTree(n.children ?? []),
  }));

  clone.sort((a, b) => {
    const doneA = a.status === 'done' || a.status === 'cancelled';
    const doneB = b.status === 'done' || b.status === 'cancelled';
    if (doneA !== doneB) return doneA ? 1 : -1;
    const soA = a.sort_order ?? 1000;
    const soB = b.sort_order ?? 1000;
    if (soA !== soB) return soA - soB;
    if (a.priority !== b.priority) return b.priority - a.priority;
    const dueA = safeDate(a.due_date);
    const dueB = safeDate(b.due_date);
    if (dueA !== dueB) return dueA - dueB;
    const updA = safeTime(a.updated_at);
    const updB = safeTime(b.updated_at);
    return updB - updA;
  });

  return clone;
}

export function sortProjectTaskTreeMap(treeMap: Record<string, TaskTreeNode[]>): Record<string, TaskTreeNode[]> {
  const next: Record<string, TaskTreeNode[]> = {};
  for (const [projectId, nodes] of Object.entries(treeMap)) {
    next[projectId] = sortTaskTree(nodes);
  }
  return next;
}

export function isTaskInProjectListScope(
  task: Pick<TaskRow, 'project_id' | 'parent_task_id'>,
  treeMap: Record<string, TaskTreeNode[]>,
  taskId: string,
): boolean {
  if (task.project_id || task.parent_task_id) return true;
  return !!findTaskRowInProjectTreeMap(treeMap, taskId);
}

/** 从项目任务树中查找任务行（用于与扁平 `tasks` 状态短暂不一致时的勾选完成） */
export function findTaskRowInProjectTreeMap(
  treeMap: Record<string, TaskTreeNode[]>,
  taskId: string
): TaskRow | null {
  const walk = (nodes: TaskTreeNode[]): TaskRow | null => {
    for (const n of nodes) {
      if (n.id === taskId) return n;
      const ch = n.children;
      if (ch?.length) {
        const hit = walk(ch);
        if (hit) return hit;
      }
    }
    return null;
  };
  for (const nodes of Object.values(treeMap)) {
    const hit = walk(nodes);
    if (hit) return hit;
  }
  return null;
}

export function ymdToLocalDate(ymd: string): Date | null {
  return parseYmd(ymd);
}


/** 勾选/打卡后延迟静默对齐本地库，避免乐观更新后立刻整表替换导致列表跳动 */
export const POST_MUTATION_SYNC_DELAY_MS = 1500;
/** 完成热力图防抖：连续勾选时合并为一次重载 */
export const HEATMAP_RELOAD_DEBOUNCE_MS = 800;
/** 习惯区防抖重载：避免打卡后立刻被接口旧数据覆盖 */
export const HABITS_RELOAD_DEBOUNCE_MS = 1200;


export function formatProjectDueText(dueYmd: string, todayYmd: string): string {
  const due = ymdToLocalDate(dueYmd);
  const today = ymdToLocalDate(todayYmd);
  if (!due || !today) return `截止：${formatYmdCN(dueYmd)}`;
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (diffDays === 0) return '截至今日';
  if (diffDays === 1) return '截至明日';
  if (diffDays === 2) return '截至后天';
  return `截止：${formatYmdCN(dueYmd)}`;
}

export function formatTaskDueText(dueYmd: string, todayYmd: string): string {
  const due = ymdToLocalDate(dueYmd);
  const today = ymdToLocalDate(todayYmd);
  if (!due || !today) return `截止：${dueYmd}`;
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (diffDays === 0) return '截至今日';
  if (diffDays === 1) return '截至明日';
  if (diffDays === 2) return '截至后天';
  return `截止：${dueYmd}`;
}

/** 青蛙指派日相对今日的短标签（今日/明日/M月D日…） */
export function formatFrogAssignDayLabel(ymd: string, todayYmd: string): string {
  const day = ymdToLocalDate(ymd);
  const today = ymdToLocalDate(todayYmd);
  if (!day || !today) return formatYmdCN(ymd);
  const diffDays = Math.round((day.getTime() - today.getTime()) / 86400000);
  if (diffDays === 0) return '今日';
  if (diffDays === 1) return '明日';
  if (diffDays === 2) return '后天';
  if (diffDays === -1) return '昨日';
  if (day.getFullYear() === today.getFullYear()) {
    return `${day.getMonth() + 1}月${day.getDate()}日`;
  }
  return formatYmdCN(ymd);
}

/**
 * 列表「已指派」徽章文案：仅今日及以后的指派日。
 * 今日已放弃时单独标出（放弃会清掉该日指派，不能只靠 dates）。
 * 历史未完成指派不在列表残留（数据仍保留，供日程滞留）。
 */
export function formatFrogAssignedBadgeText(extraData: string | null, todayYmd: string): string {
  const abandonedToday = isFrogAbandonedOn(extraData, todayYmd);
  const dates = getActiveFrogAssignedDates(extraData, todayYmd);
  if (abandonedToday) {
    if (dates.length === 0) return '已放弃 · 今日';
    const labels = dates.map((d) => formatFrogAssignDayLabel(d, todayYmd));
    if (labels.length <= 2) return `已放弃 · 今日；另指派 ${labels.join('、')}`;
    return `已放弃 · 今日；另指派 ${labels.slice(0, 2).join('、')}等`;
  }
  if (dates.length === 0) return '';
  const labels = dates.map((d) => formatFrogAssignDayLabel(d, todayYmd));
  if (labels.length === 1) return `已指派 · ${labels[0]}`;
  if (labels.length <= 3) return `已指派 · ${labels.join('、')}`;
  return `已指派 · ${labels.slice(0, 2).join('、')}等${labels.length}天`;
}

export function getFrogAssignedHint(
  extraData: string | null,
  todayYmd: string,
  longPressHint = '长按可将待办放入日程时间线',
): string {
  if (isFrogAbandonedOn(extraData, todayYmd)) {
    const dates = getActiveFrogAssignedDates(extraData, todayYmd);
    if (dates.length === 0) return '今日已放弃完成（课表仍保留记录）';
    const labels = dates.map((d) => formatFrogAssignDayLabel(d, todayYmd));
    return `今日已放弃；另有指派：${labels.join('、')}`;
  }
  const dates = getActiveFrogAssignedDates(extraData, todayYmd);
  if (dates.length === 0) return longPressHint;
  const labels = dates.map((d) => formatFrogAssignDayLabel(d, todayYmd));
  return `已指派到日程表：${labels.join('、')}`;
}

/** 待办勾选图标颜色：与任务优先级象限语义一致 */
export function getTaskPriorityCheckColor(priority: number, isDark: boolean) {
  return getTaskPriorityCheckTone(priority, isDark);
}

export function trimTaskAcceptanceCriteria(task: Pick<TaskRow, 'description'>): string {
  return (task.description ?? '').trim();
}

export function flattenProjectTaskTreeMap(map: Record<string, TaskTreeNode[]>): TaskRow[] {
  const rows: TaskRow[] = [];
  const walk = (node: TaskTreeNode) => {
    const { children, ...rest } = node;
    rows.push(rest as TaskRow);
    for (const child of children ?? []) walk(child);
  };
  for (const nodes of Object.values(map)) {
    for (const node of nodes ?? []) walk(node);
  }
  return rows;
}

/**
 * 过期或临期 3 天内：不紧急→紧急（保留重要轴）。
 * 注意：不再把过期一律当成「紧急重要」，避免不重要被刷成重要。
 */
export function getEffectiveTaskPriority(task: TaskRow, logicalTodayYmd: string): number {
  return getDeadlineEffectivePriority(task.priority, {
    todayYmd: logicalTodayYmd,
    dueYmd: resolveTaskDueYmdForPriority(task),
    overdue: isTaskOverdueForList(task, logicalTodayYmd),
  });
}

export function bucketMatrixTaskByPriority(
  task: TaskRow,
  priority: number,
  buckets: { q11: TaskRow[]; q10: TaskRow[]; q01: TaskRow[]; q00: TaskRow[] },
) {
  if (priority >= 4) buckets.q11.push(task);
  else if (priority === 3) buckets.q01.push(task);
  else if (priority === 2) buckets.q10.push(task);
  else buckets.q00.push(task);
}

/** 临期 / 过期：任务与待办优先级落库，与列表展示同一套规则 */
export async function applyDeadlineTaskPriorityBumps(
  rows: TaskRow[],
  logicalTodayYmd: string,
): Promise<number> {
  let count = 0;
  for (const t of rows) {
    if (isTaskShelvedStatus(t.status) || isTaskTerminalStatus(t.status)) continue;
    const dueYmd = resolveTaskDueYmdForPriority(t);
    const overdue = isTaskOverdueForList(t, logicalTodayYmd);
    const next = getDeadlineEffectivePriority(t.priority, {
      todayYmd: logicalTodayYmd,
      dueYmd,
      overdue,
    });
    if (next === normalizeTaskPriority(t.priority)) continue;
    await writeTaskUpdate(t.id, { priority: next });
    count += 1;
  }
  return count;
}

/** 临期 3 天内：活跃项目从不紧急升紧急（持久化） */
export async function applyDueSoonProjectPriorityBump(
  rows: ProjectRow[],
  logicalTodayYmd: string,
): Promise<number> {
  let count = 0;
  for (const p of rows) {
    if (!isProjectPriorityBumpEligible(p.status)) continue;
    const next = bumpNonUrgentToUrgentPriority(p.priority);
    if (next == null) continue;
    const dueYmd = resolveProjectDueYmdForPriority(p);
    if (!isDueWithinPriorityWindow(logicalTodayYmd, dueYmd)) continue;
    await writeProjectUpdate(p.id, { priority: next });
    count += 1;
  }
  return count;
}

export {
  areAllTasksInProjectTreeDone,
  areAllLeafTasksInTreeDone,
  getProjectTreeTaskProgress,
  isProjectListProgressComplete,
  isTaskNodeDoneOrCancelled,
  getProjectInboxAutoArchiveDueYmd,
  isProjectInboxProgressComplete,
  pickFirstNonInboxProjectCategoryId,
  collectIncompleteTasksFromProjectTree,
};

/** 项目列表展开区：隐藏已完成/已取消任务（保留仍有未完成子节点的父任务） */
export function filterProjectListTaskTree(nodes: TaskTreeNode[], hideCompleted: boolean): TaskTreeNode[] {
  if (!hideCompleted) return nodes;
  const result: TaskTreeNode[] = [];
  for (const node of nodes) {
    const children = Array.isArray(node.children) ? node.children : [];
    const filteredChildren = filterProjectListTaskTree(children, true);
    if (isTaskNodeDoneOrCancelled(node) && filteredChildren.length === 0) continue;
    result.push({ ...node, children: filteredChildren });
  }
  return result;
}

/** 展平任务树为 id -> 节点；隐藏已完成时列表用过滤树展示，进度仍按完整子任务统计 */
export function buildProjectTaskNodeById(nodes: TaskTreeNode[]): Map<string, TaskTreeNode> {
  const map = new Map<string, TaskTreeNode>();
  const walk = (list: TaskTreeNode[]) => {
    for (const n of list) {
      map.set(n.id, n);
      const ch = Array.isArray(n.children) ? n.children : [];
      if (ch.length > 0) walk(ch);
    }
  };
  walk(nodes);
  return map;
}

/** 直接子任务完成进度（与项目列表父任务进度条一致） */
export function getDirectChildTaskProgress(children: TaskTreeNode[]): { total: number; done: number; ratio: number } {
  const total = children.length;
  if (total <= 0) return { total: 0, done: 0, ratio: 0 };
  const done = children.reduce((acc, child) => {
    if (child.status === 'done' || child.status === 'cancelled') return acc + 1;
    return acc;
  }, 0);
  return { total, done, ratio: done / total };
}

/** 直接子任务数量（含已完成）；计数满进度自动结案门槛用 */
export function countDirectChildTasks(nodes: TaskTreeNode[] | undefined): number {
  return Array.isArray(nodes) ? nodes.length : 0;
}

export function findTaskNodeInTree(nodes: TaskTreeNode[], taskId: string): TaskTreeNode | null {
  for (const n of nodes) {
    if (n.id === taskId) return n;
    const ch = Array.isArray(n.children) ? n.children : [];
    if (ch.length > 0) {
      const hit = findTaskNodeInTree(ch, taskId);
      if (hit) return hit;
    }
  }
  return null;
}

/** 可指派为青蛙的叶子任务（无未完成子任务） */
export function collectAssignableFrogTasksFromTree(nodes: TaskTreeNode[]): TaskTreeNode[] {
  const out: TaskTreeNode[] = [];
  const walk = (list: TaskTreeNode[]) => {
    for (const n of list) {
      const ch = Array.isArray(n.children) ? n.children : [];
      if (ch.length > 0) walk(ch);
      if (isTaskTerminalStatus(n.status)) continue;
      const hasOpenChild = ch.some((c) => !isTaskTerminalStatus(c.status));
      if (!hasOpenChild) out.push(n);
    }
  };
  walk(nodes);
  return out;
}

export function alertProjectTaskLocked(lockInfo: ProjectLockInfo | undefined) {
  if (lockInfo?.scheduleNotStarted) {
    Alert.alert('无法操作', '该项目计划尚未开始，到达开始日期前不可完成任务。');
    return;
  }
  Alert.alert('无法操作', '该项目仍被前置项目锁定，请先完成前置项目。');
}


export function showProjectCompletionDispositionPrompt(
  project: ProjectRow,
  options: {
    incompleteCount?: number;
    onArchive: () => void;
  },
) {
  const incompleteHint =
    options.incompleteCount && options.incompleteCount > 0
      ? `项目下还有 ${options.incompleteCount} 个未完成任务，将一并标记为完成。\n\n`
      : '';
  Alert.alert(
    `「${project.name}」已完成`,
    `${incompleteHint}将收入收集箱归档。完整细节保留 ${INBOX_PROJECT_FULL_RETENTION_DAYS} 天，之后自动压缩为完成履历（仍可在「完成履历」中查看）。`,
    [
      { text: '取消', style: 'cancel' },
      { text: '收入归档', onPress: options.onArchive },
    ],
  );
}

/**
 * softWaitHabits：任务刚齐时，若推进进度未满只 toast 并静等（不弹归档）；
 * 无绑定或已满进度则弹出归档确认。手动结案不受进度燃料拦截。
 */
export async function promptProjectCompletionWithHabitGate(
  project: ProjectRow,
  options: {
    incompleteCount?: number;
    onArchive: () => void;
    softWaitHabits?: boolean;
  },
) {
  if (options.softWaitHabits) {
    try {
      const progressEval = await evaluateProjectProgressHabits(project.extra_data);
      const counterEval = evaluateProgressCounters(project.extra_data);
      const remainMsg = formatCombinedProgressRemainMessage(
        formatProjectProgressHabitsRemainMessage(progressEval),
        formatProgressCountersRemainMessage(counterEval),
      );
      if (remainMsg) {
        toast.info(remainMsg);
        return;
      }
    } catch (progressErr) {
      console.warn('检查项目推进进度失败', progressErr);
    }
  }
  showProjectCompletionDispositionPrompt(project, options);
}


