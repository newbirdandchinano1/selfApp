/**
 * 青蛙候选 page-api（3.B.5）：endpoint 拉候选 + 指派写回。
 * 属任务域子流程编排；非 repository。
 */
import {
  apiGetFrogCandidates,
  apiPostFrogAssign,
  type FrogCandidateApiItem,
} from '@/lib/api-client';
import { applyServerFrogExtraLocally } from '@/lib/tasks/frog-assignment-persist';
import type { StandaloneAssignScheduleTime } from '@/lib/tasks/standalone-todo-assign-sync';
import {
  getLogicalLocalYmd,
  loadTasksDayBoundary,
  type TasksDayBoundary,
} from '@/lib/tasks/tasks-logical-day';

export type FrogCandidate = FrogCandidateApiItem;

export async function fetchFrogCandidates(opts: {
  assignYmd: string;
  boundary?: TasksDayBoundary;
  signal?: AbortSignal;
}): Promise<{ assignYmd: string; logicalToday: string; items: FrogCandidate[] }> {
  const boundary = opts.boundary ?? (await loadTasksDayBoundary());
  try {
    const data = await apiGetFrogCandidates({
      assignYmd: opts.assignYmd,
      dayBoundaryHour: boundary.hour,
      dayBoundaryMinute: boundary.minute,
      signal: opts.signal,
    });
    return {
      assignYmd: data.assignYmd || opts.assignYmd,
      logicalToday: data.logicalToday || getLogicalLocalYmd(new Date(), boundary),
      items: Array.isArray(data.items) ? data.items : [],
    };
  } catch (err) {
    console.warn('[frog-candidates] API 失败，返回空列表', err);
    return {
      assignYmd: opts.assignYmd,
      logicalToday: getLogicalLocalYmd(new Date(), boundary),
      items: [],
    };
  }
}

/**
 * 后端权威：只走服务端 frog-assign；成功后回写本地缓存。
 * 失败直接抛错，禁止本地假成功。
 */
export async function assignFrogForDay(params: {
  kind: 'task' | 'project';
  id: string;
  assignYmd: string;
  /** 入格时段提示（占位兼容；不再回写 due/schedule） */
  scheduleTime?: StandaloneAssignScheduleTime;
}): Promise<void> {
  const { assertCanAssignSubjectOnDay } = await import('@/lib/schedule/daily-assign-quota');
  await assertCanAssignSubjectOnDay({
    kind: params.kind,
    id: params.id,
    assignYmd: params.assignYmd,
  });

  const result = await apiPostFrogAssign({
    kind: params.kind,
    id: params.id,
    assignYmd: params.assignYmd,
    action: 'assign',
  });
  await applyServerFrogExtraLocally(
    params.kind,
    params.id,
    result.extra_data,
    result.updated_at,
  );

  try {
    const { syncSubjectWorkflowStatusAfterAssign } = await import(
      '@/lib/repositories/projects/sync-workflow-status'
    );
    await syncSubjectWorkflowStatusAfterAssign({ kind: params.kind, id: params.id });
  } catch (err) {
    console.warn('[frog-assign] 同步进行中状态失败', err);
  }
}

/** 后端权威：只走服务端取消指派；失败直接抛错 */
export async function unassignFrogForDay(params: {
  kind: 'task' | 'project';
  id: string;
  assignYmd: string;
}): Promise<void> {
  const result = await apiPostFrogAssign({
    kind: params.kind,
    id: params.id,
    assignYmd: params.assignYmd,
    action: 'unassign',
  });
  await applyServerFrogExtraLocally(
    params.kind,
    params.id,
    result.extra_data,
    result.updated_at,
  );

  try {
    const { syncSubjectWorkflowStatusAfterAssign } = await import(
      '@/lib/repositories/projects/sync-workflow-status'
    );
    await syncSubjectWorkflowStatusAfterAssign({ kind: params.kind, id: params.id });
  } catch (err) {
    console.warn('[frog-assign] 同步待办状态失败', err);
  }
}
