import { compareAssignedScheduleItems } from '@/hooks/bridges/schedule/assign-kind-sort';
import { isFrogAbandonedOn, isFrogDoneForToday } from '@/hooks/bridges/long-term-task';
import { isFrogSubjectDeleted } from '@/hooks/bridges/repositories/tasks/frog-completion-events';
import { isEditableScheduleDay } from '@/hooks/bridges/schedule/week';
import { buildAcceptance } from '@/hooks/tasks/schedule-placement-detail-sheet-helpers';
import type { ScheduleSubjectInfo } from '@/components/tasks/schedule-placement-detail-sheet/types';
import type { TodayCompactItem, SubjectLookup } from '@/components/tasks/weekly-frog-schedule/types';

/** 最简态 / 全天：任务/项目/待办按优先级，小习惯垫后；同类别内部规则不变 */
export function compareTodayCompactByWeight(a: TodayCompactItem, b: TodayCompactItem): number {
  return compareAssignedScheduleItems(
    {
      kind: a.assignKind,
      done: a.done,
      overdue: a.overdue,
      priority: a.priority,
      title: a.title,
      id: a.subjectId,
      sortOrder: a.sortOrder,
      dueMs: a.dueMs,
      rewardPoints: a.rewardPoints,
      updatedAt: a.updatedAt,
      startMins: a.startMins,
    },
    {
      kind: b.assignKind,
      done: b.done,
      overdue: b.overdue,
      priority: b.priority,
      title: b.title,
      id: b.subjectId,
      sortOrder: b.sortOrder,
      dueMs: b.dueMs,
      rewardPoints: b.rewardPoints,
      updatedAt: b.updatedAt,
      startMins: b.startMins,
    },
  );
}

export function formatRemainLabel(remainSec: number, opts?: { untilStart?: boolean }): string {
  const sec = Math.max(0, Math.floor(remainSec));
  const prefix = opts?.untilStart ? '距开始' : '剩余';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${prefix} ${h} 时 ${m} 分 ${s} 秒`;
  if (m > 0) return `${prefix} ${m} 分 ${s} 秒`;
  return `${prefix} ${s} 秒`;
}

export function remainSecondsUntil(
  targetMinutes: number,
  axisNowMins: number | null,
): number {
  if (axisNowMins == null) return 0;
  return Math.round((targetMinutes - axisNowMins) * 60);
}

/** 对齐设计稿 `.tt`：窄时间轴 + 矮日头 */
export const TIME_GUTTER = 28;
export const DAY_HEADER_H = 22;


export function resolveSubject(
  kind: 'task' | 'project',
  id: string,
  lookup: SubjectLookup,
  assignYmd: string,
): ScheduleSubjectInfo | null {
  if (kind === 'project') {
    const fromFrogRow = lookup.tasks.find((x) => x.id === id);
    const p = lookup.projects.find((x) => x.id === id);
    if (!p && !fromFrogRow) {
      return {
        kind: 'project',
        id,
        title: '（已删除项目）',
        priority: 0,
        dueDate: null,
        acceptanceCriteria: '',
        projectName: null,
        extraData: JSON.stringify({ frogSubjectDeleted: true }),
        status: 'done',
        done: true,
        abandoned: false,
        deletedSnapshot: true,
      };
    }
    const extraData = fromFrogRow?.extra_data ?? p?.extra_data ?? null;
    const statusRaw = p?.status as string | null | undefined;
    const statusForDone =
      fromFrogRow?.status ??
      (statusRaw === 'completed' ||
      statusRaw === 'archived' ||
      statusRaw === 'done' ||
      statusRaw === 'cancelled'
        ? 'done'
        : statusRaw === 'doing' || statusRaw === 'blocked' || statusRaw === 'shelved'
          ? statusRaw
          : 'todo');
    return {
      kind: 'project',
      id,
      title: p?.name ?? fromFrogRow?.title ?? '项目',
      priority: p?.priority ?? fromFrogRow?.priority ?? 0,
      dueDate: (p?.due_date ?? fromFrogRow?.due_date)?.slice(0, 10) ?? null,
      acceptanceCriteria: buildAcceptance(null, p?.note ?? fromFrogRow?.note ?? null),
      projectName: p?.name ?? fromFrogRow?.title ?? null,
      extraData,
      status: statusForDone,
      done: isFrogDoneForToday(extraData, statusForDone, assignYmd),
      abandoned: isFrogAbandonedOn(extraData, assignYmd),
      deletedSnapshot: isFrogSubjectDeleted(extraData),
    };
  }
  const t = lookup.tasks.find((x) => x.id === id);
  if (!t) {
    return {
      kind: 'task',
      id,
      title: '（已删除任务）',
      priority: 0,
      dueDate: null,
      acceptanceCriteria: '',
      projectName: null,
      extraData: JSON.stringify({ frogSubjectDeleted: true }),
      status: 'done',
      done: true,
      abandoned: false,
      deletedSnapshot: true,
    };
  }
  const projectName =
    t.project_id != null
      ? lookup.projects.find((p) => p.id === t.project_id)?.name ?? null
      : null;
  return {
    kind: 'task',
    id: t.id,
    title: t.title,
    priority: t.priority ?? 0,
    dueDate: t.due_date?.slice(0, 10) ?? null,
    acceptanceCriteria: buildAcceptance(t.description, t.note),
    projectName,
    extraData: t.extra_data,
    status: t.status,
    done: isFrogDoneForToday(t.extra_data, t.status, assignYmd),
    abandoned: isFrogAbandonedOn(t.extra_data, assignYmd),
    deletedSnapshot: isFrogSubjectDeleted(t.extra_data),
  };
}

/** Alert / 轻量写库：短延后即可 */
export const UI_SETTLE_MS = 48;
/** 关一个 RN Modal 再开另一个：原生卸层需要空窗，过短会触摸卡死（与菜谱 AI 入口同口径） */
export const MODAL_HANDOFF_MS = 320;

/** Alert / Modal 关闭后再改状态，避免 Android 触摸层与 LayoutAnimation 抢焦点卡死 */
export function runAfterUiSettles(action: () => void, delayMs = UI_SETTLE_MS) {
  const run = () => {
    requestAnimationFrame(() => {
      action();
    });
  };
  if (delayMs > UI_SETTLE_MS) {
    setTimeout(run, delayMs);
    return;
  }
  // RN 个别环境无 requestIdleCallback；有则加 timeout，避免闲时回调迟迟不来像「点了没反应」
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(run, { timeout: 400 });
    return;
  }
  setTimeout(run, delayMs);
}

export function dayEditable(ymd: string, logicalTodayYmd: string): boolean {
  return isEditableScheduleDay(ymd, logicalTodayYmd);
}
