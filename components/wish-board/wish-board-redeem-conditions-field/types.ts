import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import type { WishBoardWishType } from '@/lib/repositories/wish-board/wish-board.types';
import type { WishBoardRedeemConditions } from '@/hooks/wish-board/wish-board-entity-writes';

export type PickerTab = 'tree' | 'road' | 'habit' | 'todo';

export type DraftBind = {
  projectIds: string[];
  taskIds: string[];
  todoIds: string[];
  habitIds: string[];
  lifeRoadNodeIds: string[];
  lifeRoadAcceptanceIds: string[];
};

/** 道路绑定树：节点 / 验收，验收带所属节点标题 */
export type RoadBindTreeNode = {
  kind: 'node' | 'acceptance';
  id: string;
  title: string;
  done: boolean;
  /** 节点 kind 文案，如「月」；验收为「验收」 */
  badge: string;
  /** 仅验收：所属节点标题 */
  ownerTitle?: string | null;
  children: RoadBindTreeNode[];
};

export type Props = {
  value: WishBoardRedeemConditions;
  onChange: (next: WishBoardRedeemConditions) => void;
  projects: ProjectRow[];
  tasks: TaskRow[];
  habits?: HabitRow[];
  lifeRoadNodes?: LifeRoadNodeRow[];
  /** 资产页口径的当前净资产，用于对照提示 */
  currentNetWorth?: number | null;
  loading?: boolean;
  disabled?: boolean;
  /** 供「帮我绑」拼草稿上下文 */
  draftTitle?: string;
  draftDescription?: string | null;
  draftWishType?: WishBoardWishType;
  draftCostPoints?: number;
};

