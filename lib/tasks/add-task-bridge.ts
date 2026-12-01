/** 新建任务页回传：用模块内 pending 传递，避免 globalThis 在路由切换时丢失 */

import { normalizeRouteParam } from '@/lib/tasks/schedule-picker-bridge';

export type AddTaskBridgePayload = {
  source: string;
  task: {
    id: string;
    title: string;
    done: boolean;
    priority?: string;
    priorityLabel?: string;
    deadline?: string;
    deadlineText?: string;
    reminder?: string;
    reminderText?: string;
    repeat?: string;
    repeatText?: string;
    note?: string | null;
    /** 备注附图本地 / 库路径列表，写入 tasks.extra_data.note_image_uris */
    noteImageUris?: string[];
    acceptanceCriteria?: string;
    schedule?: Record<string, unknown> | null;
    isLongTermTask?: boolean;
    /** @deprecated 自动入格功能已移除，仅保留字段兼容旧数据 */
    autoPlaceIntoSchedule?: boolean;
    /** emoji 图标，与习惯同源 */
    icon?: string;
  };
};

let pending: AddTaskBridgePayload | null = null;

export function setAddTaskResult(result: AddTaskBridgePayload): void {
  pending = { ...result, source: normalizeRouteParam(result.source) };
}

export function consumeAddTaskResult(expectedSource: string): AddTaskBridgePayload | null {
  if (!pending) return null;
  const expected = normalizeRouteParam(expectedSource);
  if (pending.source !== expected) return null;
  const next = pending;
  pending = null;
  return next;
}
