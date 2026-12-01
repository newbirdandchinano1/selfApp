/** 5.B.2 Domain：任务优先级键换算 */
export type TaskPriorityKey =
  | 'urgent-important'
  | 'urgent-not-important'
  | 'not-urgent-important'
  | 'not-urgent-not-important';

const PRIORITY_LABELS: Record<TaskPriorityKey, string> = {
  'urgent-important': '紧急重要',
  'urgent-not-important': '紧急不重要',
  'not-urgent-important': '不紧急重要',
  'not-urgent-not-important': '不紧急不重要',
};

export function taskPriorityLabel(key: TaskPriorityKey): string {
  return PRIORITY_LABELS[key] ?? '不紧急不重要';
}

export function taskPriorityToKey(priority: number): TaskPriorityKey {
  if (priority >= 4) return 'urgent-important';
  if (priority === 3) return 'urgent-not-important';
  if (priority === 2) return 'not-urgent-important';
  return 'not-urgent-not-important';
}

export function taskPriorityKeyToNumber(key: TaskPriorityKey): 1 | 2 | 3 | 4 {
  switch (key) {
    case 'urgent-important':
      return 4;
    case 'urgent-not-important':
      return 3;
    case 'not-urgent-important':
      return 2;
    case 'not-urgent-not-important':
    default:
      return 1;
  }
}
