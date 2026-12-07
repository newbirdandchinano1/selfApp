/**
 * 周日程青蛙：reload / 入格确认 / 详情编排 / 配额派生。
 * WeeklyFrogSchedule 壳只渲染；仓库与 schedule-service 仅在本 Hook。
 */
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { useWeatherAwareTaskFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { useAppTheme } from '@/hooks/use-app-theme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { mergeFrogAssignedOn, removeFrogAssignedOn } from '@/lib/tasks/frog-assignment';
import { isFrogDoneForToday } from '@/hooks/bridges/long-term-task';
import { isHabitSkippedOn } from '@/hooks/bridges/repositories/habits/habit-skip';
import {
  getSlotCount,
  maxSpanFromSlot,
  slotEndMinutes,
  slotStartMinutes,
  wallClockToAxisMinutes,
} from '@/hooks/bridges/schedule/axis';
import {
  buildVirtualHabitPlacementsForDays,
  type VirtualHabitPlacement,
} from '@/hooks/bridges/schedule/habit-virtual-placement';
import {
  buildAbandonedFrogVirtualPlacementsForDays,
  buildAssignedFrogVirtualPlacementsForDays,
  buildOverdueFrogCarryPlacementsForToday,
  buildVirtualTaskPlacementsForDays,
  dedupeVirtualTaskPlacements,
  type VirtualTaskPlacement,
} from '@/hooks/bridges/schedule/task-virtual-placement';
import { getHabits } from '@/hooks/bridges/repositories/habits/habit';
import { getAllHabitCheckInsMaps } from '@/hooks/bridges/repositories/habits/habit-check-in';
import { isStandaloneTodoTask } from '@/hooks/bridges/standalone-todo-task';
import {
  getStandaloneTodoDueMs,
  isTaskOverdueForList,
} from '@/hooks/bridges/standalone-todo-visibility';
import {
  centerYmdForPeriod,
  dayOffsetFromToday,
  getWeekStartMondayYmd,
  isEditableScheduleDay,
  weekdayFromYmd,
  ymdForWeekday,
} from '@/hooks/bridges/schedule/week';
import {
  formatLocalYmdFromDate,
  getLogicalLocalYmd,
  loadTasksDayBoundary,
  type TasksDayBoundary,
} from '@/hooks/bridges/tasks-logical-day';
import type { SchedulePlacementRow } from '@/lib/schedule/types';
import {
  cancelAssignForPlacementDay,
  loadScheduleForDayWindow,
  placeFrogOnSchedule,
  placeFrogOnScheduleAt,
  rematerializeOrphanedPlacement,
  rematerializeOrphanedPlacementAtMinutes,
  removePlacementSegment,
  type WeekScheduleView,
} from '@/hooks/bridges/schedule-service';
import { subscribeFrogScheduleChanged } from '@/lib/tasks/schedule-events';
import { subscribeSyncDirty } from '@/hooks/bridges/sync-pull';
import { buildTimelineEventsForDay, type PlacementDisplayResolver } from '@/hooks/bridges/schedule/timeline/events';
import type { TimelineEvent } from '@/lib/schedule/timeline/types';
import { resolveProjectDisplayIcon, resolveTaskDisplayIcon } from '@/lib/constants/entity-icon-choices';
import React from 'react';
import type { LayoutChangeEvent } from 'react-native';
import {
  type SchedulePlacePreselected,
  type SchedulePlaceResult,
} from '@/components/tasks/SchedulePlaceFrogSheet';
import {
  type ScheduleDetailSurface,
  type ScheduleSubjectInfo,
  type ScheduleVirtualSlot,
} from '@/components/tasks/SchedulePlacementDetailSheet';
import { loadScheduleTimelineWriteEnabled } from '@/hooks/bridges/schedule/timeline-flags';
import {
  projectDueMsFromFields,
  rewardPointsFromExtra,
} from '@/hooks/bridges/schedule/assign-kind-sort';
import {
  listAssignedSubjectsForBucket,
  summarizeDailyAssignQuota,
  type DailyAssignBucket,
  type DailyAssignedSubject,
  type DailyAssignQuotaBucketStat,
} from '@/hooks/bridges/schedule/daily-assign-quota';
import type {
  ScheduleChangedDetail,
  WeeklyFrogScheduleProps,
} from '@/components/tasks/weekly-frog-schedule/types';
import {
  dayEditable,
  resolveSubject,
  runAfterUiSettles,
  MODAL_HANDOFF_MS,
} from '@/hooks/tasks/weekly-frog-schedule-helpers';
import { blockKindForPlacement } from '@/hooks/tasks/weekly-frog-schedule-block-style';
import { buildMinimalFocus, buildTodayCompactItems } from '@/hooks/tasks/weekly-frog-schedule-derived';
import { useWeeklyFrogZoomMotion } from '@/hooks/tasks/use-weekly-frog-zoom-motion';


export function useWeeklyFrogSchedule(props: WeeklyFrogScheduleProps) {
  const {
    logicalTodayYmd,
    now,
    sectionCardStyle,
    lockedProjectIds,
    subjects,
    tagWeightBySubjectId,
    pendingPlace = null,
    onClearPendingPlace,
    onChanged,
    onOpenSubject,
    onOpenHabit,
    onToggleDone,
    onAbandonToday,
    onUnabandonToday,
    onHabitAbandonToday,
    onHabitUnabandonToday,
    onHabitCheckIn,
    onHabitUndo,
    habitDoneTodayById,
    jumpToYmd = null,
    onJumpToYmdConsumed,
    onViewYmdChange,
  } = props;

  const { colors: theme, isDark, shadows } = useAppTheme();
  const { tf, fonts: foldFonts, atmosphereActive } = useWeatherAwareTaskFoldTheme();
  const primary = tf.pond;
  const outline = tf.muted;
  const surfaceLow = isDark ? tf.paper2 : tf.paper3;
  const gridLineSoft = tf.line;
  const todayWash = isDark ? tf.lily2 : 'rgba(232,239,217,0.55)';
  /** 氛围：日间米白卡 / 夜间墨绿玻璃不透明度 60%；关闭时保留暖纸卡底 */
  const scheduleShellBg = atmosphereActive
    ? isDark
      ? tf.cardSoft
      : tf.card
    : isDark
      ? tf.paper2
      : tf.cardSoft;
  const scheduleShellBorder = isDark ? tf.line : 'rgba(216,205,187,0.78)';

  /** 阶段 G：是否按分钟写入。缺省关（旧选格；J 完成前保持）。 */
  const [timelineWrite, setTimelineWrite] = React.useState(true);
  React.useEffect(() => {
    let cancelled = false;
    void loadScheduleTimelineWriteEnabled().then((on) => {
      if (!cancelled) setTimelineWrite(on);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** 时间线事件展示解析：复用课表 resolveSubject + 实体自带图标 */
  const resolveTimelineDisplay = React.useCallback<PlacementDisplayResolver>(
    ({ kind, id, assignYmd }) => {
      const info = resolveSubject(kind, id, subjects, assignYmd);
      if (!info) return null;
      /**
       * 只补展示元数据，不再用 subjects 指派态二次过滤。
       * 入格后父级 extra_data 常滞后一拍；若此处 return null，真实占用会从日程「丢失」。
       * 是否入轴由占用行 / 虚拟 builder 决定。
       */
      if (kind === 'project') {
        const due = info.dueDate?.slice(0, 10) ?? '';
        const overdue =
          !info.done &&
          !info.abandoned &&
          /^\d{4}-\d{2}-\d{2}$/.test(due) &&
          due < logicalTodayYmd;
        const project = subjects.projects.find((p) => p.id === id);
        return {
          title: info.title,
          done: info.done,
          abandoned: !!info.abandoned,
          priority: info.priority,
          blockKind: 'proj' as const,
          icon: resolveProjectDisplayIcon(info.title, info.extraData),
          overdue,
          sortOrder: 0,
          dueMs: projectDueMsFromFields({
            dueDate: project?.due_date ?? info.dueDate,
            extraData: info.extraData,
          }),
          rewardPoints: rewardPointsFromExtra(info.extraData),
          updatedAt: project?.updated_at ?? null,
          subjectId: id,
        };
      }
      const task = subjects.tasks.find((t) => t.id === id);
      const blockKind = task && isStandaloneTodoTask(task) ? 'todo' : 'frog';
      const overdue =
        !info.done && !info.abandoned && task
          ? isTaskOverdueForList(task, logicalTodayYmd)
          : false;
      return {
        title: info.title,
        done: info.done,
        abandoned: !!info.abandoned,
        priority: info.priority,
        blockKind,
        icon: resolveTaskDisplayIcon(info.extraData),
        overdue,
        sortOrder: task?.sort_order ?? 0,
        dueMs: task
          ? blockKind === 'todo'
            ? getStandaloneTodoDueMs(task)
            : task.due_date
              ? Date.parse(task.due_date)
              : null
          : null,
        rewardPoints: rewardPointsFromExtra(info.extraData),
        updatedAt: task?.updated_at ?? null,
        subjectId: id,
      };
    },
    [subjects, logicalTodayYmd],
  );

  /** 0 = 今天；±1 翻一天 */
  const [periodIndex, setPeriodIndex] = React.useState(0);
  const wasDayRef = React.useRef(false);
  const centerYmd = React.useMemo(
    () => centerYmdForPeriod(logicalTodayYmd, periodIndex),
    [logicalTodayYmd, periodIndex],
  );
  const dayYmds = React.useMemo(() => [centerYmd], [centerYmd]);
  /** 切日仅走上方周条/日历；日程内横滑留给同刻多栏，不再预取邻日分页 */
  const loadDayYmds = dayYmds;
  const [view, setView] = React.useState<WeekScheduleView | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [virtualHabits, setVirtualHabits] = React.useState<VirtualHabitPlacement[]>([]);
  const [virtualTasks, setVirtualTasks] = React.useState<VirtualTaskPlacement[]>([]);
  const [dayBoundary, setDayBoundary] = React.useState<TasksDayBoundary>({ hour: 0, minute: 0 });
  /** 防止指派连发 notify 时旧 reload 用空打卡 Map 覆盖已完成习惯 */
  const reloadGenerationRef = React.useRef(0);
  const checkInsMapsRef = React.useRef<Map<string, Record<string, number>>>(new Map());
  const subjectsRef = React.useRef(subjects);
  subjectsRef.current = subjects;

  /**
   * 今日习惯完成态与任务页小习惯列表强绑定：
   * reload 尚未读到打卡表 / 口径偏差时，仍跟 habitDoneTodayById 对齐。
   */
  const virtualHabitsResolved = React.useMemo(() => {
    if (!habitDoneTodayById || habitDoneTodayById.size === 0) return virtualHabits;
    let changed = false;
    const next = virtualHabits.map((h) => {
      if (h.assignYmd !== logicalTodayYmd) return h;
      if (!habitDoneTodayById.has(h.habitId)) return h;
      const done = habitDoneTodayById.get(h.habitId) === true;
      if (done === h.done) return h;
      changed = true;
      return { ...h, done };
    });
    return changed ? next : virtualHabits;
  }, [virtualHabits, habitDoneTodayById, logicalTodayYmd]);
  const [gridWidth, setGridWidth] = React.useState(0);
  /** 时间线视口：默认半高，点按展开完整高度 */
  const [timelineHeightExpanded, setTimelineHeightExpanded] = React.useState(false);

  const [placeTarget, setPlaceTarget] = React.useState<{
    weekStartYmd: string;
    weekday: number;
    startSlotIndex: number;
    assignYmd: string;
    maxSpan: number;
    /** 从顶部全天格打开时，入格弹窗默认勾选全天 */
    preferAllDay?: boolean;
    /** 未入格重新落入 */
    rematerializePlacementId?: string;
    rematerializePreselected?: SchedulePlacePreselected;
  } | null>(null);

  const [orphanListOpen, setOrphanListOpen] = React.useState(false);
  /** 点配额条：查看该优先级当日已指派列表 */
  const [quotaDetailBucket, setQuotaDetailBucket] = React.useState<DailyAssignBucket | null>(null);

  /** 点选格子为未入格项重新指派时间 */
  const [reassignPending, setReassignPending] = React.useState<{
    placement: SchedulePlacementRow;
    subject: ScheduleSubjectInfo;
  } | null>(null);

  const [detail, setDetail] = React.useState<{
    surface: ScheduleDetailSurface;
    placement: SchedulePlacementRow | null;
    subject: ScheduleSubjectInfo;
    virtualSlot?: ScheduleVirtualSlot | null;
    /** 习惯虚拟块：完成走打卡 / 撤销 */
    habitId?: string;
  } | null>(null);
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  /** 首页默认最简：当前时段 + 倒计时；可展开时间线日视图（手势） */
  const {
    zoomMode,
    setZoomMode,
    zoomModeRef,
    zoomBusyRef,
    isDay,
    isMinimal,
    bodyOpacity,
    bodyScale,
    bodyTranslateY,
    bodyTranslateX,
    goZoom,
  } = useWeeklyFrogZoomMotion({
    reduceMotion,
    motionReady,
    centerYmd,
    gridWidth,
  });

  /** 墙钟：最简态每秒刷新倒计时；课表「现在」线每 30s（勿用默认 now=new Date()，否则每渲染新引用会炸更新环） */
  const nowTs = now?.getTime();
  const [wallNow, setWallNow] = React.useState(() => (nowTs != null ? new Date(nowTs) : new Date()));
  React.useEffect(() => {
    if (nowTs == null) return;
    setWallNow(new Date(nowTs));
  }, [nowTs]);
  React.useEffect(() => {
    const ms = zoomMode === 'minimal' ? 1000 : 30_000;
    const id = setInterval(() => setWallNow(new Date()), ms);
    return () => clearInterval(id);
  }, [zoomMode]);
  const axisNowMins = React.useMemo(
    () =>
      wallClockToAxisMinutes(
        wallNow,
        logicalTodayYmd,
        dayBoundary,
        getLogicalLocalYmd,
        formatLocalYmdFromDate,
      ),
    [wallNow, logicalTodayYmd, dayBoundary],
  );
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  /** 长按/详情预选入格：切到时间线日视图（今日） */
  React.useEffect(() => {
    if (!pendingPlace) return;
    goZoom('day');
    setPeriodIndex(0);
  }, [pendingPlace, goZoom]);

  /** 顶部日历点选：打开该日课表 */
  React.useEffect(() => {
    if (!jumpToYmd) return;
    setPeriodIndex(dayOffsetFromToday(jumpToYmd, logicalTodayYmd));
    goZoom('day');
    onJumpToYmdConsumed?.();
  }, [jumpToYmd, goZoom, onJumpToYmdConsumed, logicalTodayYmd]);

  const onViewYmdChangeRef = React.useRef(onViewYmdChange);
  onViewYmdChangeRef.current = onViewYmdChange;
  React.useEffect(() => {
    onViewYmdChangeRef.current?.(centerYmd);
  }, [centerYmd]);

  const loadDaysKey = loadDayYmds.join(',');

  const reload = React.useCallback(
    async (days: string[], opts?: { silent?: boolean; hydrateRemote?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      const generation = ++reloadGenerationRef.current;
      try {
        const [data, habits, checkInsMaps, boundary] = await Promise.all([
          loadScheduleForDayWindow(days, logicalTodayYmd, {
            hydrateRemote: opts?.hydrateRemote ?? !opts?.silent,
          }),
          getHabits().catch(() => []),
          // 读失败时保留上一份打卡 Map，避免指派后并发 reload 把已完成习惯刷回未完成
          getAllHabitCheckInsMaps().catch((err) => {
            console.warn('[WeeklyFrogSchedule] check-ins load failed, keep previous', err);
            return checkInsMapsRef.current;
          }),
          loadTasksDayBoundary(),
        ]);
        // 过期请求直接丢弃，避免后返回的旧结果盖掉新指派/新打卡
        if (generation !== reloadGenerationRef.current) return;
        checkInsMapsRef.current = checkInsMaps;
        setDayBoundary(boundary);
        setView(data);
        setVirtualHabits(
          buildVirtualHabitPlacementsForDays({
            habits,
            dayYmds: days,
            logicalTodayYmd,
            axis: data.axis,
            dayBoundary: boundary,
            checkInsByHabit: checkInsMaps,
          }),
        );
        const lookup = subjectsRef.current;
        const virtualTodos = buildVirtualTaskPlacementsForDays({
          tasks: lookup.tasks,
          dayYmds: days,
          logicalTodayYmd,
          axis: data.axis,
          dayBoundary: boundary,
          placements: data.placements,
        });
        const assignedFrogs = buildAssignedFrogVirtualPlacementsForDays({
          tasks: lookup.tasks,
          projects: lookup.projects,
          dayYmds: days,
          logicalTodayYmd,
          axis: data.axis,
          placements: data.placements,
        });
        const abandonedFrogs = buildAbandonedFrogVirtualPlacementsForDays({
          tasks: lookup.tasks,
          projects: lookup.projects,
          dayYmds: days,
          logicalTodayYmd,
          axis: data.axis,
          placements: data.placements,
        });
        const overdueFrogs = buildOverdueFrogCarryPlacementsForToday({
          tasks: lookup.tasks,
          projects: lookup.projects,
          logicalTodayYmd,
          axis: data.axis,
          placements: data.placements,
        });
        setVirtualTasks(
          dedupeVirtualTaskPlacements([
            ...virtualTodos,
            ...assignedFrogs,
            ...abandonedFrogs,
            ...overdueFrogs,
          ]),
        );
      } catch (err) {
        if (generation !== reloadGenerationRef.current) return;
        console.warn('[WeeklyFrogSchedule] load failed', err);
        if (!opts?.silent) toast.error(toUserMessage(err, '无法加载日程表'));
      } finally {
        if (!opts?.silent && generation === reloadGenerationRef.current) {
          setLoading(false);
        }
      }
    },
    [logicalTodayYmd],
  );

  const loadDayYmdsRef = React.useRef(loadDayYmds);
  loadDayYmdsRef.current = loadDayYmds;

  React.useEffect(() => {
    void reload(loadDayYmds);
  }, [loadDaysKey, reload, loadDayYmds]);

  // 任务列表变更（完成/编辑）时重算虚拟待办，不必整表 reload
  React.useEffect(() => {
    if (!view) return;
    let cancelled = false;
    void loadTasksDayBoundary().then((boundary) => {
      if (cancelled) return;
      const virtualTodos = buildVirtualTaskPlacementsForDays({
        tasks: subjects.tasks,
        dayYmds: loadDayYmdsRef.current,
        logicalTodayYmd,
        axis: view.axis,
        dayBoundary: boundary,
        placements: view.placements,
      });
      const assignedFrogs = buildAssignedFrogVirtualPlacementsForDays({
        tasks: subjects.tasks,
        projects: subjects.projects,
        dayYmds: loadDayYmdsRef.current,
        logicalTodayYmd,
        axis: view.axis,
        placements: view.placements,
      });
      const abandonedFrogs = buildAbandonedFrogVirtualPlacementsForDays({
        tasks: subjects.tasks,
        projects: subjects.projects,
        dayYmds: loadDayYmdsRef.current,
        logicalTodayYmd,
        axis: view.axis,
        placements: view.placements,
      });
      const overdueFrogs = buildOverdueFrogCarryPlacementsForToday({
        tasks: subjects.tasks,
        projects: subjects.projects,
        logicalTodayYmd,
        axis: view.axis,
        placements: view.placements,
      });
      setVirtualTasks(
        dedupeVirtualTaskPlacements([
          ...virtualTodos,
          ...assignedFrogs,
          ...abandonedFrogs,
          ...overdueFrogs,
        ]),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [subjects.tasks, subjects.projects, view, logicalTodayYmd]);

  // 任意本地课表变更（含设置弹窗改轴 / 开关切换）立即静默重载
  React.useEffect(() => {
    return subscribeFrogScheduleChanged(() => {
      void loadScheduleTimelineWriteEnabled().then(setTimelineWrite);
      void reload(loadDayYmdsRef.current, { silent: true });
    });
  }, [reload]);

  // 他端（桌面）改占用 / 指派 extra 后，带远端合并的静默刷新
  React.useEffect(() => {
    return subscribeSyncDirty((tables, needFullSync) => {
      if (
        !(
          needFullSync ||
          tables.some(
            (t) =>
              t === 'schedule_placements' ||
              t === 'schedule_week_axis_snapshot' ||
              t === 'tasks' ||
              t === 'projects' ||
              t === 'habits' ||
              t === 'habit_check_ins' ||
              t === 'frog_completion_events',
          )
        )
      ) {
        return;
      }
      // 放弃/会话态在 tasks|projects.extra_data：仅 reload placements 不够，
      // 通知父级重读 subjects，否则周日程仍按旧 abandoned 展示。
      if (
        needFullSync ||
        tables.some(
          (t) => t === 'tasks' || t === 'projects' || t === 'frog_completion_events',
        )
      ) {
        onChanged?.();
      }
      void reload(loadDayYmdsRef.current, { silent: true, hydrateRemote: false });
    });
  }, [onChanged, reload]);

  React.useEffect(() => {
    // 逻辑日跨天时回到「今天居中」
    setPeriodIndex(0);
  }, [logicalTodayYmd]);

  /** 当前选中日的时间线事件（切日由上方周条/日历驱动，不在此横滑翻日） */
  const timelineDay = React.useMemo(() => {
    if (!view) return null;
    const ymd = centerYmd;
    const events = buildTimelineEventsForDay({
      dayYmd: ymd,
      axis: view.axis,
      placements: view.placements,
      virtualHabits: virtualHabitsResolved,
      virtualTasks,
      resolvePlacement: resolveTimelineDisplay,
    });
    return { ymd, events };
  }, [
    view,
    virtualHabitsResolved,
    virtualTasks,
    resolveTimelineDisplay,
    centerYmd,
  ]);
  const axisKey = view
    ? `${view.axis.startMinutes}-${view.axis.endMinutes}-${view.axis.slotHours}-${JSON.stringify(view.axis.breaks ?? [])}`
    : 'none';

  const colWidth = gridWidth > 0 ? gridWidth : 100;
  const pageWidth = gridWidth > 0 ? gridWidth : 300;

  const onGridLayout = React.useCallback((e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 0 && w !== gridWidth) setGridWidth(w);
  }, [gridWidth]);

  /** 入格成功后立刻改 subjectsRef，避免 reload 时父级 setState 尚未提交导致虚拟块漏建 */
  const patchSubjectsRefAssign = React.useCallback(
    (detail: ScheduleChangedDetail | ScheduleChangedDetail[]) => {
      const list = Array.isArray(detail) ? detail : [detail];
      let next = subjectsRef.current;
      for (const item of list) {
        const applyExtra = (extra: string | null) =>
          item.action === 'assign'
            ? mergeFrogAssignedOn(extra, item.assignYmd)
            : removeFrogAssignedOn(extra, item.assignYmd);
        if (item.kind === 'project') {
          next = {
            ...next,
            projects: next.projects.map((p) =>
              p.id === item.id ? { ...p, extra_data: applyExtra(p.extra_data) } : p,
            ),
          };
        } else {
          next = {
            ...next,
            tasks: next.tasks.map((t) =>
              t.id === item.id ? { ...t, extra_data: applyExtra(t.extra_data) } : t,
            ),
          };
        }
      }
      subjectsRef.current = next;
    },
    [],
  );

  const orphanedPlacements = React.useMemo(() => {
    if (!view) return [] as SchedulePlacementRow[];
    // 仅真实未入格（改轴 orphaned / 无格）。勿再用 subjects 指派态把刚入格项打进未入格池。
    return view.placements.filter((p) => p.orphaned || p.startSlotIndex == null);
  }, [view]);

  /** sc-head cnt：「N/M 只已入格」 */
  const frogPlaceStats = React.useMemo(() => {
    if (!view) return { inGrid: 0, total: 0 };
    const map = new Map<string, boolean>();
    for (const p of view.placements) {
      const k = `${p.subjectKind}:${p.subjectId}`;
      const inGrid = !p.orphaned && p.startSlotIndex != null;
      const prev = map.get(k);
      if (prev == null) map.set(k, inGrid);
      else if (inGrid) map.set(k, true);
    }
    // 无真实占用的虚拟入格（独立待办重复日 / 当日已指派全天块）也计入「已入格」
    for (const t of virtualTasks) {
      if (t.assignYmd !== centerYmd) continue;
      const k = `${t.carrySubjectKind === 'project' ? 'project' : 'task'}:${t.taskId}`;
      if (!map.has(k)) map.set(k, true);
    }
    let inGrid = 0;
    for (const v of map.values()) if (v) inGrid += 1;
    return { inGrid, total: map.size };
  }, [view, virtualTasks, centerYmd]);

  /** 当前查看日：各优先级已指派 / 剩余（2/3/4/5 上限） */
  const dailyAssignQuota = React.useMemo((): DailyAssignQuotaBucketStat[] => {
    const items: { priority: number; extraData: string | null }[] = [];
    for (const t of subjects.tasks) {
      items.push({ priority: t.priority ?? 0, extraData: t.extra_data });
    }
    for (const p of subjects.projects) {
      items.push({ priority: p.priority ?? 0, extraData: p.extra_data });
    }
    return summarizeDailyAssignQuota(items, centerYmd);
  }, [subjects, centerYmd]);

  const quotaDetailStat = React.useMemo(
    () =>
      quotaDetailBucket == null
        ? null
        : dailyAssignQuota.find((q) => q.bucket === quotaDetailBucket) ?? null,
    [quotaDetailBucket, dailyAssignQuota],
  );

  const quotaDetailItems = React.useMemo((): DailyAssignedSubject[] => {
    if (quotaDetailBucket == null) return [];
    const listed = listAssignedSubjectsForBucket({
      assignYmd: centerYmd,
      bucket: quotaDetailBucket,
      tasks: subjects.tasks,
      projects: subjects.projects,
    });
    // 完成态与课表青蛙会话一致（指派日 session）
    return listed.map((item) => {
      const status = (item.kind === 'project'
        ? subjects.projects.find((p) => p.id === item.id)?.status ?? null
        : subjects.tasks.find((t) => t.id === item.id)?.status ?? null) as string | null;
      const statusForDone =
        status === 'completed' ||
        status === 'archived' ||
        status === 'done' ||
        status === 'cancelled'
          ? 'done'
          : status === 'doing' || status === 'blocked' || status === 'shelved'
            ? status
            : 'todo';
      return {
        ...item,
        done: isFrogDoneForToday(item.extraData, statusForDone, centerYmd),
      };
    });
  }, [quotaDetailBucket, centerYmd, subjects]);

  const openPlace = (
    assignYmd: string,
    startSlotIndex: number,
    opts?: {
      preferAllDay?: boolean;
      rematerializePlacementId?: string;
      rematerializePreselected?: SchedulePlacePreselected;
    },
  ) => {
    if (!dayEditable(assignYmd, logicalTodayYmd) || !view) return;
    const weekStartYmd = getWeekStartMondayYmd(assignYmd);
    const weekday = weekdayFromYmd(assignYmd);
    const slot = opts?.preferAllDay ? 0 : startSlotIndex;
    setPlaceTarget({
      weekStartYmd,
      weekday,
      startSlotIndex: slot,
      assignYmd,
      maxSpan: maxSpanFromSlot(view.axis, slot),
      preferAllDay: opts?.preferAllDay,
      rematerializePlacementId: opts?.rematerializePlacementId,
      rematerializePreselected: opts?.rematerializePreselected,
    });
  };

  /**
   * 阶段 L 已无「空格」可点：预选后自动打开入格 Sheet（选时段）。
   * 关闭 Sheet 不取消预选；可点横幅或「添加安排」再开。
   */
  const autoOpenedPendingKeyRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!view) return;
    const key = reassignPending
      ? `reassign:${reassignPending.placement.id}`
      : pendingPlace
        ? `place:${pendingPlace.kind}:${pendingPlace.id}`
        : null;
    if (!key) {
      autoOpenedPendingKeyRef.current = null;
      return;
    }
    if (autoOpenedPendingKeyRef.current === key) return;
    if (placeTarget) return;
    autoOpenedPendingKeyRef.current = key;
    const ymd = centerYmdForPeriod(logicalTodayYmd, 0);
    if (reassignPending) {
      openPlace(ymd, 0, {
        rematerializePlacementId: reassignPending.placement.id,
        rematerializePreselected: {
          kind: reassignPending.subject.kind,
          id: reassignPending.subject.id,
          title: reassignPending.subject.title,
          priority: reassignPending.subject.priority,
          dueDate: reassignPending.subject.dueDate,
          acceptanceCriteria: reassignPending.subject.acceptanceCriteria,
          projectName: reassignPending.subject.projectName,
        },
      });
      return;
    }
    openPlace(ymd, 0);
    // openPlace / placeTarget 有意不入 deps：只在预选身份变化时自动弹一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPlace, reassignPending, view, logicalTodayYmd]);

  const finishPlaceSuccessUi = (assignYmd: string, successMessage: string) => {
    setPlaceTarget(null);
    setReassignPending(null);
    onClearPendingPlace?.();
    autoOpenedPendingKeyRef.current = null;
    toast.success(successMessage);
    setPeriodIndex(dayOffsetFromToday(assignYmd, logicalTodayYmd));
  };

  const handlePlaceConfirm = async (results: SchedulePlaceResult[]) => {
    if (!placeTarget || !view || results.length === 0) return;
    const target = placeTarget;
    const first = results[0]!;
    const assignYmd =
      first.assignYmd && isEditableScheduleDay(first.assignYmd, logicalTodayYmd)
        ? first.assignYmd
        : target.assignYmd;
    const weekStartYmd = getWeekStartMondayYmd(assignYmd);
    const weekday = weekdayFromYmd(assignYmd);
    const useMinutePath = timelineWrite;
    const daySlots = getSlotCount(view.axis);
    const successLabel =
      results.length > 1
        ? `已入格 ${results.length} 项`
        : first.title.trim()
          ? `已入格「${first.title.trim()}」`
          : '已入格';
    try {
      if (target.rematerializePlacementId) {
        const result = first;
        const startSlotIndex = result.allDay
          ? 0
          : target.startSlotIndex + (result.startSlotOffset ?? 0);
        const spanSlots = result.allDay ? Math.max(1, daySlots) : result.spanSlots;
        const rematerializeId = target.rematerializePlacementId;
        const row = useMinutePath
          ? await rematerializeOrphanedPlacementAtMinutes({
              placementId: rematerializeId,
              assignYmd,
              startMinutes: result.startMinutes ?? 0,
              endMinutes: result.endMinutes ?? 0,
              allDay: result.allDay,
              logicalTodayYmd,
            })
          : await rematerializeOrphanedPlacement({
              placementId: rematerializeId,
              assignYmd,
              startSlotIndex,
              spanSlots,
              logicalTodayYmd,
            });
        // 跨日且保留旧日时会新建占用（id 变化）；同日/过去日迁移则沿用原 id
        const keptAsAdd = row.id !== rematerializeId;
        finishPlaceSuccessUi(
          assignYmd,
          keptAsAdd ? successLabel : successLabel.replace(/^已入格/, '已改派'),
        );
        // 先回写指派态再 reload，避免 subjects 滞后时虚拟块漏建
        if (keptAsAdd) {
          const detail: ScheduleChangedDetail = {
            kind: row.subjectKind,
            id: row.subjectId,
            assignYmd,
            action: 'assign',
          };
          patchSubjectsRefAssign(detail);
          onChanged?.(detail);
        } else {
          onChanged?.();
        }
        await reload([assignYmd], { silent: true });
        return;
      }

      const placedRows: SchedulePlacementRow[] = [];
      for (const result of results) {
        const startSlotIndex = result.allDay
          ? 0
          : target.startSlotIndex + (result.startSlotOffset ?? 0);
        const spanSlots = result.allDay ? Math.max(1, daySlots) : result.spanSlots;
        const row = useMinutePath
          ? await placeFrogOnScheduleAt({
              weekStartYmd,
              weekday,
              startMinutes: result.startMinutes ?? 0,
              endMinutes: result.endMinutes ?? 0,
              allDay: result.allDay,
              subjectKind: result.kind,
              subjectId: result.id,
              logicalTodayYmd,
            })
          : await placeFrogOnSchedule({
              weekStartYmd,
              weekday,
              startSlotIndex,
              spanSlots,
              subjectKind: result.kind,
              subjectId: result.id,
              logicalTodayYmd,
            });
        placedRows.push(row);
      }
      if (placedRows.length > 0) {
        setView((prev) => {
          if (!prev) return prev;
          const byId = new Map(prev.placements.map((p) => [p.id, p]));
          for (const row of placedRows) byId.set(row.id, row);
          const placements = [...byId.values()];
          return {
            ...prev,
            placements,
            orphanedCount: placements.filter((p) => p.orphaned || p.startSlotIndex == null).length,
          };
        });
      }
      // 先清预选横幅与成功提示，再静默刷新；避免云端慢/失败时横幅残留且无反馈
      finishPlaceSuccessUi(assignYmd, successLabel);
      const assignDetails: ScheduleChangedDetail[] = results.map((result) => ({
        kind: result.kind,
        id: result.id,
        assignYmd,
        action: 'assign' as const,
      }));
      // 先回写指派态再 reload，避免 subjects 滞后时「已入格却日程空白」
      patchSubjectsRefAssign(assignDetails);
      onChanged?.(assignDetails);
      await reload([assignYmd], { silent: true });
    } catch (err) {
      toast.error(
        toUserMessage(
          err,
          results.length > 1 ? '批量入格失败，请稍后重试' : '入格失败，请稍后重试',
        ),
      );
      // 真正失败时抛出让 Sheet 保持打开，便于改时段重试
      throw err;
    }
  };

  const startReassignTime = (placement: SchedulePlacementRow, subject: ScheduleSubjectInfo) => {
    // 先关详情 / 孤儿列表 Modal，再延后开入格 Sheet（Modal→Modal 需更长空窗）
    setDetail(null);
    setOrphanListOpen(false);
    setPlaceTarget(null);
    // 允许同一占用再次改派时强制重开 Sheet（否则 autoOpened key 会短路）
    autoOpenedPendingKeyRef.current = null;
    runAfterUiSettles(() => {
      goZoom('day');
      const assignYmd = ymdForWeekday(placement.weekStartYmd, placement.weekday);
      setPeriodIndex(dayOffsetFromToday(assignYmd, logicalTodayYmd));
      setReassignPending({ placement, subject });
    }, MODAL_HANDOFF_MS);
  };

  const openVirtualHabitDetail = React.useCallback((habit: VirtualHabitPlacement) => {
    const abandoned =
      !!habit.abandoned || isHabitSkippedOn(habit.extraData, habit.assignYmd);
    setOrphanListOpen(false);
    setDetail({
      surface: 'habit',
      placement: null,
      habitId: habit.habitId,
      subject: {
        kind: 'task',
        id: habit.habitId,
        title: habit.name,
        priority: 0,
        dueDate: null,
        acceptanceCriteria: '',
        projectName: null,
        extraData: habit.extraData,
        status: habit.done || abandoned ? 'done' : 'todo',
        done: habit.done || abandoned,
        abandoned,
        deletedSnapshot: false,
      },
      virtualSlot: {
        assignYmd: habit.assignYmd,
        startSlotIndex: habit.startSlotIndex,
        spanSlots: habit.spanSlots,
        hour: habit.hour,
        minute: habit.minute,
      },
    });
  }, []);

  const openVirtualTaskDetail = React.useCallback(
    (task: VirtualTaskPlacement) => {
      const kind = task.carrySubjectKind ?? 'task';
      const subject = resolveSubject(kind, task.taskId, subjects, task.assignYmd);
      if (!subject) return;
      const abandoned = !!task.abandoned || !!subject.abandoned;
      setOrphanListOpen(false);
      setDetail({
        surface: task.carrySubjectKind ? 'frog' : 'todo',
        placement: null,
        subject: {
          ...subject,
          // 虚拟块完成态以当日实例为准
          done: task.done || abandoned,
          abandoned,
          status: task.done || abandoned ? 'done' : subject.status,
          extraData: task.extraData ?? subject.extraData,
        },
        virtualSlot: {
          assignYmd: task.assignYmd,
          startSlotIndex: task.startSlotIndex,
          spanSlots: task.spanSlots,
          hour: task.hour,
          minute: task.minute,
        },
      });
    },
    [subjects],
  );

  const tapVirtualHabit = React.useCallback(
    (habit: VirtualHabitPlacement) => {
      // 统一打开详情 sheet（含「习惯详情」入口）；子习惯打卡仍从 sheet 完成按钮进入清单
      openVirtualHabitDetail(habit);
    },
    [openVirtualHabitDetail],
  );

  const tapVirtualTask = React.useCallback(
    (task: VirtualTaskPlacement) => {
      openVirtualTaskDetail(task);
    },
    [openVirtualTaskDetail],
  );

  const openDetail = React.useCallback(
    (p: SchedulePlacementRow) => {
      const assignYmd = ymdForWeekday(p.weekStartYmd, p.weekday);
      const subject = resolveSubject(p.subjectKind, p.subjectId, subjects, assignYmd);
      if (!subject) return;
      const surface: ScheduleDetailSurface =
        blockKindForPlacement(p, subjects) === 'todo' ? 'todo' : 'frog';
      setOrphanListOpen(false);
      setDetail({ surface, placement: p, subject, virtualSlot: null });
    },
    [subjects],
  );

  /** 阶段 F：点时间线事件 → 复用现有详情 / 习惯打卡 / 待办详情 */
  const handleTimelineEventPress = React.useCallback(
    (event: TimelineEvent) => {
      const src = event.source;
      if (src.type === 'placement') {
        openDetail(src.placement);
        return;
      }
      if (src.type === 'habit') {
        tapVirtualHabit(src.habit);
        return;
      }
      tapVirtualTask(src.task);
    },
    [openDetail, tapVirtualHabit, tapVirtualTask],
  );

  const todayCompactItems = React.useMemo(
    () =>
      buildTodayCompactItems({
        view,
        logicalTodayYmd,
        subjects,
        virtualHabitsResolved,
        virtualTasks,
        tagWeightBySubjectId,
      }),
    [view, logicalTodayYmd, subjects, virtualHabitsResolved, virtualTasks, tagWeightBySubjectId],
  );

  const minimalFocus = React.useMemo(
    () => buildMinimalFocus({ todayCompactItems, axisNowMins, view }),
    [todayCompactItems, axisNowMins, view],
  );

  // 从时间线折回最简时归位今天（避免跳转过程中被清掉）
  React.useEffect(() => {
    if (wasDayRef.current && !isDay) {
      setPeriodIndex(0);
    }
    wasDayRef.current = isDay;
  }, [isDay]);


  const cancelOrphanAssign = React.useCallback(
    (placementId: string, subjectKind: SchedulePlacementRow['subjectKind'], subjectId: string, dayYmd: string, title: string) => {
      setOrphanListOpen(false);
      runAfterUiSettles(() => {
        Alert.alert(
          '取消指派',
          `确定取消「${title}」在 ${dayYmd} 的指派吗？`,
          [
            { text: '保留', style: 'cancel' },
            {
              text: '取消指派',
              style: 'destructive',
              onPress: () => {
                void (async () => {
                  try {
                    await cancelAssignForPlacementDay(placementId, logicalTodayYmd);
                    await reload(loadDayYmds, { silent: true });
                    onChanged?.({
                      kind: subjectKind,
                      id: subjectId,
                      assignYmd: dayYmd,
                      action: 'unassign',
                    });
                  } catch (err) {
                    toast.error(toUserMessage(err, '取消失败，请稍后重试'));
                  }
                })();
              },
            },
          ],
        );
      });
    },
    [logicalTodayYmd, reload, loadDayYmds, onChanged],
  );

  const handleDetailToggleDone = React.useCallback(() => {
    if (!detail) return;
    const snapshot = detail;
    setDetail(null);
    runAfterUiSettles(() => {
      if (snapshot.surface === 'habit' && snapshot.habitId) {
        if (snapshot.subject.abandoned) return;
        if (snapshot.subject.done) onHabitUndo?.(snapshot.habitId);
        else onHabitCheckIn?.(snapshot.habitId);
        return;
      }
      if (!onToggleDone) return;
      if (snapshot.subject.abandoned) return;
      const assignYmd =
        snapshot.virtualSlot?.assignYmd ??
        (snapshot.placement
          ? ymdForWeekday(snapshot.placement.weekStartYmd, snapshot.placement.weekday)
          : logicalTodayYmd);
      onToggleDone({
        kind: snapshot.placement?.subjectKind ?? snapshot.subject.kind,
        id: snapshot.placement?.subjectId ?? snapshot.subject.id,
        assignYmd,
      });
    });
  }, [detail, onHabitUndo, onHabitCheckIn, onToggleDone, logicalTodayYmd]);

  const handleDetailAbandonToday = React.useCallback(() => {
    if (!detail) return;
    if (!onAbandonToday && !onHabitAbandonToday) return;
    const snapshot = detail;
    setDetail(null);
    runAfterUiSettles(() => {
      const assignYmd =
        snapshot.virtualSlot?.assignYmd ??
        (snapshot.placement
          ? ymdForWeekday(snapshot.placement.weekStartYmd, snapshot.placement.weekday)
          : logicalTodayYmd);
      if (snapshot.surface === 'habit' && snapshot.habitId) {
        onHabitAbandonToday?.(snapshot.habitId, assignYmd);
        return;
      }
      onAbandonToday?.({
        kind: snapshot.placement?.subjectKind ?? snapshot.subject.kind,
        id: snapshot.placement?.subjectId ?? snapshot.subject.id,
        assignYmd,
      });
    });
  }, [detail, onAbandonToday, onHabitAbandonToday, logicalTodayYmd]);

  const handleDetailUnabandonToday = React.useCallback(() => {
    if (!detail) return;
    if (!onUnabandonToday && !onHabitUnabandonToday) return;
    const snapshot = detail;
    setDetail(null);
    runAfterUiSettles(() => {
      const assignYmd =
        snapshot.virtualSlot?.assignYmd ??
        (snapshot.placement
          ? ymdForWeekday(snapshot.placement.weekStartYmd, snapshot.placement.weekday)
          : logicalTodayYmd);
      if (snapshot.surface === 'habit' && snapshot.habitId) {
        onHabitUnabandonToday?.(snapshot.habitId, assignYmd);
        return;
      }
      onUnabandonToday?.({
        kind: snapshot.placement?.subjectKind ?? snapshot.subject.kind,
        id: snapshot.placement?.subjectId ?? snapshot.subject.id,
        assignYmd,
      });
    });
  }, [detail, onUnabandonToday, onHabitUnabandonToday, logicalTodayYmd]);

  const handleDetailRemoveSegment = React.useCallback(() => {
    if (!detail?.placement) return;
    const placementId = detail.placement.id;
    setDetail(null);
    runAfterUiSettles(() => {
      void (async () => {
        try {
          await removePlacementSegment(placementId, logicalTodayYmd);
          await reload(loadDayYmds, { silent: true });
          onChanged?.();
        } catch (err) {
          toast.error(toUserMessage(err, '移除失败，请稍后重试'));
        }
      })();
    });
  }, [detail, logicalTodayYmd, reload, loadDayYmds, onChanged]);

  const handleDetailCancelAssign = React.useCallback(() => {
    if (!detail?.placement) return;
    const p = detail.placement;
    const assignYmd = ymdForWeekday(p.weekStartYmd, p.weekday);
    setDetail(null);
    runAfterUiSettles(() => {
      void (async () => {
        try {
          await cancelAssignForPlacementDay(p.id, logicalTodayYmd);
          await reload(loadDayYmds, { silent: true });
          onChanged?.({
            kind: p.subjectKind,
            id: p.subjectId,
            assignYmd,
            action: 'unassign',
          });
        } catch (err) {
          toast.error(toUserMessage(err, '取消失败，请稍后重试'));
        }
      })();
    });
  }, [detail, logicalTodayYmd, reload, loadDayYmds, onChanged]);

  const handleDetailEdit = React.useCallback(() => {
    if (!detail) return;
    if (detail.surface === 'habit') {
      if (!detail.habitId || !onOpenHabit) return;
      const id = detail.habitId;
      setDetail(null);
      onOpenHabit(id);
      return;
    }
    const kind = detail.placement?.subjectKind ?? detail.subject.kind;
    const id = detail.placement?.subjectId ?? detail.subject.id;
    setDetail(null);
    onOpenSubject?.(kind, id);
  }, [detail, onOpenHabit, onOpenSubject]);


  return {
    theme,
    isDark,
    shadows,
    tf,
    foldFonts,
    atmosphereActive,
    primary,
    outline,
    surfaceLow,
    gridLineSoft,
    todayWash,
    scheduleShellBg,
    scheduleShellBorder,
    timelineWrite,
    periodIndex,
    setPeriodIndex,
    centerYmd,
    view,
    loading,
    gridWidth,
    timelineHeightExpanded,
    setTimelineHeightExpanded,
    placeTarget,
    setPlaceTarget,
    orphanListOpen,
    setOrphanListOpen,
    quotaDetailBucket,
    setQuotaDetailBucket,
    reassignPending,
    setReassignPending,
    detail,
    setDetail,
    settingsOpen,
    setSettingsOpen,
    zoomMode,
    isDay,
    isMinimal,
    bodyOpacity,
    bodyScale,
    bodyTranslateY,
    bodyTranslateX,
    goZoom,
    axisNowMins,
    timelineDay,
    axisKey,
    colWidth,
    pageWidth,
    onGridLayout,
    orphanedPlacements,
    frogPlaceStats,
    dailyAssignQuota,
    quotaDetailStat,
    quotaDetailItems,
    minimalFocus,
    todayCompactItems,
    openPlace,
    handlePlaceConfirm,
    startReassignTime,
    tapVirtualHabit,
    tapVirtualTask,
    openDetail,
    handleTimelineEventPress,
    reload,
    loadDayYmds,
    logicalTodayYmd,
    sectionCardStyle,
    lockedProjectIds,
    subjects,
    pendingPlace,
    onClearPendingPlace,
    onChanged,
    onOpenSubject,
    onOpenHabit,
    onToggleDone,
    onAbandonToday,
    onUnabandonToday,
    onHabitAbandonToday,
    onHabitUnabandonToday,
    onHabitCheckIn,
    onHabitUndo,
    cancelOrphanAssign,
    handleDetailRemoveSegment,
    handleDetailCancelAssign,
    handleDetailToggleDone,
    handleDetailAbandonToday,
    handleDetailUnabandonToday,
    handleDetailEdit,
  };
}

export type WeeklyFrogScheduleModel = ReturnType<typeof useWeeklyFrogSchedule>;
