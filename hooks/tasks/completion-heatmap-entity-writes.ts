/**
 * completion-heatmap 页实体读门面（热力网格 / 日明细 / 项目 / 习惯 / 打卡）。
 * Screen 经此调用，不再直连 @/lib/repositories/* 与 @/lib/tasks-completion-heatmap-api。
 * 失败降级与原页一致：项目/习惯/日明细的习惯列表读取失败不阻断热力本身。
 */
import { getHabits } from '@/lib/repositories/habits/habit';
import { getHabitCheckInCountsByDateRange } from '@/lib/repositories/habits/habit-check-in';
import { getProjects } from '@/lib/repositories/projects/project';
import { fetchCompletionHeatmap, fetchCompletionHeatmapDayDetail } from '@/lib/tasks/tasks-completion-heatmap-api';
import type { FrogCompletionDayItem } from '@/lib/repositories/tasks/frog-completion-events';
import type { TaskExecutionEventWithTitle } from '@/lib/repositories/tasks/task-execution-events';

export type HeatmapCountResult = {
  frogCountByYmd: Map<string, number>;
  todoCountByYmd: Map<string, number>;
};

export type HeatmapDayDetail = {
  frogItems: FrogCompletionDayItem[];
  todoItems: TaskExecutionEventWithTitle[];
};

export async function loadHeatmapCounts(input: {
  boundary: unknown;
  heatmapStart: string;
  heatmapEnd: string;
}): Promise<HeatmapCountResult> {
  return fetchCompletionHeatmap(input);
}

export async function loadProjects(): Promise<Array<{ id: string; name: string }>> {
  return getProjects().catch(() => []);
}

export async function loadHabits(): Promise<Array<{ id: string; name?: string | null; icon?: string | null }>> {
  return getHabits().catch(() => []);
}

export async function loadHabitCheckInCountsByDateRange(input: {
  startYmd: string;
  endYmd: string;
  habitIds: Set<string>;
}): Promise<Map<string, Map<string, number>>> {
  return getHabitCheckInCountsByDateRange(input.startYmd, input.endYmd, {
    habitIds: input.habitIds,
  });
}

export async function loadHabitCheckInCountsBySingleDay(day: string): Promise<Map<string, Map<string, number>>> {
  return getHabitCheckInCountsByDateRange(day, day).catch(
    () => new Map<string, Map<string, number>>(),
  );
}

export async function loadDayDetail(input: {
  day: string;
  boundary: unknown;
  heatmapStart: string;
  heatmapEnd: string;
  projects: Array<{ id: string; name: string }>;
}): Promise<HeatmapDayDetail> {
  return fetchCompletionHeatmapDayDetail(input);
}
