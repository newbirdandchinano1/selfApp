import {
  formatMinutesAsHm,
  getSlotCount,
  listWorkSlots,
  placementEndMinutes,
  slotStartMinutes,
  buildScheduleTimeline,
} from '@/hooks/bridges/schedule/axis';
import { isHabitSkippedOn } from '@/hooks/bridges/repositories/habits/habit-skip';
import { isStandaloneTodoTask } from '@/hooks/bridges/standalone-todo-task';
import {
  getStandaloneTodoDueMs,
  isTaskOverdueForList,
} from '@/hooks/bridges/standalone-todo-visibility';
import {
  projectDueMsFromFields,
  rewardPointsFromExtra,
  type AssignDisplayKind,
} from '@/hooks/bridges/schedule/assign-kind-sort';
import { ymdForWeekday } from '@/hooks/bridges/schedule/week';
import type { WeekScheduleView } from '@/hooks/bridges/schedule-service';
import type { VirtualHabitPlacement } from '@/hooks/bridges/schedule/habit-virtual-placement';
import type { VirtualTaskPlacement } from '@/hooks/bridges/schedule/task-virtual-placement';
import {
  compareTodayCompactByWeight,
  formatRemainLabel,
  remainSecondsUntil,
  resolveSubject,
} from '@/hooks/tasks/weekly-frog-schedule-helpers';
import type { SubjectLookup, TodayCompactItem } from '@/components/tasks/weekly-frog-schedule/types';

