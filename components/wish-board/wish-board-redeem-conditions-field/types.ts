import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { WishBoardWishType } from '@/lib/repositories/wish-board/wish-board.types';
import type { WishBoardRedeemConditions } from '@/hooks/wish-board/wish-board-entity-writes';

export type PickerTab = 'tree' | 'habit' | 'todo';

export type DraftBind = {
  projectIds: string[];
  taskIds: string[];
  todoIds: string[];
  habitIds: string[];
};

export type Props = {
  value: WishBoardRedeemConditions;
  onChange: (next: WishBoardRedeemConditions) => void;
  projects: ProjectRow[];
  tasks: TaskRow[];
  habits?: HabitRow[];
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

