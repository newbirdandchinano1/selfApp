/** 5.B.2 Domain：概况统计卡定义 */
import type { TasksOverviewInsightCounts, TasksOverviewStatKey } from '@/lib/tasks/tasks-overview-api';

export type TasksOverviewStatCardDef = {
  key: TasksOverviewStatKey;
  label: string;
  countKey: keyof TasksOverviewInsightCounts;
  valueColor: 'text' | 'secondary' | 'primary';
  listMode: 'tasks' | 'events';
  eventAction?: 'completed' | 'reopened';
};

export const STAT_CARDS: TasksOverviewStatCardDef[] = [
  { key: 'open', label: '未完成', countKey: 'open', valueColor: 'text', listMode: 'tasks' },
  { key: 'doneOrCancelled', label: '当前已完成/取消', countKey: 'doneOrCancelled', valueColor: 'secondary', listMode: 'tasks' },
  { key: 'totalActive', label: '待办总数', countKey: 'totalActive', valueColor: 'primary', listMode: 'tasks' },
  { key: 'recurring', label: '重复待办', countKey: 'recurring', valueColor: 'primary', listMode: 'tasks' },
  { key: 'completedEvents', label: '累计完成记录', countKey: 'completedEvents', valueColor: 'primary', listMode: 'events', eventAction: 'completed' },
  { key: 'reopenedEvents', label: '累计恢复记录', countKey: 'reopenedEvents', valueColor: 'primary', listMode: 'events', eventAction: 'reopened' },
];
