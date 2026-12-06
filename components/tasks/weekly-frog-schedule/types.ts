import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { SchedulePlacementRow } from '@/lib/schedule/types';
import type { VirtualHabitPlacement } from '@/hooks/bridges/schedule/habit-virtual-placement';
import type { VirtualTaskPlacement } from '@/hooks/bridges/schedule/task-virtual-placement';
import type { SchedulePlacePreselected } from '@/components/tasks/SchedulePlaceFrogSheet';
import type { AssignDisplayKind } from '@/hooks/bridges/schedule/assign-kind-label';

/** 日程表缩放：最简（当前时段）↔ 时间线日视图 */
export type ScheduleZoomMode = 'minimal' | 'day';

export type TodayCompactItem = {
  /** 青蛙占用；习惯/虚拟待办块时为空 */
  placement: SchedulePlacementRow | null;
  habit: VirtualHabitPlacement | null;
  virtualTask: VirtualTaskPlacement | null;
  title: string;
  done: boolean;
  /** 放弃今日（与实体完成区分） */
  abandoned?: boolean;
  /** 截止/日程窗/漏做已过且未完成 → 置顶 */
  overdue: boolean;
  timeLabel: string;
  endLabel: string;
  startMins: number;
  endMins: number;
  /** @deprecated 任务侧标签已下线；恒为 0 */
  tagWeight: number;
  /** 四象限 priority（主业务权重） */
  priority: number;
  /** 项目 / 任务 / 待办 / 小习惯 */
  assignKind: AssignDisplayKind;
  sortOrder: number;
  dueMs: number | null;
  rewardPoints: number;
  updatedAt: string | null;
  subjectId: string;
};

export type SubjectLookup = {
  tasks: TaskRow[];
  projects: ProjectRow[];
  projectFrogIds?: Set<string>;
};

export type SchedulePendingPlace = SchedulePlacePreselected;

/** 日程入格/取消指派后，供列表立刻刷新「已指派」标识 */
export type ScheduleChangedDetail = {
  kind: 'task' | 'project';
  id: string;
  assignYmd: string;
  action: 'assign' | 'unassign';
};

/**
 * 对齐设计稿 `.blk`：
 * habit 浅绿虚线 · todo 琥珀黄 · proj 浅灰绿 · frog 深绿
 */
export type ScheduleBlockKind = 'frog' | 'habit' | 'todo' | 'proj';

export type WeeklyFrogScheduleProps = {
  logicalTodayYmd: string;
  /** 当前墙钟时刻（用于「现在」线） */
  now?: Date;
  sectionCardStyle: object | object[];
  lockedProjectIds?: Set<string>;
  subjects: SubjectLookup;
  /**
   * 最简态焦点混排用：习惯/任务/项目 id → 标签最大权重
   * （与待办栏、项目树同一套语义）
   */
  tagWeightBySubjectId?: Map<string, number>;
  /** 从项目列表长按预选：展开课表并点空格入格 */
  pendingPlace?: SchedulePendingPlace | null;
  onClearPendingPlace?: () => void;
  /** 入格/取消后回调；批量指派时可传多条，父级应一次静默同步 */
  onChanged?: (detail?: ScheduleChangedDetail | ScheduleChangedDetail[]) => void;
  onOpenSubject?: (kind: 'task' | 'project', id: string) => void;
  /** 点日程习惯详情「习惯详情」：进入小习惯详情页 */
  onOpenHabit?: (habitId: string) => void;
  onToggleDone?: (info: {
    kind: 'task' | 'project';
    id: string;
    assignYmd: string;
  }) => void;
  /** 放弃今日（青蛙/待办/项目）；不删占用 */
  onAbandonToday?: (info: {
    kind: 'task' | 'project';
    id: string;
    assignYmd: string;
  }) => void;
  /** 撤销放弃今日并重新指派该日 */
  onUnabandonToday?: (info: {
    kind: 'task' | 'project';
    id: string;
    assignYmd: string;
  }) => void;
  /** 习惯：显式跳过今日 */
  onHabitAbandonToday?: (habitId: string, assignYmd: string) => void;
  /** 习惯：撤销跳过 */
  onHabitUnabandonToday?: (habitId: string, assignYmd: string) => void;
  /** 点日程表习惯块：等同小习惯打卡（仅今日） */
  onHabitCheckIn?: (habitId: string) => void;
  /** 点已达标的日程习惯块：撤销当日打卡（仅今日） */
  onHabitUndo?: (habitId: string) => void;
  /**
   * 任务页小习惯「今日完成」态（habitId → done）。
   * 今日虚拟习惯 / 时间线全天以此覆盖本地重建结果，避免打卡后日程仍显示待打卡。
   */
  habitDoneTodayById?: ReadonlyMap<string, boolean>;
  /** 顶部日历点选：跳到该日课表 */
  jumpToYmd?: string | null;
  onJumpToYmdConsumed?: () => void;
  /** 课表当前查看日变化（滑动 / 跳转），供顶部周条高亮同步 */
  onViewYmdChange?: (ymd: string) => void;
};
