/**
 * useFrogScheduleSettingsCard（2.I.7）：无 JSX。
 * schedule-service + widgets 轴读写、timeline 写入开关、保存 remap。
 */
import { toast, toUserMessage } from '@/lib/app-feedback';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  formatScheduleAxisTimeLabel,
  scheduleEndMinutesFromDayBoundary,
  snapToHourMinutes,
  SCHEDULE_DAY_END_MAX_MINUTES,
} from '@/hooks/bridges/schedule/axis';
import type { ScheduleBreak, ScheduleSlotHours } from '@/hooks/bridges/schedule/types';
import {
  SCHEDULE_BREAK_LABEL_MAX_LEN,
  SCHEDULE_BREAKS_MAX,
} from '@/hooks/bridges/schedule/types';
import {
  getOrphanedPlacementCount,
  saveScheduleAxisWithRemap,
} from '@/hooks/bridges/schedule-service';
import { loadScheduleAxisSettingsForWidgets } from '@/hooks/profile/widgets-entity-writes';
import {
  loadScheduleTimelineWriteEnabled,
  saveScheduleTimelineWriteEnabled,
} from '@/hooks/bridges/schedule/timeline-flags';
import { notifyFrogScheduleChanged } from '@/lib/tasks/schedule-events';
import React from 'react';

export type FrogSchedulePickerTarget =
  | 'start'
  | 'end'
  | { kind: 'breakStart'; index: number }
  | { kind: 'breakEnd'; index: number };

export type FrogScheduleSettingsCardModel = ReturnType<typeof useFrogScheduleSettingsCard>;

/**
 * 日开始：任意整点（独立于日界）。
 * 日结束：从 start+1h 到日界上限（可跨午夜，分钟可 >1440）。
 */
export function frogScheduleHourOptionsFor(
  target: FrogSchedulePickerTarget,
  opts: { startMinutes: number; maxEndMinutes: number },
): number[] {
  const { startMinutes, maxEndMinutes } = opts;
  const overnight = maxEndMinutes > SCHEDULE_DAY_END_MAX_MINUTES;

  if (target === 'start') {
    return Array.from({ length: 24 }, (_, h) => h * 60);
  }
  if (target === 'end') {
    const out: number[] = [];
    const minEnd = startMinutes + 60;
    for (let m = minEnd; m <= maxEndMinutes; m += 60) out.push(m);
    return out;
  }
  if (typeof target === 'object' && target.kind === 'breakStart') {
    const maxStart = Math.max(0, maxEndMinutes - 60);
    const out: number[] = [];
    for (let m = 0; m <= maxStart; m += 60) {
      if (!overnight && m >= SCHEDULE_DAY_END_MAX_MINUTES) break;
      out.push(m);
    }
    return out;
  }
  const out: number[] = [];
  for (let m = 60; m <= maxEndMinutes; m += 60) out.push(m);
  return out;
}

