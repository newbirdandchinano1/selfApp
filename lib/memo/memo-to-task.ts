import { makeTimestampEntityId } from '@/lib/entity-id';
import { plainTextFromBody } from '@/lib/memo-richdoc';
import { deleteMemo, memoListPreviewTitle, type MemoItem } from '@/lib/memo/memos';
import { createTask } from '@/lib/repositories/tasks/task';
import { normalizeTaskPriority, type TaskPriority } from '@/lib/repositories/tasks/task.types';

/** 与 `add-standalone-todo` 标题上限一致 */
export const MEMO_TODO_TITLE_MAX = 50;

export type MemoToStandaloneTodoResult = {
  taskId: string;
  title: string;
};

function newTaskId(): string {
  return makeTimestampEntityId('tsk_', 8);
}

export function buildTodoTitleFromMemo(row: MemoItem): string {
  const raw = memoListPreviewTitle(row).trim() || '来自备忘的待办';
  if (raw.length <= MEMO_TODO_TITLE_MAX) return raw;
  return `${raw.slice(0, MEMO_TODO_TITLE_MAX - 1)}…`;
}

export function buildTodoNoteFromMemo(row: MemoItem): string | null {
  const chunks: string[] = [];
  const title = row.title.trim();
  const body = plainTextFromBody(row.body).trim();

  if (body) {
    if (!title) {
      const lines = body.split(/\n/);
      const rest = lines.slice(1).join('\n').trim();
      if (rest) chunks.push(rest);
    } else {
      chunks.push(body);
    }
  } else if (title) {
    const preview = memoListPreviewTitle(row);
    if (title !== preview) chunks.push(title);
  }

  const joined = chunks.join('\n\n').trim();
  return joined || null;
}

export type MemoTodoDraftOverride = {
  title?: string;
  note?: string | null;
  priority?: number;
};

function clampTodoTitle(raw: string): string {
  const t = raw.trim() || '来自备忘的待办';
  if (t.length <= MEMO_TODO_TITLE_MAX) return t;
  return `${t.slice(0, MEMO_TODO_TITLE_MAX - 1)}…`;
}

/** 由备忘生成一条不挂项目的待办，成功后删除原备忘。 */
export async function createStandaloneTodoFromMemo(
  row: MemoItem,
  override?: MemoTodoDraftOverride,
): Promise<MemoToStandaloneTodoResult> {
  const taskId = newTaskId();
  const title = override?.title?.trim()
    ? clampTodoTitle(override.title)
    : buildTodoTitleFromMemo(row);
  const note =
    override && 'note' in override
      ? override.note?.trim()
        ? override.note.trim()
        : null
      : buildTodoNoteFromMemo(row);
  const priority: TaskPriority =
    typeof override?.priority === 'number' && Number.isFinite(override.priority)
      ? normalizeTaskPriority(override.priority)
      : 0;
  const now = new Date().toISOString();

  await createTask({
    id: taskId,
    project_id: null,
    category_id: null,
    parent_task_id: null,
    title,
    note,
    status: 'todo',
    priority,
    due_date: null,
    extra_data: JSON.stringify({
      source: 'memo',
      memo_id: row.id,
      converted_at: now,
    }),
  });

  const deleted = await deleteMemo(row.id);
  if (!deleted) {
    throw new Error('memo_delete_failed');
  }
  return { taskId, title };
}
