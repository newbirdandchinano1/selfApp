import type { SchedulePlacementRow } from '@/lib/schedule/types';
import { isStandaloneTodoTask } from '@/hooks/bridges/standalone-todo-task';
import type { ScheduleBlockKind, SubjectLookup } from '@/components/tasks/weekly-frog-schedule/types';

export { scheduleBlockStyle } from '@/hooks/tasks/weekly-frog-schedule-block-colors';

/** 占用 → 色种类：独立待办走 todo，项目本体走 proj，项目任务走 frog */
export function blockKindForPlacement(
  placement: SchedulePlacementRow,
  lookup: SubjectLookup,
): ScheduleBlockKind {
  if (placement.subjectKind === 'project') return 'proj';
  const task = lookup.tasks.find((t) => t.id === placement.subjectId);
  if (task && isStandaloneTodoTask(task)) return 'todo';
  return 'frog';
}
