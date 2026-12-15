import type { AppPalette } from '@/constants/design-tokens';
import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import type { getTaskUiColors } from '@/constants/design-tokens';
import type { NotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import type { ProjectCompletionLogRow } from '@/lib/repositories/projects/project-completion-logs';
import type { ProjectLockInfo } from '@/lib/repositories/projects/project-prerequisites';
import type { ProjectRow } from '@/hooks/bridges/repositories/projects/project.types';
import type { TaskRow } from '@/hooks/bridges/repositories/tasks/task.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import type { ProjectProgressHabitsEvaluation } from '@/hooks/bridges/repositories/projects/project-progress-habits';
import type { TaskListFilterState } from '@/hooks/bridges/task-list-filter';
import type { parseProgressCounters } from '@/hooks/bridges/repositories/progress/progress-counters';

export type ProjectListFlatItem =
  | { kind: 'inbox-section'; key: string; title: string; meta: string }
  | { kind: 'month'; key: string; label: string; count: number; collapsed: boolean }
  | { kind: 'project'; key: string; project: ProjectRow }
  | { kind: 'log'; key: string; log: ProjectCompletionLogRow };

export type ProjectCounterMutate = (counters: ReturnType<typeof parseProgressCounters>) => {
  counters: ReturnType<typeof parseProgressCounters>;
  becameFull: boolean;
};

export type ProjectListRowProps = {
  item: ProjectListFlatItem;
  projectTab: string;
  tf: TaskFoldPalette;
  isDark: boolean;
  colors: AppPalette;
  taskUi: ReturnType<typeof getTaskUiColors>;
  card: string;
  swipeBg: string;
  outline: string;
  outlineVariant: string;
  primary: string;
  secondary: string;
  tertiary: string;
  error: string;
  success: string;
  projectDoneSurface: string;
  projectCancelledSurface: string;
  logicalTodayYmd: string;
  projectTaskTreeMap: Record<string, TaskTreeNode[]>;
  projectLockMap: Map<string, ProjectLockInfo>;
  projectCategoryMap: Map<string, string>;
  projectListTasksByProjectId: Record<string, TaskRow[]>;
  projectListFilter: TaskListFilterState;
  hideCompletedProjectTasks: boolean;
  expandedProjectIds: Record<string, boolean>;
  collapsedTaskIds: Record<string, boolean>;
  projectHabitProgressById: Map<string, ProjectProgressHabitsEvaluation>;
  /** 习惯网格已加载的 id→名称，用于项目习惯进度轨回填具体标题 */
  habitLookupById: Map<string, { name: string; icon: string }>;
  lifeRoadMap: Map<string, string>;
  sourceBadges: NotificationSourceBadges;
  onOpenCompletionLog: (id: string) => void;
  onOpenInboxProject: (id: string) => void;
  onRestoreInboxProject: (project: ProjectRow) => void;
  onDeleteInboxProject: (project: ProjectRow) => void;
  onOpenProject: (id: string) => void;
  onOpenQuickAddTask: (project: ProjectRow) => void;
  onOpenQuickPriority: (project: ProjectRow) => void;
  onProjectLongPressForSchedule: (project: ProjectRow) => void;
  onProjectCompleteToggle: (project: ProjectRow) => void;
  onConfirmActivateProject: (id: string, name: string) => void;
  onConfirmShelveProject: (id: string, name: string) => void;
  onConfirmCancelProject: (id: string, name: string) => void;
  onToggleProjectExpand: (id: string) => void;
  onToggleTaskCollapse: (id: string) => void;
  onToggleTaskDone: (id: string) => void;
  onOpenTask: (id: string) => void;
  onProjectTaskLocked?: (lockInfo: ProjectLockInfo | undefined) => void;
  onLongPressTask: (task: TaskRow, projectName: string) => void;
  onBumpTaskCounter: (task: TaskRow, counterId: string, delta: number) => void;
  onChangeHideCompleted: (hide: boolean) => void;
  onApplyProjectCounterMutation: (id: string, mutate: ProjectCounterMutate) => void | Promise<void>;
  formatFrogAssignedBadgeText: (extraData: string | null, todayYmd: string) => string;
  formatFrogAssignDayLabel: (ymd: string, todayYmd: string) => string;
  getFrogAssignedHint: (extraData: string | null, todayYmd: string, hint?: string) => string;
  formatTaskPriority: (priority: number) => string;
  formatTaskPriorityShort: (priority: number) => string;
  getTaskPriorityColor: (priority: number, isDark: boolean) => string;
  formatProjectDueText: (dueYmd: string, todayYmd: string) => string;
  projectAvatarEmoji: (name: string, extraData?: string | null) => string;
  sortTaskTree: (nodes: TaskTreeNode[]) => TaskTreeNode[];
  filterProjectListTaskTree: (nodes: TaskTreeNode[], hideCompleted: boolean) => TaskTreeNode[];
  areAllLeafTasksInTreeDone: (nodes: TaskTreeNode[]) => boolean;
  getProjectTreeTaskProgress: (nodes: TaskTreeNode[]) => { total: number; done: number; ratio: number };
};
