import type { FrogCandidate } from '@/hooks/bridges/frog-candidates-api';
import type {
  SchedulePlacePreselected,
  SchedulePlaceTag,
} from '@/hooks/bridges/schedule-place-bridge';
import type { ScheduleBreak, ScheduleSubjectKind } from '@/lib/schedule/types';
import type { TaskTreeNode } from '@/hooks/bridges/repositories/tasks/task';

export type SchedulePlaceResult = {
  kind: ScheduleSubjectKind;
  id: string;
  title: string;
  spanSlots: number;
  assignYmd: string;
  /** 占用当日全部可排格（从第 0 格起）；父级应忽略点选格的 startSlotIndex */
  allDay?: boolean;
  /** 阶段 G：按分钟写入时的开始分钟（逻辑日轴；全天时省略） */
  startMinutes?: number;
  /** 阶段 G：按分钟写入时的结束分钟（半开；全天时省略） */
  endMinutes?: number;
  /**
   * 批量入格时相对点选格起点的偏移格数（单项为 0）。
   * 分钟模式下不必使用：每条自带 startMinutes/endMinutes。
   */
  startSlotOffset?: number;
};

/** 阶段 G：分钟写入所需的时间轴 */
export type ScheduleMinuteAxis = {
  startMinutes: number;
  endMinutes: number;
  slotHours: number;
  breaks?: ScheduleBreak[];
};

export type { SchedulePlacePreselected, SchedulePlaceTag };

export type SchedulePlaceFrogSheetProps = {
  visible: boolean;
  onClose: () => void;
  assignYmd: string;
  /** 从点选格起可连续占用的最大格数 */
  maxSpan: number;
  /** 当日可排工作格总数；用于「全天」语义（默认与 maxSpan 相同） */
  daySlotCount?: number;
  /** 从顶部全天格打开时默认勾选全天 */
  initialAllDay?: boolean;
  lockedProjectIds?: Set<string>;
  /** 已选定主体时跳过列表，只选占用格数 */
  preselected?: SchedulePlacePreselected | null;
  /** 阶段 G：按分钟选择起止（时间线 write 开关开时启用） */
  minuteMode?: boolean;
  /** 阶段 G：分钟模式下的时间轴（校验起止 / 禁跨 break） */
  axis?: ScheduleMinuteAxis | null;
  /** 阶段 G：分钟模式默认开始分钟（通常为点选格起点） */
  defaultStartMinutes?: number;
  /** 阶段 G：分钟模式默认结束分钟（通常为点选格终点） */
  defaultEndMinutes?: number;
  /** 弹窗内改日期时同步父级（切日视图等） */
  onAssignYmdChange?: (ymd: string) => void;
  /** 确认入格；批量时按顺序传入多条（已排好时段/格偏移） */
  onConfirm: (results: SchedulePlaceResult[]) => Promise<void> | void;
};

export type DisplayCandidate = FrogCandidate & {
  tags: SchedulePlaceTag[];
  isOverdue: boolean;
};

export type SegKey = 'recommend' | 'todo' | 'projectTask';

export type ProjectPlaceGroup = {
  key: string;
  projectId: string;
  projectName: string;
  /** 无子任务的空项目：项目本身可入格 */
  projectCandidate: DisplayCandidate | null;
  tree: TaskTreeNode[];
  candidateById: Map<string, DisplayCandidate>;
  eligibleCount: number;
  totalCount: number;
  sortPriority: number;
  hasOverdue: boolean;
};
