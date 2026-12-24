import type { WishBoardRedeemConditions } from '@/hooks/wish-board/wish-board-entity-writes';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { WishBoardWishType } from '@/lib/repositories/wish-board/wish-board.types';

export type WishBoardItemFormValues = {
  title: string;
  description: string | null;
  icon_key: string;
  wish_type: WishBoardWishType;
  cost_points: number;
  redeem_conditions: WishBoardRedeemConditions;
  /** 购物网站 / App 深链，可选 */
  link_url: string | null;
};

export type WishBoardItemFormInitial = {
  title?: string;
  description?: string | null;
  icon_key?: string;
  wish_type?: WishBoardWishType;
  cost_points?: number;
  redeem_conditions?: WishBoardRedeemConditions;
  link_url?: string | null;
};

export type InitialValues = WishBoardItemFormInitial;

export type Props = {
  mode: 'create' | 'edit';
  initial?: InitialValues;
  /** 当前积分余额（「当前余额 2,680」） */
  balance: number;
  projects: ProjectRow[];
  tasks: TaskRow[];
  habits?: HabitRow[];
  lifeRoadNodes?: LifeRoadNodeRow[];
  currentNetWorth?: number | null;
  conditionsLoading?: boolean;
  saving?: boolean;
  /** 已兑换心愿：只读查看 */
  readOnly?: boolean;
  /** 顶部提示（例如「该心愿已兑换，仅可查看」） */
  notice?: string;
  /** 编辑时用于把上传的配图绑定到心愿 */
  wishId?: string | null;
  onUploadedUri?: (uri: string) => void;
  onSubmit: (values: WishBoardItemFormValues) => void;
  onCancel: () => void;
};
