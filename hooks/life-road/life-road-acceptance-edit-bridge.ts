/**
 * 节点编辑页 ↔ 单象限清单编辑页：经模块 pending 回传草稿，
 * 避免路由 params 塞整棵树（对齐 schedule-place-bridge）。
 */
import {
  replaceAcceptancePriorityLayer,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptancePriority,
  type LifeRoadItemNoun,
} from '@/lib/life-road/life-road-acceptance';

export type LifeRoadAcceptanceLinkMode = 'quarter' | 'month' | null;

export type LifeRoadAcceptanceEditSession = {
  /** 正在编辑的象限 */
  priority: LifeRoadAcceptancePriority;
  /** 该象限当前根列表（可含任务树子项） */
  layerItems: LifeRoadAcceptanceItem[];
  /** 全量，完成时按 priority 合并回写 */
  allItems: LifeRoadAcceptanceItem[];
  itemNoun: LifeRoadItemNoun;
  linkMode: LifeRoadAcceptanceLinkMode;
  linkMonthOptions: number[];
  allowChildren: boolean;
};

let outbound: LifeRoadAcceptanceEditSession | null = null;
let result: LifeRoadAcceptanceItem[] | null = null;

export function openLifeRoadAcceptanceEdit(session: LifeRoadAcceptanceEditSession) {
  outbound = {
    ...session,
    layerItems: session.layerItems,
    allItems: session.allItems,
    linkMonthOptions: [...session.linkMonthOptions],
  };
  result = null;
}

export function takeLifeRoadAcceptanceEditSession(): LifeRoadAcceptanceEditSession | null {
  const next = outbound;
  outbound = null;
  return next;
}

/** 把本象限编辑结果合并进全量树后 commit */
export function commitLifeRoadAcceptanceEdit(
  priority: LifeRoadAcceptancePriority,
  layerItems: LifeRoadAcceptanceItem[],
  allItems: LifeRoadAcceptanceItem[],
) {
  result = replaceAcceptancePriorityLayer(allItems, priority, layerItems);
}

export function consumeLifeRoadAcceptanceEditResult(): LifeRoadAcceptanceItem[] | null {
  const next = result;
  result = null;
  return next;
}

export function clearLifeRoadAcceptanceEditBridge() {
  outbound = null;
  result = null;
}
