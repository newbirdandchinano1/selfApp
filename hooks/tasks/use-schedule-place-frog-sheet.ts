/**
 * 入格 Sheet：候选加载 / 配额 / 提交校验。
 * SchedulePlaceFrogSheet 壳只渲染。
 */
import {
  FOLD_MOTION_EASE,
  FOLD_MOTION_SPRING,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { fetchFrogCandidates } from '@/hooks/bridges/frog-candidates-api';
import {
  getProjectTaskTreeMap,
  type TaskTreeNode,
} from '@/hooks/bridges/repositories/tasks/task';
import { breakIntersectingInterval } from '@/hooks/bridges/schedule/axis';
import { formatEventDuration } from '@/hooks/bridges/schedule/timeline/layout';
import { semanticBucketsForAxis } from '@/hooks/bridges/schedule/timeline/labels';
import { addDaysToYmd, formatYmd } from '@/lib/date';
import { isEditableScheduleDay } from '@/hooks/bridges/schedule/week';
import React from 'react';
import { Animated, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import { toast } from '@/lib/app-feedback';
import {
  assertCanAssignSubjectOnDay,
  canAssignPriorityOnDay,
  dailyAssignBucketFromPriority,
  loadDailyAssignQuotaStats,
  type DailyAssignQuotaBucketStat,
} from '@/hooks/bridges/schedule/daily-assign-quota';
import {
  buildProjectPlaceGroups,
  candidateKey,
  formatAssignDayChip,
  formatAssignTitle,
  isLockedByProjects,
  sortCandidates,
  toDisplayCandidate,
  treeContainsQuery,
  ymdToPickerDate,
} from '@/hooks/tasks/schedule-place-frog-sheet-helpers';
import type {
  DisplayCandidate,
  ProjectPlaceGroup,
  SchedulePlaceFrogSheetProps,
  SchedulePlaceResult,
  SegKey,
} from '@/components/tasks/schedule-place-frog-sheet/types';

export function useSchedulePlaceFrogSheet({
  visible,
  onClose,
  assignYmd,
  maxSpan,
  daySlotCount,
  initialAllDay = false,
  lockedProjectIds,
  preselected,
  minuteMode = false,
  axis,
  defaultStartMinutes,
  defaultEndMinutes,
  onAssignYmdChange,
  onConfirm,
}: SchedulePlaceFrogSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { tf, isDark, fonts } = useTaskFoldTheme();
  const { animate } = useFoldMotionGate();

  const fullDaySlots = Math.max(1, daySlotCount ?? maxSpan);
  const canAssignAllDay = fullDaySlots >= 1;

  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [eligible, setEligible] = React.useState<DisplayCandidate[]>([]);
  const [blocked, setBlocked] = React.useState<DisplayCandidate[]>([]);
  const [taskTreeMap, setTaskTreeMap] = React.useState<Record<string, TaskTreeNode[]>>({});
  const [collapsedProjectIds, setCollapsedProjectIds] = React.useState<Record<string, boolean>>({});
  const [collapsedTaskIds, setCollapsedTaskIds] = React.useState<Record<string, boolean>>({});
  /** 进入时段步后的已选主体（1+）；null 表示仍在列表步 */
  const [pickedItems, setPickedItems] = React.useState<DisplayCandidate[] | null>(null);
  /** 列表步多选：勾选池（尚未点「下一步」） */
  const [batchMode, setBatchMode] = React.useState(false);
  const [selectedByKey, setSelectedByKey] = React.useState<Map<string, DisplayCandidate>>(
    () => new Map(),
  );
  const [quotaStats, setQuotaStats] = React.useState<DailyAssignQuotaBucketStat[]>([]);
  const [span, setSpan] = React.useState(1);
  const [allDay, setAllDay] = React.useState(!!initialAllDay);
  const [selectedYmd, setSelectedYmd] = React.useState(assignYmd);
  const [logicalToday, setLogicalToday] = React.useState(assignYmd);
  const [datePickerOpen, setDatePickerOpen] = React.useState(false);
  const [datePickerDraft, setDatePickerDraft] = React.useState(() =>
    ymdToPickerDate(assignYmd, assignYmd),
  );
  const [tagColorByName, setTagColorByName] = React.useState<Map<string, string>>(() => new Map());
  const [seg, setSeg] = React.useState<SegKey>('recommend');
  const [query, setQuery] = React.useState('');
  const [onlyEligible, setOnlyEligible] = React.useState(false);
  const [blockedOpen, setBlockedOpen] = React.useState(false);
  const onAssignYmdChangeRef = React.useRef(onAssignYmdChange);
  onAssignYmdChangeRef.current = onAssignYmdChange;

  const axisStart = axis?.startMinutes ?? 8 * 60;
  const axisEnd = axis?.endMinutes ?? 22 * 60;
  const slotSpanMins = Math.max(30, Math.round((axis?.slotHours ?? 2) * 60));
  const [startM, setStartM] = React.useState(axisStart);
  const [endM, setEndM] = React.useState(Math.min(axisEnd, axisStart + slotSpanMins));

  const scrim = React.useRef(new Animated.Value(0)).current;
  const sheetY = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (!visible) {
      scrim.setValue(0);
      sheetY.setValue(1);
      return;
    }
    if (!animate) {
      scrim.setValue(1);
      sheetY.setValue(0);
      return;
    }
    scrim.setValue(0);
    sheetY.setValue(1);
    const anim = Animated.parallel([
      Animated.timing(scrim, {
        toValue: 1,
        duration: TaskFoldMotion.scrim,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(sheetY, {
        toValue: 0,
        duration: TaskFoldMotion.sheet,
        easing: FOLD_MOTION_SPRING,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [animate, visible, scrim, sheetY]);

  const applySelectedYmd = React.useCallback((nextYmd: string, opts?: { notify?: boolean }) => {
    const today = logicalToday || assignYmd;
    const clamped =
      nextYmd && isEditableScheduleDay(nextYmd, today) ? nextYmd : today;
    setSelectedYmd((prev) => (prev === clamped ? prev : clamped));
    setDatePickerOpen(false);
    if (opts?.notify !== false) onAssignYmdChangeRef.current?.(clamped);
  }, [assignYmd, logicalToday]);

  const openedSessionRef = React.useRef(false);
  React.useEffect(() => {
    if (!visible) {
      openedSessionRef.current = false;
      setDatePickerOpen(false);
      return;
    }
    // 仅在本次打开时初始化；弹窗内改日会回写 assignYmd，不能把时段/选中态冲掉
    if (openedSessionRef.current) return;
    openedSessionRef.current = true;
    setSeg('recommend');
    setQuery('');
    setOnlyEligible(false);
    setBlockedOpen(false);
    setCollapsedProjectIds({});
    setCollapsedTaskIds({});
    setTaskTreeMap({});
    setBatchMode(false);
    setSelectedByKey(new Map());
    setPickedItems(null);
    const preferAllDay = !!initialAllDay;
    setAllDay(preferAllDay);
    setSpan(preferAllDay ? fullDaySlots : 1);
    setSelectedYmd(assignYmd);
    setDatePickerDraft(ymdToPickerDate(assignYmd, assignYmd));
    setDatePickerOpen(false);

    const initStart =
      defaultStartMinutes != null
        ? Math.min(axisEnd, Math.max(axisStart, defaultStartMinutes))
        : axisStart;
    const initEndRaw = defaultEndMinutes != null ? defaultEndMinutes : initStart + slotSpanMins;
    setStartM(initStart);
    setEndM(Math.min(axisEnd, Math.max(initStart + 5, initEndRaw)));
  }, [
    visible,
    assignYmd,
    initialAllDay,
    fullDaySlots,
    defaultStartMinutes,
    defaultEndMinutes,
    axisStart,
    axisEnd,
    slotSpanMins,
  ]);

  React.useEffect(() => {
    if (!visible) return;
    setTagColorByName(new Map());
  }, [visible]);

  React.useEffect(() => {
    if (!visible) return;
    setSpan(1);
    setAllDay(false);
    if (preselected) {
      setBatchMode(false);
      setSelectedByKey(new Map());
      setPickedItems([
        toDisplayCandidate(preselected, tagColorByName, logicalToday || selectedYmd || assignYmd),
      ]);
      setEligible([]);
      setBlocked([]);
      setTaskTreeMap({});
      setLoading(false);
      // 预选路径也要拉配额，避免长按入格绕过上限
      let cancelled = false;
      void (async () => {
        try {
          const dayQuota = await loadDailyAssignQuotaStats(selectedYmd || assignYmd);
          if (!cancelled) setQuotaStats(dayQuota);
        } catch (err) {
          console.warn('[schedule-place] 预选加载日指派配额失败', err);
          if (!cancelled) setQuotaStats([]);
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    setPickedItems(null);
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const res = await fetchFrogCandidates({ assignYmd: selectedYmd || assignYmd });
        if (cancelled) return;
        const today = res.logicalToday || selectedYmd || assignYmd;
        setLogicalToday(today);
        // 若初始日早于逻辑今日，钳回今天
        if (selectedYmd && !isEditableScheduleDay(selectedYmd, today)) {
          setSelectedYmd(today);
          onAssignYmdChangeRef.current?.(today);
        }
        const locked = lockedProjectIds ?? new Set<string>();
        const canPlace: DisplayCandidate[] = [];
        const cannot: DisplayCandidate[] = [];
        let dayQuota: DailyAssignQuotaBucketStat[] = [];
        try {
          dayQuota = await loadDailyAssignQuotaStats(res.assignYmd || selectedYmd || assignYmd);
        } catch (err) {
          console.warn('[schedule-place] 加载日指派配额失败', err);
        }
        if (!cancelled) setQuotaStats(dayQuota);
        for (const it of res.items) {
          if (isLockedByProjects(it, locked)) {
            cannot.push(
              toDisplayCandidate(it, tagColorByName, today, '日程或前置锁定，暂不可入格'),
            );
            continue;
          }
          const display = toDisplayCandidate(it, tagColorByName, today);
          if (display.blockedReason) {
            cannot.push(display);
            continue;
          }
          if (!display.alreadyAssigned) {
            const gate = canAssignPriorityOnDay(dayQuota, display.priority ?? 0);
            if (!gate.ok) {
              cannot.push(toDisplayCandidate(it, tagColorByName, today, gate.message));
              continue;
            }
          }
          canPlace.push(display);
        }
        setEligible(sortCandidates(canPlace));
        setBlocked(sortCandidates(cannot));

        const projectIds = [
          ...new Set(
            [...canPlace, ...cannot]
              .map((c) =>
                c.kind === 'project' ? c.id : c.kind === 'task' && c.projectId ? c.projectId : '',
              )
              .filter(Boolean),
          ),
        ];
        if (projectIds.length === 0) {
          setTaskTreeMap({});
          return;
        }
        try {
          const trees = await getProjectTaskTreeMap(projectIds);
          if (!cancelled) setTaskTreeMap(trees);
        } catch (err) {
          console.warn('[schedule-place] 加载项目任务树失败', err);
          if (!cancelled) setTaskTreeMap({});
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // tagColorByName 变化时由下方 effect 仅重着色，避免重复请求
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, selectedYmd, lockedProjectIds, preselected]);

  React.useEffect(() => {
    if (!visible) return;
    const today = logicalToday || selectedYmd || assignYmd;
    if (preselected) {
      setPickedItems([toDisplayCandidate(preselected, tagColorByName, today)]);
      return;
    }
    setEligible((prev) =>
      sortCandidates(prev.map((c) => toDisplayCandidate(c, tagColorByName, today))),
    );
    setBlocked((prev) =>
      sortCandidates(
        prev.map((c) =>
          toDisplayCandidate(c, tagColorByName, today, c.blockedReason),
        ),
      ),
    );
  }, [visible, tagColorByName, preselected, logicalToday, selectedYmd, assignYmd]);

  const effectiveSpan = allDay ? fullDaySlots : span;
  const minuteRangeValid = React.useMemo(() => {
    if (!minuteMode) return true;
    if (allDay) return true;
    if (!(endM > startM)) return false;
    if (startM < axisStart || endM > axisEnd) return false;
    if (axis && breakIntersectingInterval(axis, startM, endM)) return false;
    return true;
  }, [minuteMode, allDay, endM, startM, axisStart, axisEnd, axis]);
  const minuteConflictLabel = React.useMemo(() => {
    if (!minuteMode || allDay) return '';
    if (!(endM > startM)) return '结束时间须晚于开始';
    if (startM < axisStart || endM > axisEnd) return '超出可排时间轴';
    if (axis) {
      const brk = breakIntersectingInterval(axis, startM, endM);
      if (brk) return `与「${brk.label?.trim() || '休息'}」重叠，请避开`;
    }
    return '';
  }, [minuteMode, allDay, endM, startM, axisStart, axisEnd, axis]);
  const minuteDurationLabel =
    minuteMode && !allDay && endM > startM ? formatEventDuration(startM, endM) : '';
  /** 可排轴上的语义时段，作快捷选择（裁剪到轴范围） */
  const quickPeriods = React.useMemo(() => {
    if (!minuteMode) return [];
    return semanticBucketsForAxis({
      startMinutes: axisStart,
      endMinutes: axisEnd,
      slotHours: axis?.slotHours ?? 2,
      breaks: axis?.breaks,
    });
  }, [minuteMode, axisStart, axisEnd, axis?.slotHours, axis?.breaks]);
  /** 从当前起点延伸的常用时长 */
  const quickDurations = React.useMemo(() => {
    if (!minuteMode) return [] as { key: string; label: string; minutes: number }[];
    const opts: { key: string; label: string; minutes: number }[] = [
      { key: '30', label: '30分', minutes: 30 },
      { key: '60', label: '1小时', minutes: 60 },
      { key: '120', label: '2小时', minutes: 120 },
    ];
    if (slotSpanMins !== 30 && slotSpanMins !== 60 && slotSpanMins !== 120) {
      opts.push({ key: 'slot', label: '一格', minutes: slotSpanMins });
    }
    return opts.filter((o) => startM + o.minutes <= axisEnd && o.minutes >= 5);
  }, [minuteMode, slotSpanMins, startM, axisEnd]);
  const pickedCount = pickedItems?.length ?? 0;
  const selectedCount = selectedByKey.size;
  const selectedKeys = React.useMemo(() => new Set(selectedByKey.keys()), [selectedByKey]);
  const batchPackError = React.useMemo(() => {
    if (!pickedItems || pickedItems.length <= 1) return '';
    if (allDay) return '';
    if (minuteMode) {
      if (!minuteRangeValid) return minuteConflictLabel || '时段无效';
      const duration = endM - startM;
      if (duration < 5) return '每段至少 5 分钟';
      for (let i = 0; i < pickedItems.length; i += 1) {
        const s = startM + i * duration;
        const e = s + duration;
        if (e > axisEnd) return `连续排 ${pickedItems.length} 项会超出可排时间轴`;
        if (axis && breakIntersectingInterval(axis, s, e)) {
          return `第 ${i + 1} 段与休息时段重叠，请缩短时长或改全天`;
        }
      }
      return '';
    }
    if (span < 1 || span > maxSpan) return '格数无效';
    if (pickedItems.length * span > maxSpan) {
      return `从当前格起最多还能连排 ${maxSpan} 格，装不下 ${pickedItems.length} × ${span} 格`;
    }
    return '';
  }, [
    pickedItems,
    allDay,
    minuteMode,
    minuteRangeValid,
    minuteConflictLabel,
    endM,
    startM,
    axisEnd,
    axis,
    span,
    maxSpan,
  ]);
  /** 预选/已选主体：当前日该优先级是否已无新名额（同日已指派不占新名额） */
  const quotaBlockMessage = React.useMemo(() => {
    if (!pickedItems?.length || quotaStats.length === 0) return null;
    const pendingByBucket = new Map<
      number,
      { count: number; label: string; remaining: number; max: number }
    >();
    for (const item of pickedItems) {
      if (item.alreadyAssigned) continue;
      const bucket = dailyAssignBucketFromPriority(item.priority ?? 0);
      const row = quotaStats.find((s) => s.bucket === bucket);
      const cur = pendingByBucket.get(bucket) ?? {
        count: 0,
        label: row?.label ?? '该优先级',
        remaining: row?.remaining ?? 0,
        max: row?.max ?? 0,
      };
      pendingByBucket.set(bucket, { ...cur, count: cur.count + 1 });
    }
    for (const info of pendingByBucket.values()) {
      if (info.remaining <= 0) {
        return `今日「${info.label}」已达上限 ${info.max} 项，无法再指派`;
      }
      if (info.count > info.remaining) {
        return `「${info.label}」今日仅剩 ${info.remaining} 个名额（上限 ${info.max}），已选 ${info.count} 项`;
      }
    }
    return null;
  }, [pickedItems, quotaStats]);

  const canConfirm =
    pickedCount > 0 &&
    !saving &&
    !batchPackError &&
    !quotaBlockMessage &&
    (allDay
      ? canAssignAllDay
      : minuteMode
        ? minuteRangeValid
        : span >= 1 && span <= maxSpan);
  const showList = !preselected && pickedItems == null;
  const effectiveYmd = selectedYmd || assignYmd;
  const todayYmd = logicalToday || assignYmd;
  const dateLabel = formatAssignTitle(effectiveYmd);
  const dayQuickChips = React.useMemo(() => {
    const chips = [
      { key: 'today', ymd: todayYmd, label: '今天' },
      { key: 'tomorrow', ymd: addDaysToYmd(todayYmd, 1), label: '明天' },
      { key: 'dayAfter', ymd: addDaysToYmd(todayYmd, 2), label: '后天' },
    ];
    const isQuick = chips.some((c) => c.ymd === effectiveYmd);
    if (!isQuick && effectiveYmd) {
      chips.push({
        key: 'custom',
        ymd: effectiveYmd,
        label: formatAssignDayChip(effectiveYmd, todayYmd),
      });
    }
    return chips;
  }, [todayYmd, effectiveYmd]);

  const openDatePicker = React.useCallback(() => {
    setDatePickerDraft(ymdToPickerDate(effectiveYmd, todayYmd));
    setDatePickerOpen(true);
  }, [effectiveYmd, todayYmd]);

  const commitDatePicker = React.useCallback(() => {
    const ymd = formatYmd(datePickerDraft);
    if (!isEditableScheduleDay(ymd, todayYmd)) {
      toast.warn('只能选择今天或未来的日期。');
      return;
    }
    applySelectedYmd(ymd);
  }, [applySelectedYmd, datePickerDraft, todayYmd]);

  const filteredEligible = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = eligible;
    if (seg === 'todo') list = list.filter((c) => c.kind === 'task' && !c.projectId);
    else if (seg === 'projectTask') {
      list = list.filter((c) => c.kind === 'project' || (c.kind === 'task' && !!c.projectId));
    }
    if (q) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          (c.projectName ?? '').toLowerCase().includes(q),
      );
    }
    return list;
  }, [eligible, query, seg]);

  const filteredBlocked = React.useMemo(() => {
    if (onlyEligible) return [] as DisplayCandidate[];
    const q = query.trim().toLowerCase();
    let list = blocked;
    if (seg === 'todo') list = list.filter((c) => c.kind === 'task' && !c.projectId);
    else if (seg === 'projectTask') {
      list = list.filter((c) => c.kind === 'project' || (c.kind === 'task' && !!c.projectId));
    }
    if (q) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          (c.projectName ?? '').toLowerCase().includes(q) ||
          (c.blockedReason ?? '').toLowerCase().includes(q),
      );
    }
    return list;
  }, [blocked, onlyEligible, query, seg]);

  /** 「项目 / 任务」Tab：可入格 +（可选）暂不可入格，合并成项目树 */
  const projectPlaceGroups = React.useMemo(() => {
    if (seg !== 'projectTask') return [] as ProjectPlaceGroup[];
    const merged = onlyEligible
      ? filteredEligible
      : [...filteredEligible, ...filteredBlocked];
    const groups = buildProjectPlaceGroups(merged, taskTreeMap);
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) => {
      if (g.projectName.toLowerCase().includes(q)) return true;
      if (g.projectCandidate?.title.toLowerCase().includes(q)) return true;
      for (const c of g.candidateById.values()) {
        if (c.title.toLowerCase().includes(q)) return true;
        if ((c.blockedReason ?? '').toLowerCase().includes(q)) return true;
      }
      return treeContainsQuery(g.tree, q);
    });
  }, [
    seg,
    onlyEligible,
    filteredEligible,
    filteredBlocked,
    taskTreeMap,
    query,
  ]);

  const toggleProjectCollapsed = React.useCallback((projectId: string) => {
    setCollapsedProjectIds((prev) => ({ ...prev, [projectId]: !prev[projectId] }));
  }, []);

  const toggleTaskCollapsed = React.useCallback((taskId: string) => {
    setCollapsedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  }, []);

  const toggleBatchSelect = React.useCallback(
    (item: DisplayCandidate) => {
      setSelectedByKey((prev) => {
        const key = candidateKey(item);
        const next = new Map(prev);
        if (next.has(key)) {
          next.delete(key);
          return next;
        }
        if (!item.alreadyAssigned) {
          const bucket = dailyAssignBucketFromPriority(item.priority ?? 0);
          const row = quotaStats.find((s) => s.bucket === bucket);
          const remaining = row?.remaining ?? 0;
          let selectedSame = 0;
          for (const c of next.values()) {
            if (c.alreadyAssigned) continue;
            if (dailyAssignBucketFromPriority(c.priority ?? 0) === bucket) selectedSame += 1;
          }
          if (selectedSame >= remaining) {
            toast.warn(
              row
                ? `今日「${row.label}」仅剩 ${remaining} 个指派名额`
                : '该优先级今日指派名额已满',
            );
            return prev;
          }
        }
        next.set(key, item);
        return next;
      });
    },
    [quotaStats],
  );

  const handlePickCandidate = React.useCallback(
    (item: DisplayCandidate) => {
      if (batchMode) {
        toggleBatchSelect(item);
        return;
      }
      setPickedItems([item]);
    },
    [batchMode, toggleBatchSelect],
  );

  const enterSpanFromBatch = React.useCallback(() => {
    if (selectedByKey.size === 0) return;
    setPickedItems([...selectedByKey.values()]);
  }, [selectedByKey]);

  const buildResults = React.useCallback(
    (ymd: string): SchedulePlaceResult[] => {
      const items = pickedItems ?? [];
      if (items.length === 0) return [];
      if (allDay || !minuteMode) {
        return items.map((item, index) => ({
          kind: item.kind,
          id: item.id,
          title: item.title,
          spanSlots: effectiveSpan,
          assignYmd: ymd,
          allDay: allDay || undefined,
          startSlotOffset: allDay ? 0 : index * span,
        }));
      }
      const duration = endM - startM;
      return items.map((item, index) => {
        const s = startM + index * duration;
        const e = s + duration;
        return {
          kind: item.kind,
          id: item.id,
          title: item.title,
          spanSlots: effectiveSpan,
          assignYmd: ymd,
          startMinutes: s,
          endMinutes: e,
          startSlotOffset: index * span,
        };
      });
    },
    [pickedItems, allDay, minuteMode, effectiveSpan, span, startM, endM],
  );

  const submit = React.useCallback(async () => {
    if (!pickedItems?.length || !canConfirm || saving) return;
    const ymd = selectedYmd || assignYmd;
    if (!isEditableScheduleDay(ymd, logicalToday || assignYmd)) {
      // Sheet 已是 Modal：勿再 Alert（嵌套 Modal 易无提示并卡死），用 toast
      toast.warn('只能选择今天或未来的日期。');
      return;
    }

    setSaving(true);
    try {
      // 配额已满则前端直接拦截（含预选 / 改派到新日 / 批量）；同日已指派会放行
      // 校验失败必须阻断，不可吞错后继续入格
      const liveQuota = await loadDailyAssignQuotaStats(ymd);
      setQuotaStats(liveQuota);
      const pendingByBucket = new Map<
        number,
        { count: number; label: string; remaining: number; max: number }
      >();
      for (const item of pickedItems) {
        let alreadyOnDay = !!item.alreadyAssigned;
        try {
          const gate = await assertCanAssignSubjectOnDay({
            kind: item.kind,
            id: item.id,
            assignYmd: ymd,
          });
          alreadyOnDay = gate.alreadyAssigned;
        } catch (err) {
          toast.warn(
            err instanceof Error ? err.message : '该优先级今日指派名额已满',
          );
          return;
        }
        if (alreadyOnDay) continue;
        const bucket = dailyAssignBucketFromPriority(item.priority ?? 0);
        const row = liveQuota.find((s) => s.bucket === bucket);
        const cur = pendingByBucket.get(bucket) ?? {
          count: 0,
          label: row?.label ?? '该优先级',
          remaining: row?.remaining ?? 0,
          max: row?.max ?? 0,
        };
        pendingByBucket.set(bucket, { ...cur, count: cur.count + 1 });
      }
      for (const info of pendingByBucket.values()) {
        if (info.count > info.remaining) {
          toast.warn(
            `「${info.label}」今日仅剩 ${info.remaining} 个名额（上限 ${info.max}），已选 ${info.count} 项`,
          );
          return;
        }
      }

      const results = buildResults(ymd);
      if (results.length === 0) return;
      await onConfirm(results);
      onClose();
    } catch (err) {
      console.warn('[schedule-place] 提交失败', err);
      toast.error(err instanceof Error ? err.message : '入格失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  }, [
    pickedItems,
    canConfirm,
    saving,
    buildResults,
    onConfirm,
    selectedYmd,
    assignYmd,
    logicalToday,
    onClose,
  ]);

  const sheetBg = isDark ? tf.paper2 : tf.card;
  const translateY = sheetY.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.min(480, winH * 0.55)],
  });
  const maxSheetH = Math.round(winH * 0.86);


  return {
    insets,
    winH,
    tf,
    isDark,
    fonts,
    animate,
    fullDaySlots,
    canAssignAllDay,
    loading,
    saving,
    eligible,
    blocked,
    taskTreeMap,
    collapsedProjectIds,
    collapsedTaskIds,
    pickedItems,
    setPickedItems,
    batchMode,
    setBatchMode,
    selectedByKey,
    setSelectedByKey,
    quotaStats,
    span,
    setSpan,
    allDay,
    setAllDay,
    selectedYmd,
    logicalToday,
    datePickerOpen,
    setDatePickerOpen,
    datePickerDraft,
    setDatePickerDraft,
    tagColorByName,
    seg,
    setSeg,
    query,
    setQuery,
    onlyEligible,
    setOnlyEligible,
    blockedOpen,
    setBlockedOpen,
    axisStart,
    axisEnd,
    slotSpanMins,
    startM,
    setStartM,
    endM,
    setEndM,
    scrim,
    sheetY,
    applySelectedYmd,
    effectiveSpan,
    minuteRangeValid,
    minuteConflictLabel,
    minuteDurationLabel,
    quickPeriods,
    quickDurations,
    pickedCount,
    selectedCount,
    selectedKeys,
    batchPackError,
    quotaBlockMessage,
    canConfirm,
    showList,
    effectiveYmd,
    todayYmd,
    dateLabel,
    dayQuickChips,
    openDatePicker,
    commitDatePicker,
    filteredEligible,
    filteredBlocked,
    projectPlaceGroups,
    toggleProjectCollapsed,
    toggleTaskCollapsed,
    toggleBatchSelect,
    handlePickCandidate,
    enterSpanFromBatch,
    buildResults,
    submit,
    sheetBg,
    translateY,
    maxSheetH,
    visible,
    onClose,
    maxSpan,
    minuteMode,
    axis,
    preselected,
    ymdToPickerDate,
  };
}

export type SchedulePlaceFrogSheetModel = ReturnType<typeof useSchedulePlaceFrogSheet>;