/** 派生：今日最简列表项 */
export function buildTodayCompactItems(params: {
  view: WeekScheduleView | null;
  logicalTodayYmd: string;
  subjects: SubjectLookup;
  virtualHabitsResolved: VirtualHabitPlacement[];
  virtualTasks: VirtualTaskPlacement[];
  tagWeightBySubjectId?: Map<string, number>;
}): TodayCompactItem[] {
  const { view, logicalTodayYmd, subjects, virtualHabitsResolved, virtualTasks, tagWeightBySubjectId } = params;
  if (!view) return [];
  const daySlotCount = getSlotCount(view.axis);
  const weightOf = (id: string) => {
    const w = tagWeightBySubjectId?.get(id);
    return typeof w === 'number' && Number.isFinite(w) ? w : 0;
  };
  const items: TodayCompactItem[] = [];
  for (const p of view.placements) {
    if (p.orphaned || p.startSlotIndex == null) continue;
    const assignYmd = ymdForWeekday(p.weekStartYmd, p.weekday);
    if (assignYmd !== logicalTodayYmd) continue;
    const sub = resolveSubject(p.subjectKind, p.subjectId, subjects, assignYmd);
    const span = Math.max(1, p.spanSlots);
    const hasMins =
      typeof p.startMinutes === 'number' &&
      typeof p.endMinutes === 'number' &&
      p.endMinutes > p.startMinutes;
    const startMins = hasMins
      ? p.startMinutes!
      : slotStartMinutes(view.axis, p.startSlotIndex);
    const endMins = hasMins
      ? p.endMinutes!
      : placementEndMinutes(view.axis, p.startSlotIndex, span);
    const rawAllDay = p.allDay as number | boolean | null | undefined;
    const allDay =
      rawAllDay === 1 ||
      rawAllDay === true ||
      (p.startSlotIndex === 0 && span >= daySlotCount) ||
      (hasMins &&
        startMins <= view.axis.startMinutes &&
        endMins >= view.axis.endMinutes);
    const abandoned = !!sub?.abandoned;
    const done = !!sub?.done;
    let overdue = false;
    if (!done && !abandoned) {
      if (p.subjectKind === 'task') {
        const row = subjects.tasks.find((t) => t.id === p.subjectId);
        overdue = row ? isTaskOverdueForList(row, logicalTodayYmd) : false;
      } else {
        const due = sub?.dueDate?.slice(0, 10) ?? '';
        overdue = /^\d{4}-\d{2}-\d{2}$/.test(due) && due < logicalTodayYmd;
      }
    }
    const assignKind: AssignDisplayKind =
      p.subjectKind === 'project'
        ? 'proj'
        : (() => {
            const task = subjects.tasks.find((x) => x.id === p.subjectId);
            return task && isStandaloneTodoTask(task) ? 'todo' : 'frog';
          })();
    const taskRow =
      p.subjectKind === 'task'
        ? subjects.tasks.find((x) => x.id === p.subjectId)
        : null;
    const projectRow =
      p.subjectKind === 'project'
        ? subjects.projects.find((x) => x.id === p.subjectId)
        : null;
    items.push({
      placement: p,
      habit: null,
      virtualTask: null,
      title: sub?.title?.trim() || '青蛙',
      done,
      abandoned,
      overdue,
      // 过期全天仍标「全天」，否则最简混排末尾漏掉
      timeLabel: allDay ? '全天' : overdue ? '过期' : formatMinutesAsHm(startMins),
      endLabel: allDay || overdue ? '' : formatMinutesAsHm(endMins),
      startMins,
      endMins,
      tagWeight: weightOf(p.subjectId),
      priority: sub?.priority ?? 0,
      assignKind,
      sortOrder: taskRow?.sort_order ?? 0,
      dueMs:
        assignKind === 'proj'
          ? projectDueMsFromFields({
              dueDate: projectRow?.due_date ?? sub?.dueDate,
              extraData: sub?.extraData ?? null,
            })
          : taskRow
            ? assignKind === 'todo'
              ? getStandaloneTodoDueMs(taskRow)
              : taskRow.due_date
                ? Date.parse(taskRow.due_date)
                : null
            : null,
      rewardPoints: rewardPointsFromExtra(sub?.extraData),
      updatedAt: (taskRow?.updated_at ?? projectRow?.updated_at) ?? null,
      subjectId: p.subjectId,
    });
  }
  for (const h of virtualHabitsResolved) {
    if (h.assignYmd !== logicalTodayYmd) continue;
    const span = Math.max(1, h.spanSlots);
    const hasMins =
      typeof h.startMinutes === 'number' &&
      typeof h.endMinutes === 'number' &&
      h.endMinutes > h.startMinutes;
    const startMins = hasMins
      ? h.startMinutes!
      : slotStartMinutes(view.axis, h.startSlotIndex);
    const endMins = hasMins
      ? h.endMinutes!
      : placementEndMinutes(view.axis, h.startSlotIndex, span);
    const allDay = h.allDay || (!hasMins && h.startSlotIndex === 0 && span >= daySlotCount);
    const habitAbandoned =
      !!h.abandoned || isHabitSkippedOn(h.extraData, h.assignYmd);
    items.push({
      placement: null,
      habit: h,
      virtualTask: null,
      title: h.name,
      done: h.done || habitAbandoned,
      abandoned: habitAbandoned,
      overdue: false,
      timeLabel: allDay ? '全天' : formatMinutesAsHm(startMins),
      endLabel: allDay ? '' : formatMinutesAsHm(endMins),
      startMins,
      endMins,
      tagWeight: weightOf(h.habitId),
      priority: 0,
      assignKind: 'habit',
      sortOrder: 0,
      dueMs: null,
      rewardPoints: rewardPointsFromExtra(h.extraData),
      updatedAt: null,
      subjectId: h.habitId,
    });
  }
  for (const t of virtualTasks) {
    if (t.assignYmd !== logicalTodayYmd) continue;
    // 虚拟块是否展示由上游 builder 决定；此处不再用 subjects 指派态二次过滤
    const span = Math.max(1, t.spanSlots);
    const hasMins =
      typeof t.startMinutes === 'number' &&
      typeof t.endMinutes === 'number' &&
      t.endMinutes > t.startMinutes;
    const startMins = hasMins
      ? t.startMinutes!
      : slotStartMinutes(view.axis, t.startSlotIndex);
    const endMins = hasMins
      ? t.endMinutes!
      : placementEndMinutes(view.axis, t.startSlotIndex, span);
    const allDay = t.allDay || (!hasMins && t.startSlotIndex === 0 && span >= daySlotCount);
    const abandoned = !!t.abandoned;
    const overdue = !t.done && !abandoned && (!!t.overdue || !!t.carrySubjectKind);
    const assignKind: AssignDisplayKind =
      t.carrySubjectKind === 'project'
        ? 'proj'
        : t.carrySubjectKind === 'task'
          ? 'frog'
          : 'todo';
    const taskRow = subjects.tasks.find((x) => x.id === t.taskId) ?? null;
    const projectRow =
      assignKind === 'proj'
        ? subjects.projects.find((x) => x.id === t.taskId) ?? null
        : null;
    items.push({
      placement: null,
      habit: null,
      virtualTask: t,
      title: t.title,
      done: t.done || abandoned,
      abandoned,
      overdue,
      timeLabel: allDay ? '全天' : overdue ? '过期' : formatMinutesAsHm(startMins),
      endLabel: allDay || overdue ? '' : formatMinutesAsHm(endMins),
      startMins,
      endMins,
      tagWeight: weightOf(t.taskId),
      priority: t.priority ?? 0,
      assignKind,
      sortOrder: taskRow?.sort_order ?? 0,
      dueMs:
        assignKind === 'proj'
          ? projectDueMsFromFields({
              dueDate: projectRow?.due_date,
              extraData: t.extraData,
            })
          : taskRow
            ? assignKind === 'todo'
              ? getStandaloneTodoDueMs(taskRow)
              : taskRow.due_date
                ? Date.parse(taskRow.due_date)
                : null
            : null,
      rewardPoints: rewardPointsFromExtra(t.extraData),
      updatedAt: (taskRow?.updated_at ?? projectRow?.updated_at) ?? null,
      subjectId: t.taskId,
    });
  }
  items.sort(compareTodayCompactByWeight);
  return items;
}

