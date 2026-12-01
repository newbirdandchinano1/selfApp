/**
 * 从任务/项目/待办详情发起「入格」：经模块 pending 回任务 Tab，
 * 避免路由 params 在 tab 切换时丢失（对齐 schedule-picker-bridge）。
 * 预选 payload 类型放在 Data 侧，Sheet 订阅，倒转 UI 依赖。
 */
import type { ScheduleSubjectKind } from '@/lib/schedule/types';

export type SchedulePlaceTag = { name: string; color: string };

/** 从项目列表长按等入口预选主体时，跳过候选列表直接选格数 */
export type SchedulePlacePreselected = {
  kind: ScheduleSubjectKind;
  id: string;
  title: string;
  priority?: number;
  dueDate?: string | null;
  acceptanceCriteria?: string;
  rewardPoints?: number;
  projectId?: string | null;
  projectName?: string | null;
  tagNames?: string[];
  tags?: SchedulePlaceTag[];
  isOverdue?: boolean;
  /** 当日已指派（改派时段）：不占新配额 */
  alreadyAssigned?: boolean;
};

export type SchedulePlaceBridgePayload = SchedulePlacePreselected;

let pending: SchedulePlaceBridgePayload | null = null;

export function setPendingSchedulePlace(payload: SchedulePlaceBridgePayload) {
  pending = { ...payload };
}

export function peekPendingSchedulePlace(): SchedulePlaceBridgePayload | null {
  return pending;
}

export function consumePendingSchedulePlace(): SchedulePlaceBridgePayload | null {
  const next = pending;
  pending = null;
  return next;
}

export function clearPendingSchedulePlace() {
  pending = null;
}