export function useFrogScheduleSettingsCard(active = true) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { logicalTodayYmd, boundary: dayBoundary } = usePageDayBoundary('tasks');
  const maxEndMinutes = scheduleEndMinutesFromDayBoundary(dayBoundary);
  const allowOvernight = maxEndMinutes > SCHEDULE_DAY_END_MAX_MINUTES;

  const [startMinutes, setStartMinutes] = React.useState(8 * 60);
  const [endMinutes, setEndMinutes] = React.useState(22 * 60);
  const [slotHours, setSlotHours] = React.useState<ScheduleSlotHours>(2);
  const [breaks, setBreaks] = React.useState<ScheduleBreak[]>([]);
  const [orphanedCount, setOrphanedCount] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  /** 阶段 K/J：write 默认开；仍可关回选格 + 双写 slot */
  const [timelineWrite, setTimelineWrite] = React.useState(true);

  const [pickerTarget, setPickerTarget] = React.useState<FrogSchedulePickerTarget | null>(null);

  const reload = React.useCallback(async () => {
    const axis = await loadScheduleAxisSettingsForWidgets();
    const start = axis.startMinutes;
    let end = Math.min(axis.endMinutes, maxEndMinutes);
    // 旧数据可能把「次日 04:00」存成同日 04:00，导致 end < start；自动抬到合法跨午夜终点
    if (end <= start) {
      end = Math.min(Math.max(start + 60, end + SCHEDULE_DAY_END_MAX_MINUTES), maxEndMinutes);
      if (end <= start) end = maxEndMinutes;
    }
    setStartMinutes(start);
    setEndMinutes(end);
    setSlotHours(axis.slotHours);
    setBreaks(axis.breaks ?? []);
    setOrphanedCount(await getOrphanedPlacementCount());
    setTimelineWrite(await loadScheduleTimelineWriteEnabled());
    setLoaded(true);
  }, [maxEndMinutes]);

  React.useEffect(() => {
    if (!active) return;
    setLoaded(false);
    void reload();
  }, [active, reload]);

  // 日界变更后：若当前结束超出新上限则钳回
  React.useEffect(() => {
    setEndMinutes(prev => (prev > maxEndMinutes ? maxEndMinutes : prev));
  }, [maxEndMinutes]);

  const openPicker = (target: FrogSchedulePickerTarget) => {
    setPickerTarget(target);
  };

  const pickHour = (mins: number) => {
    if (pickerTarget === 'start') {
      const nextStart = snapToHourMinutes(mins, { allow24: false });
      setStartMinutes(nextStart);
      setEndMinutes(prev => {
        const minEnd = nextStart + 60;
        if (prev > nextStart) return Math.min(prev, maxEndMinutes);
        return Math.min(Math.max(minEnd, prev), maxEndMinutes);
      });
    } else if (pickerTarget === 'end') {
      setEndMinutes(
        snapToHourMinutes(mins, {
          allow24: true,
          allowOvernight,
        }),
      );
    } else if (pickerTarget && typeof pickerTarget === 'object') {
      const { kind, index } = pickerTarget;
      setBreaks(prev =>
        prev.map((b, i) => {
          if (i !== index) return b;
          if (kind === 'breakStart') {
            return {
              ...b,
              startMinutes: snapToHourMinutes(mins, {
                allow24: false,
                allowOvernight,
              }),
            };
          }
          return {
            ...b,
            endMinutes: snapToHourMinutes(mins, {
              allow24: true,
              allowOvernight,
            }),
          };
        }),
      );
    }
    setPickerTarget(null);
  };

  const addBreak = () => {
    if (breaks.length >= SCHEDULE_BREAKS_MAX) {
      toast.warn(`最多添加 ${SCHEDULE_BREAKS_MAX} 个断开时段。`);
      return;
    }
    const noon = 12 * 60;
    const defaultStart = Math.max(startMinutes, Math.min(noon, endMinutes - 60));
    const defaultEnd = Math.min(endMinutes, defaultStart + 2 * 60);
    setBreaks(prev => [
      ...prev,
      { startMinutes: defaultStart, endMinutes: defaultEnd, label: '午休' },
    ]);
  };

  const removeBreak = (index: number) => {
    setBreaks(prev => prev.filter((_, i) => i !== index));
  };

  const setBreakLabel = (index: number, text: string) => {
    setBreaks(prev =>
      prev.map((x, i) =>
        i === index
          ? {
              ...x,
              label: text.replace(/\s+/g, '').slice(0, SCHEDULE_BREAK_LABEL_MAX_LEN),
            }
          : x,
      ),
    );
  };

  const toggleTimelineWrite = React.useCallback(async (next: boolean) => {
    setTimelineWrite(next);
    try {
      await saveScheduleTimelineWriteEnabled(next);
      notifyFrogScheduleChanged();
    } catch (err) {
      toast.error(toUserMessage(err, '保存失败，请稍后重试'));
      setTimelineWrite(await loadScheduleTimelineWriteEnabled());
    }
  }, []);

  const onSave = React.useCallback(async () => {
    setSaving(true);
    try {
      const nextStart = snapToHourMinutes(startMinutes, { allow24: false });
      const nextEnd = Math.min(
        snapToHourMinutes(endMinutes, { allow24: true, allowOvernight }),
        maxEndMinutes,
      );
      if (nextEnd <= nextStart) {
        toast.error('日结束须晚于日开始；跨午夜请选择「次日」时刻（最晚至日界）。');
        return;
      }
      const result = await saveScheduleAxisWithRemap(
        {
          startMinutes: nextStart,
          endMinutes: nextEnd,
          slotHours,
          breaks,
        },
        logicalTodayYmd,
      );
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOrphanedCount(result.orphanedCount);
      setStartMinutes(result.axis.startMinutes);
      setEndMinutes(Math.min(result.axis.endMinutes, maxEndMinutes));
      setSlotHours(result.axis.slotHours);
      setBreaks(result.axis.breaks ?? []);
      const remapHint = result.remappedCount > 0 ? `，已重映射 ${result.remappedCount} 条` : '';
      const orphanHint = result.orphanedCount > 0 ? `，${result.orphanedCount} 条未入格` : '';
      toast.success(`日程表时间轴已更新${remapHint}${orphanHint}`);
      await reload();
    } catch (err) {
      toast.error(toUserMessage(err, '保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [
    startMinutes,
    endMinutes,
    slotHours,
    breaks,
    logicalTodayYmd,
    reload,
    maxEndMinutes,
    allowOvernight,
  ]);

  const selectedMinutes = (() => {
    if (pickerTarget === 'end') return endMinutes;
    if (pickerTarget === 'start') return startMinutes;
    if (pickerTarget && typeof pickerTarget === 'object') {
      const b = breaks[pickerTarget.index];
      if (!b) return null;
      return pickerTarget.kind === 'breakEnd' ? b.endMinutes : b.startMinutes;
    }
    return null;
  })();

  const hourChoices = pickerTarget
    ? frogScheduleHourOptionsFor(pickerTarget, { startMinutes, maxEndMinutes })
    : [];

  const pickerTitle =
    pickerTarget === 'end'
      ? '日结束（整点）'
      : pickerTarget === 'start'
        ? '日开始（整点）'
        : pickerTarget && typeof pickerTarget === 'object' && pickerTarget.kind === 'breakEnd'
          ? '断开结束（整点）'
          : '断开开始（整点）';

  const pickerHint =
    pickerTarget === 'end'
      ? allowOvernight
        ? `可跨午夜，最晚至日界（${formatScheduleAxisTimeLabel(maxEndMinutes)}）`
        : '最晚至 24:00（日界为 0:00）'
      : '仅可选整点';

  return {
    isDark,
    maxEndMinutes,
    allowOvernight,
    startMinutes,
    endMinutes,
    breaks,
    orphanedCount,
    saving,
    loaded,
    timelineWrite,
    pickerTarget,
    setPickerTarget,
    openPicker,
    pickHour,
    addBreak,
    removeBreak,
    setBreakLabel,
    toggleTimelineWrite,
    onSave,
    selectedMinutes,
    hourChoices,
    pickerTitle,
    pickerHint,
  };
}