export type MinimalFocus =
  | { kind: 'current'; items: TodayCompactItem[]; rangeLabel: string; countdownLabel: string }
  | { kind: 'break'; items: TodayCompactItem[]; rangeLabel: string; countdownLabel: string; breakLabel: string }
  | { kind: 'upcoming'; items: TodayCompactItem[]; rangeLabel: string; countdownLabel: string }
  | { kind: 'finished'; items: TodayCompactItem[]; rangeLabel: string; countdownLabel: string }
  | { kind: 'empty'; items: TodayCompactItem[]; rangeLabel: string; countdownLabel: string };

/** 派生：最简态焦点窗 */
export function buildMinimalFocus(params: {
  todayCompactItems: TodayCompactItem[];
  axisNowMins: number | null;
  view: WeekScheduleView | null;
}): MinimalFocus {
  const { todayCompactItems, axisNowMins, view } = params;
  const nowMins = axisNowMins ?? -1;
  const timeline = view ? buildScheduleTimeline(view.axis) : [];
  const workSlots = view ? listWorkSlots(view.axis) : [];

  const compactItemId = (x: TodayCompactItem) =>
    x.placement?.id ??
    (x.habit ? `habit:${x.habit.habitId}` : null) ??
    (x.virtualTask ? `vtask:${x.virtualTask.taskId}` : x.title);

  const isAllDayItem = (x: TodayCompactItem) => x.timeLabel === '全天';

  /** 全天块：沿用原 compareTodayCompactByWeight（优先级 + 小习惯垫后 + 同类别内部规则） */
  const allDaySorted = todayCompactItems
    .filter(isAllDayItem)
    .sort(compareTodayCompactByWeight);

  /**
   * 已超时：时段已结束且未完成（按格宽轴）。
   * 全天不进时段超时桶——末尾由 appendAllDay 统一挂上。
   */
  const overdueItems = todayCompactItems.filter(
    (x) =>
      !isAllDayItem(x) &&
      !x.done &&
      axisNowMins != null &&
      x.endMins <= nowMins,
  );

  /** 时段（含超时）在前，全天在后；两边各自内部排序不变 */
  const appendAllDay = (timed: TodayCompactItem[]) => {
    const timedIds = new Set(timed.map(compactItemId));
    const allDayTail = allDaySorted.filter((x) => !timedIds.has(compactItemId(x)));
    return [...timed, ...allDayTail];
  };

  const mergeFocusItems = (slotItems: TodayCompactItem[]) => {
    const byId = new Map<string, TodayCompactItem>();
    for (const x of overdueItems) {
      byId.set(compactItemId(x), x);
    }
    for (const x of slotItems) {
      byId.set(compactItemId(x), x);
    }
    const timed = [...byId.values()].sort(compareTodayCompactByWeight);
    return appendAllDay(timed);
  };

  /** 当前格：起点落在本格，或时段覆盖本格（跨格）；全天不参与时段匹配，只挂在列表末尾 */
  const itemsCoveringSlot = (slot: {
    slotIndex: number;
    startMinutes: number;
    endMinutes: number;
  }) =>
    todayCompactItems.filter((x) => {
      if (isAllDayItem(x)) return false;
      const startSlot =
        x.placement?.startSlotIndex ??
        x.habit?.startSlotIndex ??
        x.virtualTask?.startSlotIndex ??
        null;
      if (startSlot === slot.slotIndex) return true;
      return x.startMins < slot.endMinutes && x.endMins > slot.startMinutes;
    });

  const currentSlot = workSlots.find(
    (s) => nowMins >= s.startMinutes && nowMins < s.endMinutes,
  );
  if (currentSlot) {
    return {
      kind: 'current' as const,
      items: mergeFocusItems(itemsCoveringSlot(currentSlot)),
      rangeLabel: `${formatMinutesAsHm(currentSlot.startMinutes)}–${formatMinutesAsHm(currentSlot.endMinutes)}`,
      countdownLabel: formatRemainLabel(
        remainSecondsUntil(currentSlot.endMinutes, axisNowMins),
      ),
    };
  }

  // 断开时段（如午休）：不可入格，展示断开本身 + 超时项 + 下一段可排指派
  const currentBreak = timeline.find(
    (r): r is Extract<typeof r, { kind: 'break' }> =>
      r.kind === 'break' &&
      nowMins >= r.startMinutes &&
      nowMins < r.endMinutes,
  );
  const nextSlot = workSlots.find((s) => s.startMinutes > nowMins);
  if (currentBreak) {
    return {
      kind: 'break' as const,
      items: mergeFocusItems(nextSlot ? itemsCoveringSlot(nextSlot) : []),
      rangeLabel: `${formatMinutesAsHm(currentBreak.startMinutes)}–${formatMinutesAsHm(currentBreak.endMinutes)}`,
      countdownLabel: nextSlot
        ? formatRemainLabel(remainSecondsUntil(nextSlot.startMinutes, axisNowMins), {
            untilStart: true,
          })
        : formatRemainLabel(remainSecondsUntil(currentBreak.endMinutes, axisNowMins)),
      breakLabel: currentBreak.label?.trim() || '休息',
    };
  }

  if (nextSlot) {
    return {
      kind: 'upcoming' as const,
      items: mergeFocusItems(itemsCoveringSlot(nextSlot)),
      rangeLabel: `${formatMinutesAsHm(nextSlot.startMinutes)}–${formatMinutesAsHm(nextSlot.endMinutes)}`,
      countdownLabel: formatRemainLabel(
        remainSecondsUntil(nextSlot.startMinutes, axisNowMins),
        { untilStart: true },
      ),
    };
  }

  if (overdueItems.length > 0) {
    return {
      kind: 'finished' as const,
      items: appendAllDay([...overdueItems].sort(compareTodayCompactByWeight)),
      rangeLabel: '',
      countdownLabel: '有超时未完成',
    };
  }
  if (todayCompactItems.length > 0) {
    return {
      kind: 'finished' as const,
      items: appendAllDay([]),
      rangeLabel: '',
      countdownLabel: '今日安排已结束',
    };
  }
  return {
    kind: 'empty' as const,
    items: [] as TodayCompactItem[],
    rangeLabel: '',
    countdownLabel: '今日暂无安排',
  };
}
