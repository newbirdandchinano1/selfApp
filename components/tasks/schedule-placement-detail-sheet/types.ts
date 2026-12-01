import type { ScheduleBreak, SchedulePlacementRow } from '@/lib/schedule/types';

export type ScheduleSubjectInfo = {
  kind: 'task' | 'project';
  id: string;
  title: string;
  priority: number;
  dueDate: string | null;
  acceptanceCriteria: string;
  projectName: string | null;
  extraData: string | null;
  status: string;
  done: boolean;
  /** 放弃今日（与实体完成区分） */
  abandoned?: boolean;
  deletedSnapshot: boolean;
};

/** 格内详情表面：真实青蛙占用 / 习惯虚拟块 / 待办虚拟块 */
export type ScheduleDetailSurface = 'frog' | 'habit' | 'todo';

/** 虚拟块无 placement 时的时刻信息 */
export type ScheduleVirtualSlot = {
  assignYmd: string;
  startSlotIndex: number;
  spanSlots: number;
  hour: number;
  minute: number;
};

export type ScheduleDetailAxis = {
  startMinutes: number;
  endMinutes: number;
  slotHours: number;
  breaks?: ScheduleBreak[];
};

export type SchedulePlacementDetailSheetProps = {
  visible: boolean;
  onClose: () => void;
  placement: SchedulePlacementRow | null;
  /** 习惯 / 待办虚拟块：无真实 placement 时用 */
  virtualSlot?: ScheduleVirtualSlot | null;
  /** 默认 frog；虚拟块传 habit / todo */
  surface?: ScheduleDetailSurface;
  axis: ScheduleDetailAxis;
  subject: ScheduleSubjectInfo | null;
  editable: boolean;
  /** 确认完成后调用（Sheet 内已二次确认） */
  onToggleDone: () => void;
  /** 放弃今日（保留课表记录） */
  onAbandonToday?: () => void;
  /** 撤销放弃今日 */
  onUnabandonToday?: () => void;
  onRemoveSegment?: () => void;
  onCancelAssign?: () => void;
  onEdit?: () => void;
  /** 改派 / 未入格重新落入时间 */
  onReassignTime?: () => void;
};

export type ConfirmKind =
  | 'complete'
  | 'undo'
  | 'cancelAssign'
  | 'removeSegment'
  | 'abandon'
  | 'unabandon';
