/**
 * 任务日历 · 纯工具（格网再导出 + 域内文案）
 * 格网实现：`@/lib/datetime/calendar-grid`（4.B.1）
 */
import type { FrogCalendarDayStatus, TasksCalendarDaySummary } from '@/lib/tasks/tasks-calendar-data';

export {
  WEEK_TITLES,
  WEEKDAY_LABELS,
  monthStart,
  addMonths,
  buildGridCellsForMonth,
  chunkWeeks,
  formatTopDate,
  formatWeekday,
  type TasksCalendarGridCell,
} from '@/lib/datetime/calendar-grid';

export function formatTaskStatus(status: string) {
  if (status === 'doing') return '进行中';
  if (status === 'done') return '已完成';
  if (status === 'blocked') return '受阻';
  if (status === 'cancelled') return '已取消';
  if (status === 'shelved') return '暂时搁置';
  return '待办';
}

export function formatPriority(p: number) {
  if (p >= 4) return '紧急重要';
  if (p === 3) return '紧急不重要';
  if (p === 2) return '不紧急重要';
  if (p === 1) return '不紧急不重要';
  return '';
}

/** 日明细紧凑优先级标 */
export function formatPriorityShort(p: number) {
  if (p >= 4) return '急·重';
  if (p === 3) return '急';
  if (p === 2) return '重';
  if (p === 1) return '闲';
  return '';
}

/** 与任务 Tab 优先级色一致（经 Domain 再导出，避免 UI 直连 Data） */
export { getTasksCalendarPriorityColor as calendarPriorityColor } from '@/lib/tasks/tasks-calendar-data';

export function formatFrogDayStatus(status: FrogCalendarDayStatus | undefined) {
  if (status === 'completed' || status === 'partial') return '已完成';
  if (status === 'incomplete') return '未完成';
  return null;
}

export function daySummaryCounts(summary: TasksCalendarDaySummary | undefined) {
  if (!summary) return { frogs: 0, todos: 0, habits: 0, projects: 0, total: 0 };
  const todos = summary.standaloneTodos.length;
  const frogs = summary.frogs.length;
  const habits = summary.habits.length;
  const projects = summary.projectsDue.length;
  return { frogs, todos, habits, projects, total: frogs + todos + habits + projects };
}
